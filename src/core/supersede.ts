/**
 * @module core/supersede
 * Detects when the client changes their mind later in the same request
 * (e.g. "3-4 pages" ... "actually make it 6 pages", or "Budget is 30k. Sorry... max 20k").
 * Marks the earlier item as superseded instead of flagging a conflict.
 */
import type { DecisionId, ReviewItem, Span } from './types';

/** Reason shown on items replaced by a later statement. */
export const SUPERSEDED_REASON = 'Replaced by something said later';

const CORRECTION_PATTERN =
  /\b(?:actually|sorry|instead|change\s+it\s+to|make\s+it|no\s+wait|wait|update|revised|rather)\b/i;

const SUPERSEDABLE: ReadonlySet<DecisionId> = new Set(['pages', 'budget', 'deadline', 'revisions']);

const NUMBER_PATTERN = /\d[\d,.]*/;

function hasCorrectionBefore(request: string, span: Span): boolean {
  const windowStart = Math.max(0, span.start - 45);
  return CORRECTION_PATTERN.test(request.slice(windowStart, span.end));
}

function canSupersede(request: string, decision: DecisionId, span: Span): boolean {
  return decision === 'deadline' ? hasCorrectionBefore(request, span) : true;
}

/**
 * Marks earlier numeric items of the same decision as superseded when a later
 * statement replaces them. Deadlines require an explicit correction marker so
 * two conflicting dates are flagged as a conflict instead.
 */
export function applySupersede(request: string, items: readonly ReviewItem[]): ReviewItem[] {
  const supersededIds = new Set<string>();
  for (const decision of SUPERSEDABLE) {
    const group = items
      .filter(
        (i): i is ReviewItem & { readonly span: Span } =>
          i.decision === decision &&
          i.label !== 'excluded' &&
          i.label !== 'missing' &&
          i.span !== undefined &&
          NUMBER_PATTERN.test(i.value),
      )
      .sort((a, b) => a.span.start - b.span.start);

    if (group.length < 2) continue;
    const latest = group.pop();
    if (!latest || !canSupersede(request, decision, latest.span)) continue;
    for (const earlier of group) {
      if (earlier.value.toLowerCase() !== latest.value.toLowerCase()) {
        supersededIds.add(earlier.id);
      }
    }
  }
  if (supersededIds.size === 0) return [...items];
  return items.map((item) =>
    supersededIds.has(item.id) ? { ...item, superseded: true, reason: SUPERSEDED_REASON } : item,
  );
}
