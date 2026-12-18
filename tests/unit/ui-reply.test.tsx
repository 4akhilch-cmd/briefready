/**
 * @vitest-environment jsdom
 * @module tests/unit/ui-reply.test
 * UI test for Improvement 2: paste client reply → meter updates, [Reply] badge
 * appears, conflict resolves, and Undo last reply reverts to v1.
 */
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { useReply } from '../../src/hooks/useReply';
import { useReview } from '../../src/hooks/useReview';

afterEach(cleanup);

const rulesFetch = () => Promise.reject(new Error('offline'));

describe('Improvement 2 UI: client reply round trip', () => {
  it('applies a client reply, moves the settled meter, resolves a conflict, and undoes', async () => {
    render(<App fetchFn={rulesFetch} storage={null} />);
    await userEvent.click(screen.getByRole('button', { name: 'Bakery website' }));
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    expect(screen.getByText(/decisions settled/).textContent).toContain('3 of 10');

    // Empty reply shows error
    await userEvent.click(screen.getByRole('button', { name: 'Apply reply' }));
    expect(screen.getByRole('alert')).toBeTruthy();

    // Valid reply with pages, deadline, and budget conflict
    const replyInput = screen.getByLabelText('Client reply message');
    await userEvent.type(
      replyInput,
      '5 pages is fine, launch on 20 January, budget can go to 35,000. Thanks bro!',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Apply reply' }));

    expect(await screen.findByText(/What changed \(v2\)/)).toBeTruthy();
    expect(screen.getByText(/decisions settled/).textContent).toContain('5 of 10');
    expect(screen.getByText(/Not matched/)).toBeTruthy();
    expect(screen.getByText(/Doesn’t add up/)).toBeTruthy();

    // Resolve conflict
    await userEvent.click(screen.getByRole('button', { name: 'Use reply' }));
    expect(screen.queryByRole('button', { name: 'Use reply' })).toBeNull();

    // Undo last reply restores v1
    await userEvent.click(screen.getByRole('button', { name: 'Undo last reply' }));
    expect(screen.getByText(/decisions settled/).textContent).toContain('3 of 10');

    // Reply with no matching decisions shows "No decisions changed"
    await userEvent.type(replyInput, 'Sounds good, thanks!');
    await userEvent.click(screen.getByRole('button', { name: 'Apply reply' }));
    expect(await screen.findByText(/No decisions changed from this reply/)).toBeTruthy();
  });

  it('uses AI proposals for reply when API succeeds', async () => {
    const okFetch = () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            source: 'ai',
            proposals: [
              { decision: 'pages', label: 'confirmed', value: '5 pages', quote: '5 pages' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    render(<App fetchFn={okFetch} storage={null} />);
    await userEvent.click(screen.getByRole('button', { name: 'Bakery website' }));
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    await userEvent.type(screen.getByLabelText('Client reply message'), '5 pages confirmed');
    await userEvent.click(screen.getByRole('button', { name: 'Apply reply' }));
    expect(await screen.findByText(/What changed \(v2\)/)).toBeTruthy();
  });

  it('useReply and useReview no-op safely when idle', async () => {
    const show = vi.fn();
    const { result } = renderHook(() => useReply(null, show));
    await result.current.applyClientReply('5 pages');
    result.current.resolveConflict('c1', 'reply');
    result.current.undoReply();
    expect(show).not.toHaveBeenCalled();

    const review = renderHook(() => useReview({ storage: null }));
    review.result.current.toggleOption('x', 'opt');
    review.result.current.excludeOption('opt');
    review.result.current.resume();
    expect(review.result.current.edit('x', { value: 'y' })).toBe(false);
    review.result.current.remove('x');
    review.result.current.undo();
    expect(review.result.current.state.status).toBe('idle');
  });
});
