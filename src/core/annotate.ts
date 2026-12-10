/**
 * @module core/annotate
 * Splits the client's request into plain text and marked spans so the
 * original wording can show, in place, which words back which label.
 */
import type { Label, ReviewItem, Span } from './types';

/** A piece of the request: plain text, an item's quote, or the active highlight. */
export interface Segment {
  readonly text: string;
  /** Label of the item this text backs, when it is a quote. */
  readonly label?: Label;
  /** True for the span the user asked to see. */
  readonly active?: boolean;
}

interface Mark extends Span {
  readonly label?: Label;
  readonly active?: boolean;
}

const overlaps = (a: Span, b: Span): boolean => a.start < b.end && b.start < a.end;

/** Picks non-overlapping marks: the active highlight first, then items in order. */
function pickMarks(items: readonly ReviewItem[], highlight: Span | null): Mark[] {
  const candidates: Mark[] = [
    ...(highlight ? [{ ...highlight, active: true }] : []),
    ...items.flatMap((i) => (i.span ? [{ ...i.span, label: i.label }] : [])),
  ];
  const picked: Mark[] = [];
  for (const mark of candidates) {
    if (mark.end > mark.start && !picked.some((p) => overlaps(p, mark))) picked.push(mark);
  }
  return picked.sort((a, b) => a.start - b.start);
}

/**
 * Splits `request` into segments for display.
 * @param request The client's words, unchanged.
 * @param items Review items; those with a span become marked segments.
 * @param highlight The span to show as active, if any.
 * @returns Segments whose texts join back to exactly `request`.
 */
export function annotate(
  request: string,
  items: readonly ReviewItem[],
  highlight: Span | null,
): Segment[] {
  const segments: Segment[] = [];
  let cursor = 0;
  for (const mark of pickMarks(items, highlight)) {
    if (mark.start > cursor) segments.push({ text: request.slice(cursor, mark.start) });
    const { label, active } = mark;
    segments.push({
      text: request.slice(mark.start, mark.end),
      ...(label ? { label } : {}),
      ...(active ? { active } : {}),
    });
    cursor = mark.end;
  }
  if (cursor < request.length) segments.push({ text: request.slice(cursor) });
  return segments;
}
