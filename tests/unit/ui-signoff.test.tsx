/**
 * @vitest-environment jsdom
 * @module tests/unit/ui-signoff.test
 * UI test for Improvement 3: sign-off gate blocked → Copy blocker questions,
 * clickable source highlight, and unlocked → Print / Save as PDF.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignOffPanel } from '../../src/components/SignOffPanel';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import type { ReviewResult } from '../../src/core/types';
import { SALON_CHAT } from '../fixtures/messy';

afterEach(cleanup);

describe('Improvement 3 UI: SignOffPanel gate and print', () => {
  it('shows blocked gate, copies blocker questions, and highlights source quote', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    const onShow = vi.fn();
    const res = buildReview({
      request: SALON_CHAT,
      proposals: rulesProposals(SALON_CHAT),
      mode: 'rules',
    });
    render(<SignOffPanel result={res} onShow={onShow} />);
    expect(screen.getByText(/Not ready for sign-off/)).toBeTruthy();
    expect(screen.getByText(/untraced: 0/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Copy the blocker questions' }));
    expect(writeText).toHaveBeenCalledOnce();
    expect(screen.getByText(/Copied blocker questions!/)).toBeTruthy();

    const quoteButtons = screen.getAllByRole('button', { name: /“/ });
    const [firstQuote] = quoteButtons;
    if (firstQuote) await userEvent.click(firstQuote);
    expect(onShow).toHaveBeenCalled();
  });

  it('unlocks Print / Save as PDF when 0 blockers remain', async () => {
    const printSpy = vi.spyOn(globalThis, 'print').mockImplementation(() => undefined);
    const settled: ReviewResult = {
      request: 'Logo for cafe',
      projectType: 'general',
      mode: 'rules',
      version: 2,
      caught: [],
      items: [
        { id: '1', decision: 'deliverable', label: 'confirmed', value: 'Logo', quote: 'Logo' },
        { id: '2', decision: 'features', label: 'confirmed', value: 'Vector', userNote: 'call' },
        { id: '3', decision: 'content', label: 'confirmed', value: 'Brand guide', quote: 'cafe' },
        { id: '4', decision: 'deadline', label: 'confirmed', value: '20 Jan', quote: '20 Jan' },
        { id: '5', decision: 'budget', label: 'confirmed', value: '₹10k', quote: '10k' },
        {
          id: '6',
          decision: 'revisions',
          label: 'confirmed',
          value: '2 rounds',
          quote: '2 rounds',
        },
        { id: '7', decision: 'done', label: 'confirmed', value: 'Approval', quote: 'Approval' },
      ],
    };
    render(<SignOffPanel result={settled} onShow={vi.fn()} />);
    expect(screen.getByText(/Ready for sign-off/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Print / Save as PDF' }));
    expect(printSpy).toHaveBeenCalledOnce();
    printSpy.mockRestore();
  });
});
