/**
 * @module tests/unit/reply.test
 * Pass/fail tests for Improvement 2: all 5 two-turn reply fixtures, including
 * 2 conflict cases, conflict resolution, and unmatched lines drawer.
 */
import { describe, expect, it } from 'vitest';
import { applyReply, resolveReplyConflict } from '../../src/core/reply';
import { buildReview, settledCount } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import { REPLY_FIXTURES } from '../fixtures/replies';

const reviewRules = (text: string) =>
  buildReview({ request: text, proposals: rulesProposals(text), mode: 'rules' });

const fixtureAt = (idx: number) => {
  const f = REPLY_FIXTURES[idx];
  if (!f) throw new Error(`Missing fixture ${String(idx)}`);
  return f;
};

describe('Improvement 2: client-reply round trip (5 fixtures)', () => {
  it('Case 1: bakery reply settles pages, features, deadline with [Reply] source', () => {
    const f = fixtureAt(0);
    const v1 = reviewRules(f.request);
    const v2 = applyReply(v1, f.reply, rulesProposals(f.reply));
    expect(v2.version).toBe(2);
    expect(settledCount(v2).settled).toBeGreaterThan(settledCount(v1).settled);
    for (const d of ['pages', 'features', 'deadline'] as const) {
      expect(
        v2.items.some((i) => i.decision === d && i.label === 'confirmed' && i.source === 'reply'),
      ).toBe(true);
    }
  });

  it('Case 2: portfolio partial reply settles 2 decisions and leaves others open', () => {
    const f = fixtureAt(1);
    const v1 = reviewRules(f.request);
    const v2 = applyReply(v1, f.reply, rulesProposals(f.reply));
    expect(v2.items.find((i) => i.decision === 'pages')?.label).toBe('confirmed');
    expect(v2.items.find((i) => i.decision === 'budget')?.label).toBe('confirmed');
    expect(v2.items.find((i) => i.decision === 'hosting')?.label).toBe('missing');
    expect(v2.items.find((i) => i.decision === 'done')?.label).toBe('missing');
  });

  it('Case 3: budget conflict is flagged and not overwritten until user chooses', () => {
    const f = fixtureAt(2);
    const v1 = reviewRules(f.request);
    const v2 = applyReply(v1, f.reply, rulesProposals(f.reply));
    const conflict = v2.conflicts?.find((c) => c.kind === 'reply' && c.decision === 'budget');
    expect(conflict).toBeDefined();
    expect(v2.items.find((i) => i.decision === 'budget')?.value).toContain('20k');

    // User chooses "Use reply"
    const resolved = resolveReplyConflict(v2, conflict?.id ?? '', 'reply');
    expect(resolved.items.find((i) => i.decision === 'budget')?.value).toContain('35,000');
    expect(resolved.conflicts?.find((c) => c.id === conflict?.id)?.resolved).toBe(true);

    // User chooses "Keep original"
    const kept = resolveReplyConflict(v2, conflict?.id ?? '', 'original');
    expect(kept.items.find((i) => i.decision === 'budget')?.value).toContain('20k');
  });

  it('Case 4: date conflict is flagged (20 Jan vs 5 Jan)', () => {
    const f = fixtureAt(3);
    const v1 = reviewRules(f.request);
    const v2 = applyReply(v1, f.reply, rulesProposals(f.reply));
    expect(v2.conflicts?.some((c) => c.kind === 'reply' && c.decision === 'deadline')).toBe(true);
  });

  it('Case 5: Hinglish reply confirms 5 pages [Reply] and keeps "payment baad mein" Unclear', () => {
    const f = fixtureAt(4);
    const v1 = reviewRules(f.request);
    const v2 = applyReply(v1, f.reply, rulesProposals(f.reply));
    const pages = v2.items.find((i) => i.decision === 'pages');
    expect(pages?.label).toBe('confirmed');
    expect(pages?.source).toBe('reply');
    const payment = v2.items.find((i) => i.value.toLowerCase().includes('payment'));
    expect(payment?.label).toBe('unclear');
  });

  it('tracks unmatched reply clauses, identical confirmations, unknown conflict ids, and excluded items', () => {
    const v1 = reviewRules('Need a website for my shop. Budget 15k.');
    const reply = 'Thanks bro will call tomorrow. Budget 15k. No login please.';
    const v2 = applyReply(v1, reply, rulesProposals(reply));
    expect(v2.replies?.[0]?.unmatched.some((u) => u.includes('call tomorrow'))).toBe(true);
    expect(v2.items.some((i) => i.label === 'excluded' && i.source === 'reply')).toBe(true);
    expect(v2.conflicts ?? []).toHaveLength(0);
    expect(resolveReplyConflict(v2, 'unknown-id', 'reply')).toBe(v2);

    const v3 = applyReply(v2, 'maybe blog later', rulesProposals('maybe blog later'));
    expect(v3.version).toBe(3);

    const noVersion = { ...v1, version: undefined };
    expect(applyReply(noVersion, '5 pages', rulesProposals('5 pages')).version).toBe(2);
  });
});
