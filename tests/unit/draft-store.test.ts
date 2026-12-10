/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest';
import { buildReview } from '../../src/core/review';
import { reviewWarnings, WARNINGS } from '../../src/core/warnings';
import {
  clearDraft,
  defaultStorage,
  DRAFT_KEY,
  loadDraft,
  saveDraft,
  type DraftStorage,
} from '../../src/lib/draft-store';

const result = buildReview({
  request: 'Website for my gym, budget 10k.',
  proposals: [],
  mode: 'rules',
});

function store(): DraftStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const broken: DraftStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('quota');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

describe('draft-store', () => {
  it('round-trips a review and clears it', () => {
    const s = store();
    saveDraft(s, result);
    expect(loadDraft(s)).toEqual(result);
    clearDraft(s);
    expect(loadDraft(s)).toBeNull();
  });

  it('rejects tampered or corrupt data and survives storage errors', () => {
    const s = store();
    s.data.set(DRAFT_KEY, JSON.stringify({ ...result, mode: 'evil' }));
    expect(loadDraft(s)).toBeNull();
    s.data.set(DRAFT_KEY, '{not json');
    expect(loadDraft(s)).toBeNull();
    expect(() => {
      saveDraft(broken, result);
      clearDraft(broken);
    }).not.toThrow();
    expect(loadDraft(broken)).toBeNull();
    expect(loadDraft(null)).toBeNull();
  });

  it('falls back to null when localStorage is blocked', () => {
    expect(defaultStorage()).not.toBeUndefined();
    const spy = vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(defaultStorage()).toBeNull();
    spy.mockRestore();
  });
});

describe('warnings', () => {
  it('flags missing deliverable and low detail, and stays quiet otherwise', () => {
    const bare = buildReview({ request: 'Hi, need some help.', proposals: [], mode: 'rules' });
    expect(reviewWarnings(bare)).toEqual([WARNINGS.noDeliverable, WARNINGS.lowDetail]);
    const rich = buildReview({
      request: 'Website for my gym, budget 10k, by 5 March.',
      proposals: [
        {
          decision: 'deliverable',
          label: 'confirmed',
          value: 'Gym site',
          quote: 'Website for my gym',
        },
        { decision: 'budget', label: 'confirmed', value: '10k', quote: 'budget 10k' },
      ],
      mode: 'ai',
    });
    expect(reviewWarnings(rich)).toEqual([]);
  });
});
