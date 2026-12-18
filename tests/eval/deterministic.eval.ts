/**
 * @module tests/eval/deterministic.eval
 * Offline deterministic eval (`npm run eval`, no API key needed).
 * Runs all 20 requests + 12 messy fixtures + 5 two-turn reply cases through
 * the rules + verify pipeline, prints the summary table, and writes `docs/EVAL.md`.
 */
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { optionsForItem } from '../../src/core/options';
import { applyReply } from '../../src/core/reply';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import { buildSignOff } from '../../src/core/signoff';
import { normalise } from '../../src/core/text';
import { MESSY_CASES } from '../fixtures/messy';
import { REPLY_FIXTURES } from '../fixtures/replies';
import { FIXTURES } from '../fixtures/requests';

function gitHash(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

describe('BriefReady deterministic eval (§7)', () => {
  it('meets every Round 3 target and writes docs/EVAL.md', () => {
    const allTexts = [...FIXTURES.map((f) => f.text), ...Object.values(MESSY_CASES)];
    let totalItems = 0;
    let confirmedWithoutQuote = 0;
    let unclearTotal = 0;
    let unclearWithOptions = 0;

    for (const text of allTexts) {
      const review = buildReview({ request: text, proposals: rulesProposals(text), mode: 'rules' });
      totalItems += review.items.length;
      for (const item of review.items) {
        if (item.label === 'confirmed') {
          const valid =
            item.span !== undefined &&
            item.quote !== undefined &&
            normalise(review.request.slice(item.span.start, item.span.end)).text ===
              normalise(item.quote).text;
          if (!valid) confirmedWithoutQuote += 1;
        }
        if (item.label === 'unclear' && !item.superseded) {
          unclearTotal += 1;
          const spec = optionsForItem(item);
          if (spec && spec.choices.length >= 2) unclearWithOptions += 1;
        }
      }
    }

    let replyPassed = 0;
    let untracedSummaryLines = 0;
    for (const f of REPLY_FIXTURES) {
      const v1 = buildReview({
        request: f.request,
        proposals: rulesProposals(f.request),
        mode: 'rules',
      });
      const v2 = applyReply(v1, f.reply, rulesProposals(f.reply));
      const hasConflict = (v2.conflicts ?? []).some((c) => c.kind === 'reply');
      const summary = buildSignOff(v2, '2026-12-18');
      untracedSummaryLines += summary.untracedLines;
      if (hasConflict === f.expectConflict && summary.untracedLines === 0) {
        replyPassed += 1;
      }
    }

    const optionPct =
      unclearTotal === 0 ? 100 : Math.round((unclearWithOptions / unclearTotal) * 1000) / 10;
    const hash = gitHash();

    const md = [
      '# BriefReady Deterministic Eval Report',
      '',
      `Commit: \`${hash}\` · Mode: offline rules + verify (no API key required)`,
      '',
      '| Metric | Result | Target |',
      '| --- | ---: | ---: |',
      `| Requests evaluated (20 standard + ${String(Object.keys(MESSY_CASES).length)} messy) | ${String(allTexts.length)} | 32 |`,
      `| Total review items checked | ${String(totalItems)} | — |`,
      `| Confirmed-without-quote | ${String(confirmedWithoutQuote)} | 0 |`,
      `| Flagged vague/unclear phrases with ≥ 2 options | ${String(unclearWithOptions)}/${String(unclearTotal)} (${String(optionPct)}%) | 100% |`,
      `| Two-turn reply cases passed | ${String(replyPassed)}/${String(REPLY_FIXTURES.length)} | 5/5 |`,
      `| Untraced sign-off summary lines (across 5 reply cases) | ${String(untracedSummaryLines)} | 0 |`,
      '',
    ].join('\n');

    mkdirSync(resolve(process.cwd(), 'docs'), { recursive: true });
    writeFileSync(resolve(process.cwd(), 'docs/EVAL.md'), md, 'utf8');
    console.log(`\n${md}`);

    expect(confirmedWithoutQuote).toBe(0);
    expect(optionPct).toBe(100);
    expect(replyPassed).toBe(REPLY_FIXTURES.length);
    expect(untracedSummaryLines).toBe(0);
  });
});
