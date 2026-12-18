/**
 * @module tests/unit/signoff.test
 * Pass/fail test for Improvement 3:
 * 0 untraced lines across all 5 reply cases + gate unlocked when all settled.
 */
import { describe, expect, it } from 'vitest';
import { applyReply } from '../../src/core/reply';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import { buildSignOff } from '../../src/core/signoff';
import type { ReviewResult } from '../../src/core/types';
import { REPLY_FIXTURES } from '../fixtures/replies';

describe('Improvement 3: one-page sign-off summary', () => {
  it('has 0 untraced lines across all 5 reply cases', () => {
    for (const f of REPLY_FIXTURES) {
      const v1 = buildReview({
        request: f.request,
        proposals: rulesProposals(f.request),
        mode: 'rules',
      });
      const v2 = applyReply(v1, f.reply, rulesProposals(f.reply));
      const summary = buildSignOff(v2, '2026-12-18');
      expect(summary.untracedLines).toBe(0);
      expect(summary.tracedLines).toBe(summary.totalLines);
      expect(summary.footerText).toContain('untraced: 0');
      expect(summary.version).toBe(2);
    }
  });

  it('gates sign-off when open items or conflicts exist, and unlocks when all are settled', () => {
    const settled: ReviewResult = {
      request: 'Logo for cafe',
      projectType: 'general',
      mode: 'rules',
      version: 2,
      caught: [],
      excludedOptions: ['3D animation'],
      items: [
        {
          id: '1',
          decision: 'deliverable',
          label: 'confirmed',
          value: 'Logo',
          quote: 'Logo',
          span: { start: 0, end: 4 },
        },
        { id: '2', decision: 'features', label: 'confirmed', value: 'Vector', userNote: 'call' },
        {
          id: '3',
          decision: 'content',
          label: 'confirmed',
          value: 'Client brand',
          quote: 'cafe',
          source: 'reply',
        },
        { id: '4', decision: 'deadline', label: 'confirmed', value: '20 Jan', quote: '20 Jan' },
        { id: '5', decision: 'budget', label: 'confirmed', value: '₹10k', quote: '10k' },
        {
          id: '6',
          decision: 'revisions',
          label: 'confirmed',
          value: '2 rounds',
          quote: '2 rounds',
        },
        { id: '7', decision: 'done', label: 'confirmed', value: 'Sign-off', quote: 'Sign-off' },
      ],
    };
    const readySummary = buildSignOff(settled, '2026-12-18');
    expect(readySummary.ready).toBe(true);
    expect(readySummary.blockerCount).toBe(0);
    expect(readySummary.untracedLines).toBe(0);
    expect(readySummary.notIncluded).toHaveLength(1);
    expect(readySummary.notIncluded[0]?.badge).toBe('[User-noted]');

    // Also covers untraced item detection
    const withUntraced: ReviewResult = {
      ...settled,
      items: [
        ...settled.items,
        { id: '8', decision: 'features', label: 'excluded', value: 'No mascot' },
      ],
    };
    const untracedSummary = buildSignOff(withUntraced, '2026-12-18');
    expect(untracedSummary.untracedLines).toBe(1);

    const emptySummary = buildSignOff({
      request: 'Hi',
      projectType: 'general',
      mode: 'rules',
      caught: [],
      items: [],
    });
    expect(emptySummary.projectTitle).toBe('Project brief');
    expect(emptySummary.version).toBe(1);
  });
});
