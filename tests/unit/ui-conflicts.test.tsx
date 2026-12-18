/**
 * @vitest-environment jsdom
 * @module tests/unit/ui-conflicts.test
 * Component tests for ConflictsBox, IgnoredLines, and RequestForm length cap.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConflictsBox } from '../../src/components/ConflictsBox';
import { RequestForm } from '../../src/components/RequestForm';
import { ReviewScreen } from '../../src/components/ReviewScreen';
import { API } from '../../src/config';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';
import type { Conflict } from '../../src/core/types';
import { SALON_CHAT } from '../fixtures/messy';

afterEach(cleanup);

describe('ConflictsBox and ReviewScreen Phase 1 UI', () => {
  it('renders in-request conflicts, highlights quotes, and resolves reply conflicts', async () => {
    const onShow = vi.fn();
    const onResolve = vi.fn();
    const conflicts: Conflict[] = [
      {
        id: 'c1',
        kind: 'style-budget',
        decision: 'budget',
        message: 'Style conflicts with budget',
        quotes: ['premium', 'cheap'],
        spans: [
          { start: 0, end: 7 },
          { start: 12, end: 17 },
        ],
        question: 'Which wins?',
      },
      {
        id: 'c2',
        kind: 'reply',
        decision: 'budget',
        message: 'Reply budget differs',
        quotes: ['20k', '35k'],
        question: 'Confirm budget?',
      },
    ];
    render(<ConflictsBox conflicts={conflicts} onShow={onShow} onResolve={onResolve} />);
    expect(screen.getByText(/Doesn’t add up \(2\)/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: '“premium”' }));
    expect(onShow).toHaveBeenCalledWith({ start: 0, end: 7 });
    await userEvent.click(screen.getByRole('button', { name: 'Keep original' }));
    expect(onResolve).toHaveBeenCalledWith('c2', 'original');
    await userEvent.click(screen.getByRole('button', { name: 'Use reply' }));
    expect(onResolve).toHaveBeenCalledWith('c2', 'reply');
  });

  it('renders IgnoredLines for chat exports in ReviewScreen', async () => {
    const result = buildReview({
      request: SALON_CHAT,
      proposals: rulesProposals(SALON_CHAT),
      mode: 'rules',
    });
    const withReplyTag = {
      ...result,
      items: result.items.map((item, idx) =>
        idx === 0 ? { ...item, source: 'reply' as const } : item,
      ),
    };
    render(
      <ReviewScreen
        result={withReplyTag}
        onEdit={() => true}
        onRemove={() => undefined}
        lastChange={null}
        onUndo={() => undefined}
        onReset={() => undefined}
        onClear={() => undefined}
      />,
    );
    expect(screen.getByText(/Not read as the client’s words \(1\)/)).toBeTruthy();
    const [firstShow] = screen.getAllByRole('button', { name: 'Show in request' });
    if (firstShow) await userEvent.click(firstShow);
    await userEvent.click(screen.getByRole('tab', { name: /Questions/ }));
    const [firstCheck] = screen.getAllByRole('checkbox');
    if (firstCheck) await userEvent.click(firstCheck);
  });

  it('blocks requests over 15,000 characters with an error message', async () => {
    const onSubmit = vi.fn();
    render(<RequestForm busy={false} onSubmit={onSubmit} />);
    const area = screen.getByLabelText('Client request');
    fireEvent.change(area, { target: { value: 'a'.repeat(API.maxUserInputChars + 1) } });
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    expect(screen.getByRole('alert').textContent).toContain('15,000');
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
