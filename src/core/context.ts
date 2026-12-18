/**
 * @module core/context
 * Clause-level negation, undecided, hedge, approximate and relative-date checks.
 * "no booking, just whatsapp button" excludes booking only; "budget not fixed yet"
 * is Unclear (never Excluded); "would be nice" is a hedge, not a style word.
 */
import { words } from './text';
import type { Span } from './types';

/** How the surrounding words change the meaning of a quote. */
export type QuoteContext = 'plain' | 'negated' | 'hedged' | 'undecided';

const LOOKBEHIND_WORDS = 3;
const LOOKAHEAD_WORDS = 4;

const CLAUSE_BREAK = /[.;,!?\n]|\b(?:but|just|only|instead)\b/i;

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
  'नहीं',
  'मत',
  'बिना',
  'nahi',
  'nahin',
  'mat',
  'bina',
  'nai',
]);

const POST_NEGATIONS = new Set(['नहीं', 'मत', 'nahi', 'nahin', 'mat', 'nai']);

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

/** Hedge phrases; vague words inside these (e.g. "nice" in "would be nice") are not style words. */
export const HEDGE_PHRASES: readonly string[] = [
  'if possible',
  'not sure',
  'nice to have',
  'would be nice',
  'would be good',
  'would be great',
  'if budget allows',
  'later maybe',
  'we ll see',
  'baad mein',
];

const UNDECIDED_PHRASES: readonly string[] = [
  'not fixed',
  'not decided',
  'not sure',
  'not final',
  'not finalised',
  'not finalized',
  'not confirmed',
  'tbd',
  'to be decided',
  'will tell later',
  'baad mein batayenge',
  'decide later',
  'yet to decide',
];

const APPROX_WORDS = new Set(['around', 'approx', 'approximately', 'about', 'nearly', 'roughly']);
const APPROX_AFTER = new Set(['tak', 'approx', 'approximately', 'around']);
const APPROX_PHRASES = ['se kam', 'ke aas paas'];

const ABSOLUTE_DATE_PATTERNS: readonly RegExp[] = [
  /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i,
  /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b/i,
  /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/,
  /\b\d{4}-\d{2}-\d{2}\b/,
];

const RELATIVE_DATE_PATTERNS: readonly RegExp[] = [
  /\b(?:next|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
  /\b(?:in|within)\s+\d+\s+(?:days?|weeks?|months?)\b/i,
  /\b(?:month\s+end|end\s+of\s+(?:the\s+)?month|next\s+week|next\s+month)\b/i,
  /\b(?:before\s+(?:diwali|holi|eid|christmas)|asap|soon|quickly|kal|agle\s+hafte|tomorrow|today)\b/i,
];

/** Text after the last sub-clause break before the quote. */
function beforeClause(textBefore: string): string {
  const parts = textBefore.split(CLAUSE_BREAK);
  return parts[parts.length - 1] ?? '';
}

/** Text before the next sub-clause break after the quote. */
function afterClause(textAfter: string): string {
  return textAfter.split(CLAUSE_BREAK)[0] ?? '';
}

/** First sub-clause inside the quote itself (stops at `,` / `just` / `but` / `instead`). */
function ownSubClause(quote: string): string {
  return quote.split(CLAUSE_BREAK)[0] ?? '';
}

const hasPhrase = (joined: string, list: readonly string[]): boolean =>
  list.some((p) => joined.includes(` ${p} `));

/** Classifies the quote at `span` as plain, negated, hedged, or undecided. */
export function classifyContext(request: string, span: Span): QuoteContext {
  const quoteText = request.slice(span.start, span.end);
  const before = words(beforeClause(request.slice(0, span.start))).slice(-LOOKBEHIND_WORDS);
  const after = words(afterClause(request.slice(span.end))).slice(0, LOOKAHEAD_WORDS);
  const own = words(ownSubClause(quoteText));
  const fullWindow = [...before, ...words(quoteText), ...after];
  const joinedFull = ` ${fullWindow.join(' ')} `;

  if (hasPhrase(joinedFull, UNDECIDED_PHRASES)) return 'undecided';
  if (hasPhrase(joinedFull, HEDGE_PHRASES) || fullWindow.some((w) => HEDGE_WORDS.has(w))) {
    return 'hedged';
  }
  const negWindow = [...before, ...own];
  if (negWindow.some((w) => NEGATIONS.has(w))) return 'negated';
  const postNeg = after.slice(0, 2);
  if (postNeg.some((w) => POST_NEGATIONS.has(w)) && !quoteText.includes(',')) return 'negated';
  return 'plain';
}

/** True when `span` sits inside one of the hedge phrases (e.g. "nice" in "would be nice"). */
export function isInsideHedgePhrase(request: string, span: Span): boolean {
  const start = Math.max(0, span.start - 20);
  const end = Math.min(request.length, span.end + 20);
  const slice = request.slice(start, end).toLowerCase();
  const target = request.slice(span.start, span.end).toLowerCase();
  return HEDGE_PHRASES.some((phrase) => phrase.includes(target) && slice.includes(phrase));
}

/** True when a budget quote is qualified as approximate ("around 20k", "~15k", "20k tak"). */
export function isApproximateBudget(request: string, span: Span): boolean {
  const rawBefore = beforeClause(request.slice(0, span.start));
  const rawQuote = request.slice(span.start, span.end);
  if (rawBefore.includes('~') || rawQuote.includes('~')) return true;
  const before = words(rawBefore).slice(-LOOKBEHIND_WORDS);
  const after = words(afterClause(request.slice(span.end))).slice(0, 3);
  const quoteWords = words(rawQuote);
  const joinedAfter = ` ${after.join(' ')} `;
  return (
    [...before, ...quoteWords].some((w) => APPROX_WORDS.has(w)) ||
    after.some((w) => APPROX_AFTER.has(w)) ||
    hasPhrase(joinedAfter, APPROX_PHRASES)
  );
}

/** True when a deadline quote is a relative date rather than an exact calendar date. */
export function isRelativeDate(quote: string): boolean {
  if (ABSOLUTE_DATE_PATTERNS.some((p) => p.test(quote))) return false;
  return RELATIVE_DATE_PATTERNS.some((p) => p.test(quote));
}
