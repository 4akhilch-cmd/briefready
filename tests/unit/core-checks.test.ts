import { describe, expect, it } from 'vitest';
import { checklistFor, detectProjectType } from '../../src/core/checklist';
import { classifyContext } from '../../src/core/context';
import { applyEdit, removeItem, replaceItem } from '../../src/core/edit';
import { buildQuestions, formatQuestions } from '../../src/core/questions';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import { findQuote, normalise, words } from '../../src/core/text';
import type { ReviewItem } from '../../src/core/types';
import { findVagueTerms, isVagueOnly } from '../../src/core/vague';
import { verifyProposals } from '../../src/core/verify';

describe('text', () => {
  it('matches quotes across case, spacing, punctuation and curly quotes', () => {
    const request = 'We need a “Contact-Us”   page,\nASAP!';
    const span = findQuote(request, 'contact us page');
    expect(span && request.slice(span.start, span.end)).toBe('Contact-Us”   page');
  });

  it('rejects partial words, tiny and absent quotes', () => {
    expect(findQuote('whatsapp group', 'app')).toBeNull();
    expect(findQuote('website', 'x')).toBeNull();
    expect(findQuote('website', 'mobile app')).toBeNull();
    expect(findQuote('my app, my app', 'my app')).toEqual({ start: 0, end: 6 });
  });

  it('normalises and splits words', () => {
    expect(normalise('  A--b ').text).toBe('a b');
    expect(words('Budget: ₹20k!')).toEqual(['budget', '₹20k']);
  });
});

describe('vague words', () => {
  it('flags values made only of vague words', () => {
    expect(isVagueOnly('very modern')).toBe(true);
    expect(isVagueOnly('ASAP')).toBe(true);
    expect(isVagueOnly('bakery website')).toBe(false);
    expect(isVagueOnly('...')).toBe(false);
  });

  it('finds one vague phrase per family', () => {
    const hits = findVagueTerms('Clean, modern site as soon as possible at an affordable price');
    expect(hits.map((h) => [h.decision, h.phrase])).toEqual([
      ['deadline', 'as soon as possible'],
      ['style', 'modern'],
      ['budget', 'affordable'],
    ]);
  });
});

describe('negation and hedge context', () => {
  const ctx = (request: string, quote: string) => {
    const span = findQuote(request, quote);
    if (!span) throw new Error('quote missing');
    return classifyContext(request, span);
  };
  it('detects negation, hedges and clause breaks', () => {
    expect(ctx('We do not need a blog', 'a blog')).toBe('negated');
    expect(ctx('Maybe a blog later', 'a blog')).toBe('hedged');
    expect(ctx('Add a shop if possible', 'if possible')).toBe('hedged');
    expect(ctx('No login. Website for my gym', 'website for my gym')).toBe('plain');
  });
});

describe('verifyProposals', () => {
  it('drops missing quotes, de-duplicates and logs changed labels', () => {
    const request = 'Maybe a blog. Website for a gym.';
    const out = verifyProposals(request, [
      { decision: 'features', label: 'confirmed', value: 'Blog', quote: 'a blog' },
      {
        decision: 'deliverable',
        label: 'confirmed',
        value: 'Gym site',
        quote: 'Website for a gym',
      },
      {
        decision: 'deliverable',
        label: 'confirmed',
        value: 'Gym site',
        quote: 'website for a gym',
      },
      { decision: 'pages', label: 'confirmed', value: '3 pages', quote: '3 pages' },
    ]);
    expect(out.items.map((i) => i.label)).toEqual(['unclear', 'confirmed']);
    expect(out.caught.map((c) => c.kind)).toEqual(['downgraded', 'dropped']);
  });
});

describe('checklist', () => {
  it('detects web vs general projects', () => {
    expect(detectProjectType('Need an online store')).toBe('web');
    expect(detectProjectType('Edit my wedding video')).toBe('general');
    expect(checklistFor('general')).toHaveLength(7);
  });
});

const item = (over: Partial<ReviewItem>): ReviewItem => ({
  id: 'x',
  decision: 'deadline',
  label: 'missing',
  value: 'To be confirmed',
  ...over,
});

describe('questions', () => {
  it('ranks by risk, ticks the top six and formats', () => {
    const items = [
      item({ id: 's', decision: 'style', label: 'unclear', quote: 'modern' }),
      item({ id: 'f', decision: 'features', label: 'missing' }),
      ...['pages', 'content', 'hosting', 'done', 'budget'].map((d) =>
        item({ id: d, decision: d as ReviewItem['decision'] }),
      ),
      item({ id: 'ok', decision: 'deliverable', label: 'confirmed' }),
    ];
    const qs = buildQuestions(items);
    expect(qs).toHaveLength(7);
    expect(qs[0]?.decision).toBe('features');
    expect(qs.at(-1)?.text).toContain('"modern"');
    expect(qs.filter((q) => q.ticked)).toHaveLength(6);
    expect(formatQuestions(qs).split('\n')).toHaveLength(7);
  });
});

describe('edits', () => {
  it('requires a note to upgrade to Confirmed', () => {
    expect(applyEdit(item({}), { label: 'confirmed' })).toBeNull();
    const done = applyEdit(item({}), {
      label: 'confirmed',
      value: '1 March',
      note: 'agreed on call',
    });
    expect(done).toMatchObject({
      label: 'confirmed',
      value: '1 March',
      userNote: 'agreed on call',
    });
    expect(applyEdit(item({ label: 'confirmed' }), { value: '  ' })).toMatchObject({
      value: 'To be confirmed',
    });
  });

  it('replaces and removes items by id', () => {
    const list = [item({ id: 'a' }), item({ id: 'b' })];
    expect(replaceItem(list, 'a', { label: 'confirmed' })).toBeNull();
    expect(replaceItem(list, 'zz', {})).toEqual(list);
    expect(replaceItem(list, 'a', { label: 'unclear' })?.[0]?.label).toBe('unclear');
    expect(removeItem(list, 'a')).toHaveLength(1);
  });
});

describe('revisions decision', () => {
  it('confirms a stated number of rounds and flags vague ones', () => {
    const stated = 'Need a logo for my cafe with 2 rounds of revisions included.';
    const a = buildReview({ request: stated, proposals: rulesProposals(stated), mode: 'rules' });
    expect(a.items.find((i) => i.decision === 'revisions')?.label).toBe('confirmed');
    const vague = 'Need a logo for my cafe, with unlimited revisions please.';
    const b = buildReview({ request: vague, proposals: rulesProposals(vague), mode: 'rules' });
    expect(b.items.find((i) => i.decision === 'revisions')?.label).toBe('unclear');
  });
});

describe('hedged question', () => {
  it('asks whether tentative items belong in the first version', () => {
    const request = 'Need a website for my shop, maybe a blog later.';
    const review = buildReview({
      request,
      proposals: [{ decision: 'features', label: 'confirmed', value: 'Blog', quote: 'a blog' }],
      mode: 'ai',
    });
    const texts = buildQuestions(review.items).map((q) => q.text);
    expect(texts).toContain(
      'You said "a blog" — should this be in the first version, or left for later?',
    );
  });
});
