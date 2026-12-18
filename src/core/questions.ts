/**
 * @module core/questions
 * Client questions for every conflict and open decision, ordered by rework risk.
 * Conflict questions rank first; quotes are trimmed to ≤60 chars with emoji stripped.
 */
import { DECISIONS } from './checklist';
import type { ClientQuestion, Conflict, ReviewItem } from './types';
import { HEDGE_REASON } from './verify';

/** How many top questions are ticked for copying by default. */
export const TICKED_BY_DEFAULT = 6;

const MAX_QUESTION_QUOTE_CHARS = 60;
const EMOJI_PATTERN = /[\p{Extended_Pictographic}\uFE0F]/gu;
const REPEATED_PUNCT = /([!?.,])\1+/g;

/** Cleans a quote for display inside a client question (never alters the original view). */
export function cleanQuoteForQuestion(quote: string): string {
  const cleaned = quote
    .replace(EMOJI_PATTERN, '')
    .replace(REPEATED_PUNCT, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= MAX_QUESTION_QUOTE_CHARS) return cleaned;
  const cut = cleaned.slice(0, MAX_QUESTION_QUOTE_CHARS - 1);
  const space = cut.lastIndexOf(' ');
  const trimmed = space > 20 ? cut.slice(0, space) : cut;
  return `${trimmed.trim()}…`;
}

function approxBudgetQuestion(item: ReviewItem): string {
  const m = /([₹$€£]?\s?\d[\d,.]*(?:\s?(?:k|lakhs?))?)/i.exec(item.value);
  const amount = m?.[1]?.trim() ?? item.value;
  const prefix = /^[₹$€£]/.test(amount) ? amount : `₹${amount}`;
  return `You said "${cleanQuoteForQuestion(item.quote ?? item.value)}" — is ${prefix} the maximum budget?`;
}

function questionText(item: ReviewItem): string {
  const info = DECISIONS[item.decision];
  if (item.approximate) return approxBudgetQuestion(item);
  if (item.label !== 'unclear' || !item.quote) return info.missingQuestion;
  const shortQuote = cleanQuoteForQuestion(item.quote);
  if (item.reason === HEDGE_REASON) {
    return `You said "${shortQuote}" — should this be in the first version, or left for later?`;
  }
  return info.unclearQuestion(shortQuote);
}

/** Formats chosen options as "(a) … (b) … (c) …" appended to a question. */
export function appendOptions(text: string, options?: readonly string[]): string {
  if (!options || options.length === 0) return text;
  const letters = 'abcdef';
  const parts = options.map((opt, idx) => `(${letters.charAt(idx)}) ${opt}`);
  return `${text} Options: ${parts.join(' ')}`;
}

/** One question per unresolved conflict (ranked first), then Unclear, Missing, and approx-budget items. */
export function buildQuestions(
  items: readonly ReviewItem[],
  conflicts: readonly Conflict[] = [],
  selectedOptions?: Readonly<Record<string, readonly string[]>>,
): ClientQuestion[] {
  const activeConflicts = conflicts.filter((c) => !c.resolved);
  const conflictDecisions = new Set(
    activeConflicts.filter((c) => c.kind === 'deadline').map((c) => c.decision),
  );
  const conflictQs: ClientQuestion[] = activeConflicts.map((c, idx) => ({
    decision: c.decision,
    text: c.question,
    rank: idx + 1,
    ticked: idx < TICKED_BY_DEFAULT,
    conflictId: c.id,
  }));

  const open = items.filter(
    (i) =>
      !i.superseded &&
      !conflictDecisions.has(i.decision) &&
      (i.label === 'unclear' || i.label === 'missing' || i.approximate === true),
  );
  const sorted = [...open].sort((a, b) => DECISIONS[a.decision].risk - DECISIONS[b.decision].risk);
  const offset = conflictQs.length;
  const itemQs: ClientQuestion[] = sorted.map((item, idx) => {
    const picked = selectedOptions?.[item.id];
    return {
      decision: item.decision,
      text: appendOptions(questionText(item), picked),
      rank: offset + idx + 1,
      ticked: offset + idx < TICKED_BY_DEFAULT || (picked !== undefined && picked.length > 0),
      itemId: item.id,
    };
  });
  return [...conflictQs, ...itemQs];
}

/** Plain text of the ticked questions, numbered, ready to paste into chat. */
export function formatQuestions(questions: readonly ClientQuestion[]): string {
  const ticked = questions.filter((q) => q.ticked);
  const lines = ticked.map((q, i) => `${String(i + 1)}. ${q.text}`);
  return ['Before I quote and start, could you confirm a few things?', ...lines].join('\n');
}
