/**
 * @module core/context
 * Negation and hedge check: looks at the quote and the few words before it.
 * "no login" is an exclusion, never a login feature; "maybe a blog" is Unclear.
 */
import { words } from './text';
import type { Span } from './types';

/** How the surrounding words change the meaning of a quote. */
export type QuoteContext = 'plain' | 'negated' | 'hedged';

const LOOKBEHIND_WORDS = 3;
const NEGATIONS = new Set([
  'no',
  'not',
  'without',
  'dont',
  'don',
  'never',
  'nor',
  'except',
  'skip',
  'exclude',
  'excluding',
]);
const HEDGE_WORDS = new Set([
  'maybe',
  'might',
  'perhaps',
  'possibly',
  'probably',
  'optional',
  'optionally',
  'could',
  'unsure',
]);
const HEDGE_PHRASES = [
  'if possible',
  'not sure',
  'nice to have',
  'if budget allows',
  'later maybe',
  'we ll see',
];

/** Classifies the quote at `span` as plain, negated or hedged. */
export function classifyContext(request: string, span: Span): QuoteContext {
  const quoteWords = words(request.slice(span.start, span.end));
  const before = words(currentClause(request.slice(0, span.start))).slice(-LOOKBEHIND_WORDS);
  const window = [...before, ...quoteWords];
  const joined = ` ${window.join(' ')} `;
  if (
    HEDGE_PHRASES.some((p) => joined.includes(` ${p} `)) ||
    window.some((w) => HEDGE_WORDS.has(w))
  ) {
    return 'hedged';
  }
  return window.some((w) => NEGATIONS.has(w)) ? 'negated' : 'plain';
}

/** Text after the last sentence or clause break, so "No login. Website…" is not negated. */
function currentClause(textBefore: string): string {
  const parts = textBefore.split(/[.;,!?\n]|\bbut\b/i);
  return parts[parts.length - 1] ?? '';
}
