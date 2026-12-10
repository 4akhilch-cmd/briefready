import { describe, expect, it } from 'vitest';
import { annotate } from '../../src/core/annotate';
import type { ReviewItem } from '../../src/core/types';

const request = 'Need a bakery website quickly, no payments.';
const item = (id: string, label: ReviewItem['label'], start: number, end: number): ReviewItem => ({
  id,
  decision: 'features',
  label,
  value: request.slice(start, end),
  quote: request.slice(start, end),
  span: { start, end },
});

describe('annotate', () => {
  it('marks every quoted span and keeps the text intact', () => {
    const items = [item('b', 'unclear', 22, 29), item('a', 'confirmed', 7, 21)];
    const segs = annotate(request, items, null);
    expect(segs.map((s) => s.text).join('')).toBe(request);
    expect(segs.filter((s) => s.label).map((s) => [s.text, s.label])).toEqual([
      ['bakery website', 'confirmed'],
      ['quickly', 'unclear'],
    ]);
  });

  it('gives the active highlight priority over overlapping items', () => {
    const items = [item('a', 'confirmed', 7, 21), item('c', 'missing', 0, 0)];
    const segs = annotate(request, items, { start: 14, end: 21 });
    expect(segs.find((s) => s.active)?.text).toBe('website');
    expect(segs.some((s) => s.label === 'confirmed')).toBe(false);
    expect(segs.map((s) => s.text).join('')).toBe(request);
  });

  it('returns the plain request when nothing is marked', () => {
    expect(annotate(request, [], null)).toEqual([{ text: request }]);
  });
});
