import { describe, expect, it } from 'vitest';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import { normalise } from '../../src/core/text';
import type { Proposal, ReviewResult } from '../../src/core/types';
import { FIXTURES } from '../fixtures/requests';

const rulesReview = (text: string): ReviewResult =>
  buildReview({ request: text, proposals: rulesProposals(text), mode: 'rules' });

/** Improvement 1 invariant: every Confirmed item quotes the request exactly. */
function unbackedConfirmed(review: ReviewResult): number {
  return review.items.filter((i) => {
    if (i.label !== 'confirmed') return false;
    if (!i.span || !i.quote) return true;
    const spanText = review.request.slice(i.span.start, i.span.end);
    return normalise(spanText).text !== normalise(i.quote).text;
  }).length;
}

describe('20-request fixture suite (rules-only mode)', () => {
  it('has 20 fixtures', () => {
    expect(FIXTURES).toHaveLength(20);
  });

  for (const f of FIXTURES) {
    it(f.name, () => {
      const review = rulesReview(f.text);
      expect(review.projectType).toBe(f.type);
      expect(unbackedConfirmed(review)).toBe(0);
      const got = Object.fromEntries(
        Object.keys(f.rules).map((d) => {
          const labels = review.items.filter((i) => i.decision === d).map((i) => i.label);
          return [d, labels.includes('confirmed') ? 'confirmed' : (labels[0] ?? 'none')];
        }),
      );
      expect(got).toEqual(f.rules);
    });
  }
});

describe('20-request fixture suite (adversarial AI output)', () => {
  it('drops every invented quote and never confirms one', () => {
    for (const f of FIXTURES) {
      const invented: Proposal[] = [
        {
          decision: 'pages',
          label: 'confirmed',
          value: '5 pages',
          quote: 'five page layout with blog',
        },
        {
          decision: 'deadline',
          label: 'confirmed',
          value: '2 weeks',
          quote: 'deliver in two weeks max',
        },
        {
          decision: 'budget',
          label: 'confirmed',
          value: '₹50k',
          quote: 'budget of fifty thousand',
        },
      ];
      const review = buildReview({ request: f.text, proposals: invented, mode: 'ai' });
      expect(
        review.caught.filter(
          (c) => c.kind === 'dropped' && c.reason === 'quote not found in the client message',
        ),
      ).toHaveLength(3);
      expect(unbackedConfirmed(review)).toBe(0);
    }
  });
});
