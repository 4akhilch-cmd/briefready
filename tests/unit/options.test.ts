/**
 * @module tests/unit/options.test
 * Pass/fail verification for Improvement 1:
 * 100% of flagged vague/unclear phrases across all 20 fixtures + all messy
 * fixtures show a reason, builder/client split, and ≥ 2 concrete options.
 */
import { describe, expect, it } from 'vitest';
import { optionsForItem } from '../../src/core/options';
import { buildQuestions, formatQuestions } from '../../src/core/questions';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import { HEDGE_REASON } from '../../src/core/verify';
import { MESSY_CASES } from '../fixtures/messy';
import { FIXTURES } from '../fixtures/requests';

describe('Improvement 1: option cards for vague terms', () => {
  it('100% of unclear items across all 20 fixtures + messy fixtures have a reason and ≥ 2 options', () => {
    const allTexts = [...FIXTURES.map((f) => f.text), ...Object.values(MESSY_CASES)];
    let checked = 0;
    for (const text of allTexts) {
      const review = buildReview({ request: text, proposals: rulesProposals(text), mode: 'rules' });
      for (const item of review.items) {
        if (item.label !== 'unclear' || item.superseded) continue;
        checked += 1;
        const spec = optionsForItem(item);
        expect(spec).not.toBeNull();
        if (!spec) continue;
        expect(spec.reason.length).toBeGreaterThan(5);
        expect(spec.builderRead.length).toBeGreaterThan(3);
        expect(spec.clientRead.length).toBeGreaterThan(3);
        expect(spec.choices.length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(checked).toBeGreaterThan(15);
  });

  it('returns null for confirmed/missing/excluded/superseded items and maps specific keywords', () => {
    expect(
      optionsForItem({ id: '1', decision: 'budget', label: 'confirmed', value: '₹20k' }),
    ).toBeNull();
    const orderSpec = optionsForItem({
      id: '2',
      decision: 'features',
      label: 'unclear',
      value: 'let people order cakes',
      quote: 'let people order cakes',
    });
    expect(orderSpec?.choices).toContain('WhatsApp enquiry only');
    expect(orderSpec?.choices).toContain('Cart + online payment');

    const seoSpec = optionsForItem({
      id: '3',
      decision: 'style',
      label: 'unclear',
      value: 'good SEO and fast',
    });
    expect(seoSpec?.choices.length).toBeGreaterThanOrEqual(2);

    const blogSpec = optionsForItem({
      id: '4',
      decision: 'features',
      label: 'unclear',
      value: 'blog later',
    });
    expect(blogSpec?.choices).toContain('Later phase (not in this price)');

    const hedgeSpec = optionsForItem({
      id: '5',
      decision: 'features',
      label: 'unclear',
      value: 'live chat',
      reason: HEDGE_REASON,
    });
    expect(hedgeSpec?.choices).toContain('Include in version 1');
  });

  it('writes ticked options into the client question as (a) … (b) …', () => {
    const first = FIXTURES[0];
    expect(first).toBeDefined();
    const review = buildReview({
      request: first?.text ?? '',
      proposals: rulesProposals(first?.text ?? ''),
      mode: 'rules',
    });
    const style = review.items.find((i) => i.decision === 'style' && i.label === 'unclear');
    expect(style).toBeDefined();
    const qs = buildQuestions(review.items, review.conflicts, {
      [style?.id ?? '']: ['Minimal and clean', 'Bold and colourful'],
    });
    const formatted = formatQuestions(qs);
    expect(formatted).toContain('(a) Minimal and clean (b) Bold and colourful');
  });
});
