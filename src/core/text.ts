/**
 * @module core/text
 * Quote matching that tolerates case, spacing, punctuation and curly quotes,
 * while still mapping the match back to exact characters of the original
 * request (for highlighting).
 */
import type { Span } from './types';

/** Normalised text plus, for each normalised char, its index in the source. */
interface Normalised {
  readonly text: string;
  readonly map: readonly number[];
}

const WORD_CHAR = /[\p{L}\p{M}\p{N}₹$€£%]/u;

/** Lower-cases and turns every run of non-word characters into one space. */
export function normalise(source: string): Normalised {
  let text = '';
  const map: number[] = [];
  let pendingSpace = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source.charAt(i).toLowerCase();
    if (!WORD_CHAR.test(ch)) {
      pendingSpace = text.length > 0;
      continue;
    }
    if (pendingSpace) {
      text += ' ';
      map.push(i);
      pendingSpace = false;
    }
    text += ch;
    map.push(i);
  }
  return { text, map };
}

/** Finds where `quote` occurs in `request`; null when it does not occur. */
export function findQuote(request: string, quote: string): Span | null {
  return findAllQuotes(request, quote)[0] ?? null;
}

/** Finds every whole-word occurrence of `quote` in `request`, in order. */
export function findAllQuotes(request: string, quote: string): Span[] {
  const needle = normalise(quote).text;
  if (needle.length < 2) return [];
  const hay = normalise(request);
  const spans: Span[] = [];
  let from = 0;
  for (;;) {
    const at = findWholeWordsFrom(hay.text, needle, from);
    if (at < 0) return spans;
    const start = hay.map[at] ?? 0;
    const end = (hay.map[at + needle.length - 1] ?? start) + 1;
    spans.push({ start, end });
    from = at + needle.length;
  }
}

/** Index of `needle` in `hay` starting and ending on word boundaries, or -1. */
function findWholeWordsFrom(hay: string, needle: string, startFrom: number): number {
  let from = startFrom;
  for (;;) {
    const at = hay.indexOf(needle, from);
    if (at < 0) return -1;
    const before = at === 0 || hay.charAt(at - 1) === ' ';
    const after = at + needle.length === hay.length || hay.charAt(at + needle.length) === ' ';
    if (before && after) return at;
    from = at + 1;
  }
}

/** Splits text into lower-case words (letters, digits and currency signs). */
export function words(text: string): string[] {
  return normalise(text).text.split(' ').filter(Boolean);
}
