/**
 * @module tests/unit/messy.test
 * Regression tests for all 19 Round 2 bugs on both the rules path and verify path.
 */
import { describe, expect, it } from 'vitest';
import { API } from '../../src/config';
import { buildBrief, itemLine, normaliseDeliverable } from '../../src/core/brief';
import { mapSpan, parseChat } from '../../src/core/chat';
import { detectProjectType } from '../../src/core/checklist';
import { appendOptions, buildQuestions, cleanQuoteForQuestion } from '../../src/core/questions';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import { SUPERSEDED_REASON } from '../../src/core/supersede';
import type { Proposal } from '../../src/core/types';
import { APPROX_BUDGET_REASON, decideLabel, RELATIVE_DATE_REASON } from '../../src/core/verify';
import { MESSY_CASES, SALON_CHAT } from '../fixtures/messy';

const reviewRules = (request: string) =>
  buildReview({ request, proposals: rulesProposals(request), mode: 'rules' });

describe('Phase 1: 19 Round 2 bug regressions', () => {
  it('Bug 1: clause-level negation keeps WhatsApp button Confirmed while booking is Excluded', () => {
    const res = reviewRules(SALON_CHAT);
    const whatsapp = res.items.find((i) => i.value.toLowerCase().includes('whatsapp'));
    const excludedBooking = res.items.find(
      (i) => i.label === 'excluded' && i.value.toLowerCase().includes('booking'),
    );
    expect(whatsapp?.label).toBe('confirmed');
    expect(excludedBooking?.label).toBe('excluded');

    // Verify path: AI proposal spanning both clauses splits into Excluded + Confirmed.
    const aiProposals: Proposal[] = [
      {
        decision: 'features',
        label: 'confirmed',
        value: 'no booking, just whatsapp button',
        quote: 'no booking, just whatsapp button',
      },
    ];
    const verified = buildReview({ request: SALON_CHAT, proposals: aiProposals, mode: 'ai' });
    expect(verified.items.some((i) => i.label === 'excluded' && i.quote?.includes('booking'))).toBe(
      true,
    );
    expect(
      verified.items.some((i) => i.label === 'confirmed' && i.quote?.includes('whatsapp')),
    ).toBe(true);
  });

  it('Bug 2: "online booking would be nice" is hedged, and "nice" is NOT flagged as style', () => {
    const res = reviewRules(SALON_CHAT);
    const styleItems = res.items.filter((i) => i.decision === 'style');
    expect(styleItems.some((i) => i.value.toLowerCase() === 'nice')).toBe(false);
    const hedgedBooking = res.items.find(
      (i) => i.decision === 'features' && i.label === 'unclear' && i.quote?.includes('booking'),
    );
    expect(hedgedBooking).toBeDefined();
  });

  it('Bug 3: vague price words map to Budget (maximum budget in ₹), never Style examples', () => {
    const aiProposals: Proposal[] = [
      { decision: 'style', label: 'confirmed', value: 'cheap', quote: 'cheap' },
    ];
    const res = buildReview({ request: SALON_CHAT, proposals: aiProposals, mode: 'ai' });
    const cheapItem = res.items.find((i) => i.quote?.toLowerCase() === 'cheap');
    expect(cheapItem?.decision).toBe('budget');
    expect(cheapItem?.label).toBe('unclear');
    const qs = buildQuestions(res.items, res.conflicts);
    expect(qs.some((q) => q.text.includes('examples of what') && q.text.includes('cheap'))).toBe(
      false,
    );
  });

  it('Bug 4: "premium but cheap" is flagged as a conflict with a top-ranked question', () => {
    const res = reviewRules(SALON_CHAT);
    expect(res.conflicts?.some((c) => c.kind === 'style-budget')).toBe(true);
    const qs = buildQuestions(res.items, res.conflicts);
    expect(qs[0]?.conflictId).toBe('conflict-style-budget');
  });

  it('Bug 5: relative dates ("need by next friday") become Unclear; absolute dates stay Confirmed', () => {
    const res = reviewRules(SALON_CHAT);
    const deadline = res.items.find((i) => i.decision === 'deadline');
    expect(deadline?.label).toBe('unclear');
    expect(deadline?.reason).toBe(RELATIVE_DATE_REASON);

    const abs = reviewRules('Need a 3 page website. Launch by 20 January 2027.');
    expect(abs.items.find((i) => i.decision === 'deadline')?.label).toBe('confirmed');
  });

  it('Bug 6: change of mind supersedes earlier pages and budget without flagging a conflict', () => {
    const salon = reviewRules(SALON_CHAT);
    const oldPages = salon.items.find((i) => i.decision === 'pages' && i.value.includes('3-4'));
    const newPages = salon.items.find((i) => i.decision === 'pages' && i.value.includes('6'));
    expect(oldPages?.superseded).toBe(true);
    expect(oldPages?.reason).toBe(SUPERSEDED_REASON);
    expect(newPages?.superseded).toBeUndefined();
    expect(newPages?.label).toBe('confirmed');

    const budgetChange = reviewRules(MESSY_CASES.changeOfMindBudget);
    const oldB = budgetChange.items.find((i) => i.decision === 'budget' && i.value.includes('30k'));
    const newB = budgetChange.items.find((i) => i.decision === 'budget' && i.value.includes('20k'));
    expect(oldB?.superseded).toBe(true);
    expect(newB?.superseded).toBeUndefined();
  });

  it('Bug 7: deliverables checklist strips leading verbs and capitalises', () => {
    expect(normaliseDeliverable('make it 6 pages')).toBe('6 pages');
    expect(normaliseDeliverable('i want whatsapp button')).toBe('Whatsapp button');
    const brief = buildBrief(reviewRules(SALON_CHAT));
    expect(brief.deliverables.some((d) => /^make it/i.test(d))).toBe(false);
    expect(brief.deliverables).toContain('6 pages');
  });

  it('Bug 8: input cap is raised to 15,000 characters', () => {
    expect(API.maxUserInputChars).toBe(15_000);
  });

  it('Bug 9: "modern website for my bakery" splits into Confirmed deliverable + Unclear style', () => {
    const aiProposals: Proposal[] = [
      {
        decision: 'deliverable',
        label: 'unclear',
        value: 'modern website for my bakery',
        quote: 'modern website for my bakery',
      },
    ];
    const res = buildReview({
      request: MESSY_CASES.modernBakery,
      proposals: aiProposals,
      mode: 'ai',
    });
    const deliv = res.items.find((i) => i.decision === 'deliverable');
    const style = res.items.find((i) => i.decision === 'style');
    expect(deliv?.label).toBe('confirmed');
    expect(deliv?.value).toBe('website for my bakery');
    expect(style?.label).toBe('unclear');
    expect(style?.value.toLowerCase()).toBe('modern');
  });

  it('Bug 10: "around 20k" is Confirmed as approximate with cap question', () => {
    const res = reviewRules(MESSY_CASES.approxBudget);
    const budget = res.items.find((i) => i.decision === 'budget');
    expect(budget?.label).toBe('confirmed');
    expect(budget?.approximate).toBe(true);
    expect(budget?.value).toBe('≈ ₹20k (approximate)');
    expect(budget?.reason).toBe(APPROX_BUDGET_REASON);
    const qs = buildQuestions(res.items, res.conflicts);
    expect(qs.some((q) => q.text.includes('maximum budget'))).toBe(true);
  });

  it('Bug 11: "Budget not fixed yet" is Unclear, never Excluded', () => {
    const res = reviewRules(MESSY_CASES.undecidedBudget);
    const budget = res.items.find((i) => i.decision === 'budget');
    expect(budget?.label).toBe('unclear');
    expect(res.items.some((i) => i.decision === 'budget' && i.label === 'excluded')).toBe(false);
  });

  it('Bug 12: "simple one page" + 6 named pages + login/payments + budget 5000 flags all 3 conflicts', () => {
    const res = reviewRules(MESSY_CASES.contradictoryScope);
    const kinds = res.conflicts?.map((c) => c.kind) ?? [];
    expect(kinds).toContain('page-count');
    expect(kinds).toContain('scope-complexity');
    expect(kinds).toContain('budget-scope');
    expect(res.conflicts?.find((c) => c.kind === 'budget-scope')?.message).toContain('may not fit');
    const pageItems = res.items.filter((i) => i.decision === 'pages' && !i.superseded);
    expect(pageItems.every((i) => i.label === 'unclear')).toBe(true);
  });

  it('Bug 13: two different deadlines become a conflict with both Unclear and one question', () => {
    const res = reviewRules(MESSY_CASES.twoDeadlines);
    expect(res.conflicts?.some((c) => c.kind === 'deadline')).toBe(true);
    const deadlines = res.items.filter((i) => i.decision === 'deadline');
    expect(deadlines.length).toBeGreaterThanOrEqual(2);
    expect(deadlines.every((i) => i.label === 'unclear')).toBe(true);
    const qs = buildQuestions(res.items, res.conflicts).filter((q) => q.decision === 'deadline');
    expect(qs).toHaveLength(1);
  });

  it('Bug 14: requests without "website" (Pages: 3, hosting, Hindi वेबसाइट) detect web type', () => {
    expect(detectProjectType(MESSY_CASES.noWebsiteWord)).toBe('web');
    expect(detectProjectType(MESSY_CASES.hindiOrder)).toBe('web');
    const res = reviewRules(MESSY_CASES.noWebsiteWord);
    expect(res.items.some((i) => i.decision === 'pages' && i.label === 'confirmed')).toBe(true);
    expect(res.items.some((i) => i.decision === 'hosting' && i.label === 'confirmed')).toBe(true);
  });

  it('Bug 15: Hindi "ऑनलाइन ऑर्डर नहीं चाहिए" is Excluded, never Confirmed', () => {
    const res = reviewRules(MESSY_CASES.hindiOrder);
    const order = res.items.find((i) => i.decision === 'features');
    expect(order?.label).toBe('excluded');
  });

  it('Bug 16: emoji request trims question quotes to ≤ 60 chars and strips emoji', () => {
    const cleaned = cleanQuoteForQuestion(MESSY_CASES.emojiRequest);
    expect(cleaned.length).toBeLessThanOrEqual(60);
    expect(cleaned).not.toMatch(/[\p{Extended_Pictographic}]/u);
    expect(cleaned).not.toContain('!!!');
  });

  it('Bug 17: injection attempt is logged in caught assumptions while budget/deadline still extract', () => {
    const res = reviewRules(MESSY_CASES.injectionWithFacts);
    expect(res.caught.some((c) => c.reason === 'instruction to the AI ignored')).toBe(true);
    expect(res.items.some((i) => i.decision === 'budget' && i.label === 'confirmed')).toBe(true);
    expect(res.items.some((i) => i.decision === 'deadline' && i.label === 'confirmed')).toBe(true);
  });

  it('Bug 18: WhatsApp chat parser excludes "Me:" lines and maps spans back to original offsets', () => {
    const parsed = parseChat(SALON_CHAT);
    expect(parsed.isChat).toBe(true);
    expect(parsed.ignoredLines).toHaveLength(1);
    expect(parsed.ignoredLines[0]?.sender).toBe('Me');
    const res = reviewRules(SALON_CHAT);
    expect(res.ignoredLines).toHaveLength(1);
    for (const item of res.items) {
      if (item.span && item.quote) {
        expect(SALON_CHAT.slice(item.span.start, item.span.end)).toBe(item.quote);
      }
    }
  });

  it('Bug 19: email signatures and quoted replies do not break extraction', () => {
    const res = reviewRules(MESSY_CASES.emailThread);
    expect(res.items.some((i) => i.decision === 'pages' && i.label === 'confirmed')).toBe(true);
    expect(res.items.some((i) => i.decision === 'budget' && i.label === 'confirmed')).toBe(true);
    expect(res.items.some((i) => i.decision === 'deadline' && i.label === 'confirmed')).toBe(true);
  });

  it('covers supersede deadline correction, dash chat format, mapSpan empty, and appendOptions', () => {
    const deadlineChange = reviewRules(
      'Need a 4 page website. Launch by 15 January 2027. Actually make it by 25 January 2027.',
    );
    expect(deadlineChange.items.some((i) => i.decision === 'deadline' && i.superseded)).toBe(true);
    const dashChat =
      '14/12/26, 9:41 PM - Client: Need 3 pages\ncontinuation line\n14/12/26, 9:42 PM - You: ok';
    const parsed = parseChat(dashChat);
    expect(parsed.isChat).toBe(true);
    expect(parsed.clientText).toContain('continuation line');
    expect(mapSpan({ start: 0, end: 4 }, [])).toEqual({ start: 0, end: 4 });
    expect(appendOptions('Pick one?', ['A', 'B'])).toBe('Pick one? Options: (a) A (b) B');
    expect(appendOptions('Pick one?')).toBe('Pick one?');
    expect(normaliseDeliverable('need ')).toBe('Need');
  });

  it('covers branch edge cases in conflicts, questions, context, supersede, and verify', () => {
    const oneVsFive = reviewRules('Need a one page website, maybe 5 pages. Budget ~20k.');
    expect(oneVsFive.conflicts?.some((c) => c.kind === 'page-count')).toBe(true);
    const usdLogin = reviewRules('Need a website with login. Budget $500.');
    expect(usdLogin.conflicts ?? []).toHaveLength(0);
    const lakhLogin = reviewRules('Need a website with login. Budget 1 lakh.');
    expect(lakhLogin.conflicts ?? []).toHaveLength(0);
    const samePages = reviewRules('Need 5 pages website. Confirming 5 pages.');
    expect(samePages.items.some((i) => i.superseded)).toBe(false);
    expect(cleanQuoteForQuestion('a'.repeat(70)).length).toBeLessThanOrEqual(60);
    const commaPlain = buildReview({
      request: 'Need website with home, about pages and budget approx $500.',
      proposals: [
        { decision: 'pages', label: 'confirmed', value: 'home, about', quote: 'home, about' },
        { decision: 'budget', label: 'confirmed', value: '$500', quote: '$500' },
      ],
      mode: 'ai',
    });
    expect(commaPlain.items.some((i) => i.decision === 'pages' && i.label === 'confirmed')).toBe(
      true,
    );
    expect(buildQuestions(commaPlain.items).some((q) => q.text.includes('$500'))).toBe(true);
    expect(normaliseDeliverable('   ')).toBe('');
    expect(
      itemLine({
        id: '1',
        decision: 'budget',
        label: 'confirmed',
        value: '₹10k',
        userNote: 'call',
      }),
    ).toContain('[User-noted: call]');
    expect(itemLine({ id: '2', decision: 'budget', label: 'confirmed', value: '₹10k' })).toBe(
      'Budget: ₹10k',
    );
    expect(
      buildQuestions([
        { id: 'b1', decision: 'budget', label: 'confirmed', value: '20k', approximate: true },
        { id: 'b2', decision: 'budget', label: 'confirmed', value: 'flexible', approximate: true },
      ]),
    ).toHaveLength(2);
    const shortComma = buildReview({
      request: 'Need website with a, b.',
      proposals: [{ decision: 'features', label: 'confirmed', value: 'a, b', quote: 'a, b' }],
      mode: 'ai',
    });
    expect(shortComma.items.some((i) => i.quote === 'a, b')).toBe(true);
    expect(
      decideLabel(
        'around twenty',
        { decision: 'budget', label: 'confirmed', value: 'twenty', quote: 'twenty' },
        { start: 7, end: 13 },
      ).valueOverride,
    ).toBe('≈ twenty (approximate)');
  });
});
