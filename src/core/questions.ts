/**
 * @module core/questions
 * Client questions for every open decision, ordered by rework risk.
 */
import { DECISIONS } from './checklist';
import type { ClientQuestion, ReviewItem } from './types';

/** How many top questions are ticked for copying by default. */
export const TICKED_BY_DEFAULT = 6;

/** One question per Unclear item and per Missing decision, risk-ranked. */
export function buildQuestions(items: readonly ReviewItem[]): ClientQuestion[] {
  const open = items.filter((i) => i.label === 'unclear' || i.label === 'missing');
  const sorted = [...open].sort((a, b) => DECISIONS[a.decision].risk - DECISIONS[b.decision].risk);
  return sorted.map((item, index) => ({
    decision: item.decision,
    text: questionText(item),
    rank: index + 1,
    ticked: index < TICKED_BY_DEFAULT,
  }));
}

function questionText(item: ReviewItem): string {
  const info = DECISIONS[item.decision];
  return item.label === 'unclear' && item.quote
    ? info.unclearQuestion(item.quote)
    : info.missingQuestion;
}

/** Plain text of the ticked questions, numbered, ready to paste into chat. */
export function formatQuestions(questions: readonly ClientQuestion[]): string {
  const ticked = questions.filter((q) => q.ticked);
  const lines = ticked.map((q, i) => `${String(i + 1)}. ${q.text}`);
  return ['Before I quote and start, could you confirm a few things?', ...lines].join('\n');
}
