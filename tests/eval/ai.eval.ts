/**
 * Live evaluation of the real Gemini path over the 20 fixtures.
 * Writes docs/EVAL.md. Run: `npm run eval` (reads GEMINI_API_KEY from .env.local).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { buildReview } from '../../src/core/review';
import type { ReviewResult } from '../../src/core/types';
import { createGeminiClient } from '../../src/lib/gemini';
import { buildUserPrompt, REVIEW_TASK } from '../../src/lib/prompts';
import { REVIEW_GEMINI_SCHEMA, ReviewModelOutputSchema } from '../../src/lib/schemas';
import { FIXTURES } from '../fixtures/requests';

const PAUSE_MS = 4500; // stay under free-tier requests-per-minute

function loadEnv(): Record<string, string> {
  if (!existsSync('.env.local')) return {};
  return Object.fromEntries(
    readFileSync('.env.local', 'utf8')
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]),
  );
}

const env = { ...process.env, ...loadEnv() };
const client = createGeminiClient({ env });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Row {
  name: string;
  ms: number;
  proposed: number;
  dropped: number;
  downgraded: number;
  unbacked: number;
  agree: number;
  total: number;
  misses: string[];
  error?: string;
}

function labelOf(review: ReviewResult, decision: string): string {
  const labels = review.items.filter((i) => i.decision === decision).map((i) => i.label);
  return labels.includes('confirmed') ? 'confirmed' : (labels[0] ?? 'none');
}

async function evaluate(f: (typeof FIXTURES)[number]): Promise<Row> {
  const started = Date.now();
  const out = await client!.generateJson(
    buildUserPrompt(REVIEW_TASK, f.text),
    REVIEW_GEMINI_SCHEMA,
    ReviewModelOutputSchema,
  );
  const review = buildReview({ request: f.text, proposals: out.items, mode: 'ai' });
  const expected = Object.entries(f.rules);
  return {
    name: f.name,
    ms: Date.now() - started,
    proposed: out.items.length,
    dropped: review.caught.filter((c) => c.kind === 'dropped').length,
    downgraded: review.caught.filter((c) => c.kind === 'downgraded').length,
    unbacked: review.items.filter((i) => i.label === 'confirmed' && !i.span).length,
    agree: expected.filter(([d, l]) => labelOf(review, d) === l).length,
    total: expected.length,
    misses: expected
      .filter(([d, l]) => labelOf(review, d) !== l)
      .map(([d, l]) => `${d}: expected ${l}, got ${labelOf(review, d)}`),
  };
}

const cells = (values: readonly (string | number)[]) => `| ${values.map(String).join(' | ')} |`;

function report(rows: Row[]): string {
  const ok = rows.filter((r) => !r.error);
  const sum = (k: 'proposed' | 'dropped' | 'downgraded' | 'unbacked' | 'agree' | 'total') =>
    ok.reduce((n, r) => n + r[k], 0);
  const ms = ok.map((r) => r.ms).sort((a, b) => a - b);
  const pct = Math.round((100 * sum('agree')) / Math.max(1, sum('total')));
  const table = rows.map((r) =>
    r.error
      ? cells([r.name, `error: ${r.error}`, '', '', '', '', ''])
      : cells([
          r.name,
          r.proposed,
          r.dropped,
          r.downgraded,
          r.unbacked,
          `${String(r.agree)}/${String(r.total)}`,
          r.ms,
        ]),
  );
  return [
    `# Live Gemini evaluation (${env['GEMINI_MODEL'] ?? 'default model'}, ${new Date().toISOString().slice(0, 10)})`,
    '',
    `- Requests: ${String(rows.length)} (${String(ok.length)} answered)`,
    `- **Confirmed items without a matching quote: ${String(sum('unbacked'))}** (target 0)`,
    `- AI proposals: ${String(sum('proposed'))}; dropped by quote check: ${String(sum('dropped'))}; changed by vague/negation/hedge checks: ${String(sum('downgraded'))}`,
    `- Label agreement with human expectations: ${String(sum('agree'))}/${String(sum('total'))} (${String(pct)}%)`,
    `- Latency: median ${String(ms[Math.floor(ms.length / 2)] ?? 0)} ms, max ${String(ms.at(-1) ?? 0)} ms`,
    '',
    cells(['Request', 'Proposed', 'Dropped', 'Changed', 'Unbacked', 'Agreement', 'ms']),
    '|---|---|---|---|---|---|---|',
    ...table,
    '',
    '## Disagreements',
    ...ok.flatMap((r) => r.misses.map((m) => `- ${r.name}: ${m}`)),
  ].join('\n');
}

it.skipIf(!client)('real Gemini: zero unbacked Confirmed items across 20 fixtures', async () => {
  const rows: Row[] = [];
  for (const f of FIXTURES) {
    try {
      rows.push(await evaluate(f));
    } catch (error) {
      rows.push({
        name: f.name,
        ms: 0,
        proposed: 0,
        dropped: 0,
        downgraded: 0,
        unbacked: 0,
        agree: 0,
        total: 0,
        misses: [],
        error: String(error).slice(0, 80),
      });
    }
    await sleep(PAUSE_MS);
  }
  writeFileSync('docs/EVAL.md', `${report(rows)}\n`);
  expect(rows.reduce((n, r) => n + r.unbacked, 0)).toBe(0);
});
