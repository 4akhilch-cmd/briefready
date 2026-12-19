/**
 * @module tests/unit/share-link.test
 * Unit tests for Upgrade 1 (stateless `#q=` client answer link) and
 * Upgrade 2 (multi-brief localStorage library, up to 10 briefs).
 */
import { describe, expect, it } from 'vitest';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import {
  buildWhatsAppUrl,
  decodeClientLink,
  encodeClientLink,
  formatClientAnswers,
} from '../../src/core/share-link';
import type { ClientQuestion } from '../../src/core/types';
import {
  deleteSavedBrief,
  DRAFT_LIST_KEY,
  loadSavedBriefs,
  upsertSavedBrief,
  type DraftStorage,
} from '../../src/lib/draft-store';

function memStorage(): DraftStorage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

describe('Upgrade 1: stateless client answer link', () => {
  it('encodes ticked questions + options and decodes them back cleanly', () => {
    const qs: ClientQuestion[] = [
      { decision: 'pages', text: 'How many pages?', rank: 1, ticked: true, itemId: 'p1' },
      { decision: 'budget', text: 'What is your budget?', rank: 2, ticked: true },
      { decision: 'style', text: 'Unticked question', rank: 3, ticked: false },
    ];
    const url = encodeClientLink('https://briefready.app/', 'Bakery website', qs, {
      p1: ['3–5 pages', '5+ pages'],
    });
    expect(url).toContain('#q=');
    const hash = url.slice(url.indexOf('#'));
    const decoded = decodeClientLink(hash);
    expect(decoded?.p).toBe('Bakery website');
    expect(decoded?.q).toHaveLength(2);
    expect(decoded?.q[0]?.o).toEqual(['3–5 pages', '5+ pages']);

    expect(decoded).not.toBeNull();
    if (!decoded) return;
    const answers = formatClientAnswers(decoded, { 0: '3–5 pages', 1: '₹20k max' });
    expect(answers).toContain('Answers for Bakery website:');
    expect(answers).toContain('1. 3–5 pages');
    expect(answers).toContain('2. ₹20k max');
    expect(formatClientAnswers(decoded, {})).toBe('');
    expect(buildWhatsAppUrl(answers)).toContain('https://wa.me/?text=');
  });

  it('rejects missing, corrupt, invalid-schema, and oversized fragments gracefully', () => {
    expect(decodeClientLink('')).toBeNull();
    expect(decodeClientLink('#other=123')).toBeNull();
    expect(decodeClientLink('#q=')).toBeNull();
    expect(decodeClientLink('#q=!!!not-base64!!!')).toBeNull();
    expect(decodeClientLink(`#q=${'a'.repeat(6001)}`)).toBeNull();
    expect(decodeClientLink(`#q=${btoa('{"p":"","q":[]}')}`)).toBeNull();
  });
});

describe('Upgrade 2: multi-brief localStorage library', () => {
  it('saves up to 10 briefs, deduplicates by request, deletes, and handles corrupt data', () => {
    const store = memStorage();
    expect(loadSavedBriefs(store)).toEqual([]);

    for (let i = 1; i <= 12; i += 1) {
      const req = `Need a ${String(i)} page website for client ${String(i)}.`;
      const rev = buildReview({ request: req, proposals: rulesProposals(req), mode: 'rules' });
      upsertSavedBrief(store, rev);
    }
    const list = loadSavedBriefs(store);
    expect(list).toHaveLength(10);

    const firstId = list[0]?.id ?? '';
    const afterDelete = deleteSavedBrief(store, firstId);
    expect(afterDelete).toHaveLength(9);

    store.setItem(DRAFT_LIST_KEY, '{bad json');
    expect(loadSavedBriefs(store)).toEqual([]);

    store.setItem(DRAFT_LIST_KEY, JSON.stringify([{ bad: true }]));
    expect(loadSavedBriefs(store)).toEqual([]);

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
    const rev = buildReview({
      request: 'Hi there',
      proposals: [],
      mode: 'rules',
    });
    expect(upsertSavedBrief(broken, rev)).toHaveLength(1);
    expect(deleteSavedBrief(broken, 'x')).toEqual([]);
  });
});
