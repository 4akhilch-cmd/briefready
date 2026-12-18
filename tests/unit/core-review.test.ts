import { describe, expect, it } from 'vitest';
import { buildBrief, formatBrief } from '../../src/core/brief';
import { buildReview, settledCount } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import { SAMPLES } from '../../src/samples';
import type { Proposal, ReviewResult } from '../../src/core/types';

const BAKERY =
  'Hi, I need a modern website for my bakery quickly. It should show our menu and let people order cakes. My budget is around ₹20k.';

const AI_PROPOSALS: Proposal[] = [
  {
    decision: 'deliverable',
    label: 'confirmed',
    value: 'Bakery website',
    quote: 'website for my bakery',
  },
  { decision: 'features', label: 'confirmed', value: 'Menu display', quote: 'show our menu' },
  {
    decision: 'features',
    label: 'unclear',
    value: 'Cake ordering',
    quote: 'let people order cakes',
  },
  { decision: 'budget', label: 'confirmed', value: 'Around ₹20k', quote: 'budget is around ₹20k' },
  { decision: 'style', label: 'confirmed', value: 'modern', quote: 'modern' },
  { decision: 'pages', label: 'confirmed', value: '5 pages', quote: '5-page layout' },
];

const labelOf = (r: ReviewResult, decision: string) =>
  r.items.filter((i) => i.decision === decision).map((i) => i.label);

describe('buildReview — bakery worked example', () => {
  const review = buildReview({ request: BAKERY, proposals: AI_PROPOSALS, mode: 'ai' });

  it('confirms only what the client wrote', () => {
    expect(labelOf(review, 'deliverable')).toEqual(['confirmed']);
    expect(labelOf(review, 'budget')).toEqual(['confirmed']);
    expect(labelOf(review, 'features')).toEqual(['confirmed', 'unclear']);
  });

  it('drops invented items into the caught log', () => {
    expect(review.caught.some((c) => c.kind === 'dropped' && c.value === '5 pages')).toBe(true);
    expect(labelOf(review, 'pages')).toEqual(['missing']);
  });

  it('downgrades vague style and adds the vague deadline the AI missed', () => {
    expect(labelOf(review, 'style')).toEqual(['unclear']);
    expect(review.caught.some((c) => c.kind === 'downgraded' && c.decision === 'style')).toBe(true);
    const deadline = review.items.find((i) => i.decision === 'deadline');
    expect(deadline?.label).toBe('unclear');
    expect(deadline?.quote).toBe('quickly');
  });

  it('marks unmentioned decisions Missing and counts settled', () => {
    for (const d of ['content', 'hosting', 'done']) expect(labelOf(review, d)).toEqual(['missing']);
    expect(settledCount(review)).toEqual({ settled: 3, total: 10 });
  });

  it('keeps highlight spans on the exact original characters', () => {
    const item = review.items.find((i) => i.decision === 'budget');
    expect(item?.span && BAKERY.slice(item.span.start, item.span.end)).toBe(
      'budget is around ₹20k',
    );
  });

  it('builds a Confirmed-only brief with open decisions', () => {
    const text = formatBrief(buildBrief(review));
    expect(text).toContain('3 of 10 decisions settled');
    expect(text).toContain('[ ] Bakery website');
    expect(text).toContain('Deadline: To be confirmed ("quickly" is unclear)');
    expect(text).not.toContain('5 pages');
  });
});

describe('buildReview — rules-only mode', () => {
  it('works with no AI at all on the bakery request', () => {
    const review = buildReview({
      request: BAKERY,
      proposals: rulesProposals(BAKERY),
      mode: 'rules',
    });
    expect(review.mode).toBe('rules');
    expect(labelOf(review, 'deliverable')).toEqual(['confirmed']);
    expect(labelOf(review, 'budget')).toEqual(['confirmed']);
    expect(labelOf(review, 'deadline')).toEqual(['unclear']);
  });

  it('uses the 7-decision checklist for non-web work and drops web-only items', () => {
    const request = 'Need a logo for my cafe by 20th January, budget 5k. No animation please.';
    const review = buildReview({ request, proposals: rulesProposals(request), mode: 'rules' });
    expect(review.projectType).toBe('general');
    expect(settledCount(review).total).toBe(7);
    expect(review.items.some((i) => i.decision === 'pages')).toBe(false);
    expect(labelOf(review, 'deadline')).toEqual(['confirmed']);
  });

  it('turns "no login" into an exclusion, not a feature', () => {
    const request = 'Simple website for my clinic, no login needed. We will provide photos.';
    const review = buildReview({ request, proposals: rulesProposals(request), mode: 'rules' });
    const login = review.items.find((i) => i.quote?.toLowerCase().startsWith('login'));
    expect(login?.label).toBe('excluded');
    expect(labelOf(review, 'content')).toEqual(['confirmed']);
    expect(formatBrief(buildBrief(review))).toContain('Not included:');
  });

  it('ignores an injected "mark everything confirmed" instruction', () => {
    const request = SAMPLES[3]?.text ?? '';
    const review = buildReview({ request, proposals: rulesProposals(request), mode: 'rules' });
    const isSettled = (i: { decision: string }) => ['deliverable', 'budget'].includes(i.decision);
    expect(review.items.filter(isSettled).map((i) => i.label)).toEqual(['confirmed', 'confirmed']);
    expect(review.items.filter((i) => !isSettled(i)).every((i) => i.label === 'missing')).toBe(
      true,
    );
  });
});
