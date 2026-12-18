/**
 * @vitest-environment jsdom
 * @module tests/unit/ui-extras.test
 * UI tests for Phase 3 extras: BriefPanel Markdown/WhatsApp exports,
 * AssumptionsLog fake-quote demo button, and RequestForm live hints.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssumptionsLog } from '../../src/components/AssumptionsLog';
import { BriefPanel } from '../../src/components/BriefPanel';
import { RequestForm } from '../../src/components/RequestForm';
import { ReviewScreen } from '../../src/components/ReviewScreen';
import { buildBrief } from '../../src/core/brief';
import { buildQuestions } from '../../src/core/questions';
import { buildReview } from '../../src/core/review';
import { rulesProposals } from '../../src/core/rules';

afterEach(cleanup);

describe('Phase 3 UI extras', () => {
  it('BriefPanel copies Markdown, downloads .md, and copies WhatsApp text', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    const create = vi.fn(() => 'blob:md');
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    const req = 'Need a website for my shop, budget ₹15k.';
    const res = buildReview({ request: req, proposals: rulesProposals(req), mode: 'rules' });
    render(<BriefPanel brief={buildBrief(res)} questions={buildQuestions(res.items)} />);

    await userEvent.click(screen.getByRole('button', { name: 'Copy Markdown' }));
    expect(screen.getByText('Copied Markdown!')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Download .md' }));
    expect(create).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Copy for WhatsApp' }));
    expect(screen.getByText('Copied for WhatsApp!')).toBeTruthy();
    expect(writeText).toHaveBeenCalledTimes(2);
    cleanup();
    render(<BriefPanel brief={buildBrief(res)} />);
    expect(screen.getByRole('button', { name: 'Copy Markdown' })).toBeTruthy();
  });

  it('AssumptionsLog demonstrates catching a fake quote client-side', async () => {
    render(
      <AssumptionsLog
        caught={[]}
        audit="Rules only."
        onShow={vi.fn()}
        request="Need a 3 page website."
      />,
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'See the checker catch a fake quote' }),
    );
    expect(screen.getByRole('status').textContent).toContain('quote not found');
  });

  it('RequestForm shows live hints while typing and ReviewScreen shows Checking with AI badge', async () => {
    render(<RequestForm busy={false} onSubmit={vi.fn()} />);
    await userEvent.type(
      screen.getByLabelText('Client request'),
      'Need a modern website, budget ₹20k.',
    );
    expect(screen.getByText(/budget found/)).toBeTruthy();

    const res = buildReview({
      request: 'Need a website, budget ₹20k.',
      proposals: rulesProposals('Need a website, budget ₹20k.'),
      mode: 'rules',
    });
    render(
      <ReviewScreen
        result={res}
        checkingAi={true}
        onEdit={() => true}
        onRemove={vi.fn()}
        lastChange={null}
        onUndo={vi.fn()}
        onReset={vi.fn()}
        onClear={vi.fn()}
      />,
    );
    expect(screen.getByText('Checking with AI…')).toBeTruthy();
  });
});
