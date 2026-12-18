/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { ApiError, requestReview, type FetchLike } from '../../src/lib/api-client';
import { SAMPLES } from '../../src/samples';

afterEach(cleanup);

const BAKERY = SAMPLES[0]?.text ?? '';

const AI_BODY = {
  source: 'ai',
  proposals: [
    {
      decision: 'deliverable',
      label: 'confirmed',
      value: 'Bakery website',
      quote: 'website for my bakery',
    },
    {
      decision: 'features',
      label: 'unclear',
      value: 'Cake ordering',
      quote: 'let people order cakes',
    },
    {
      decision: 'budget',
      label: 'confirmed',
      value: 'Around ₹20k',
      quote: 'budget is around ₹20k',
    },
    { decision: 'style', label: 'confirmed', value: 'modern', quote: 'modern' },
    { decision: 'pages', label: 'confirmed', value: '5 pages', quote: '5-page layout' },
  ],
};

const aiFetch = (): FetchLike => vi.fn(() => Promise.resolve(Response.json(AI_BODY)));
let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});

const settled = (): string => document.querySelector('.summary p')?.textContent ?? '';

async function reviewBakery(fetchFn: FetchLike = aiFetch()): Promise<void> {
  render(<App fetchFn={fetchFn} storage={null} />);
  await userEvent.click(screen.getByRole('button', { name: 'Bakery website' }));
  await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
  await screen.findByText(/decisions settled/);
}

describe('requestReview', () => {
  it('posts JSON to /api/review', async () => {
    const fetchFn = aiFetch();
    await expect(requestReview(BAKERY, fetchFn)).resolves.toEqual(AI_BODY);
    expect(fetchFn).toHaveBeenCalledWith(
      '/api/review',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('throws ApiError on non-2xx and uses browser fetch by default', async () => {
    const failing: FetchLike = () => Promise.resolve(new Response('', { status: 429 }));
    await expect(requestReview(BAKERY, failing)).rejects.toBeInstanceOf(ApiError);
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(AI_BODY));
    await requestReview(BAKERY);
    expect(spy).toHaveBeenCalledOnce();
  });
});

describe('<App /> request form', () => {
  it('rejects too-short text without calling the API', async () => {
    const fetchFn = aiFetch();
    render(<App fetchFn={fetchFn} storage={null} />);
    await userEvent.type(screen.getByLabelText('Client request'), 'hi');
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    expect(screen.getByRole('alert').textContent).toContain('at least 15');
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('<App /> review journey', () => {
  it('shows labels, caught assumptions and highlights quotes', async () => {
    await reviewBakery();
    expect(settled()).toContain('2 of 10');
    expect(screen.getByRole('heading', { name: 'AI assumptions caught (2)' })).toBeTruthy();
    expect(screen.getByText(/Dropped/)).toBeTruthy();
    expect(
      screen.getByText(/Gemini proposed 5 items. Code kept 3 as proposed, changed 1 and dropped 1/),
    ).toBeTruthy();
    await userEvent.click(screen.getAllByRole('button', { name: 'Show in request' })[0]!);
    expect(document.querySelector('mark')?.textContent).toBe('modern');
    expect(screen.getByRole('heading', { name: /Missing/ }).textContent).toBe('Missing (5)');
  });

  it('requires a note to confirm an item, then shows [User-noted]', async () => {
    await reviewBakery();
    await userEvent.click(screen.getByRole('button', { name: 'Edit Deadline: quickly' }));
    await userEvent.selectOptions(screen.getByLabelText('Label'), 'confirmed');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert').textContent).toContain('Add a note');
    await userEvent.clear(screen.getByLabelText('Text'));
    await userEvent.type(screen.getByLabelText('Text'), 'Launch by 1 March');
    await userEvent.type(screen.getByLabelText(/how was this confirmed/), 'agreed on call');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('[User-noted] agreed on call')).toBeTruthy();
    expect(settled()).toContain('3 of 10');
  });

  it('cancels an edit and deletes an item', async () => {
    await reviewBakery();
    await userEvent.click(
      screen.getByRole('button', { name: 'Edit Budget: ≈ ₹20k (approximate)' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete Budget: ≈ ₹20k (approximate)' }),
    );
    expect(settled()).toContain('1 of 10');
    expect(screen.getByText(/Deleted Budget: ≈ ₹20k \(approximate\)/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(settled()).toContain('2 of 10');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('downloads the edited brief as a text file', async () => {
    const create = vi.fn(() => 'blob:x');
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await reviewBakery();
    await userEvent.click(screen.getByRole('tab', { name: /Draft brief/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Download .txt' }));
    expect(create).toHaveBeenCalledOnce();
  });

  it('copies the brief and the ticked questions; tabs work by keyboard', async () => {
    await reviewBakery();
    screen.getByRole('tab', { name: /Review/ }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Draft brief' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByText('☐ Bakery website')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Copy brief' }));
    expect(String(writeText.mock.calls[0]?.[0])).toContain('Deliverables checklist:');
    expect(screen.getByRole('status').textContent).toBe('Copied to clipboard.');
    screen.getByRole('tab', { name: 'Draft brief' }).focus();
    await userEvent.keyboard('{ArrowLeft}{Enter}');
    await userEvent.click(screen.getByRole('tab', { name: /Questions/ }));
    const group = screen.getByRole('group', { name: /ranked by rework risk/ });
    await userEvent.click(within(group).getAllByRole('checkbox')[0]!);
    writeText.mockRejectedValueOnce(new Error('denied'));
    await userEvent.click(screen.getByRole('button', { name: 'Copy questions' }));
    expect(screen.getByRole('status').textContent).toContain('Copy failed');
    await userEvent.type(screen.getByLabelText(/Message to the client/), '!');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('falls back to keyword rules when the network fails, and resets', async () => {
    await reviewBakery(() => Promise.reject(new Error('offline')));
    expect(screen.getByText(/keyword rules made this review/)).toBeTruthy();
    expect(screen.getByText(/AI was not used for this review/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'New request' }));
    expect(screen.getByLabelText('Client request')).toBeTruthy();
  });

  it('handles a non-web project with every item deleted', async () => {
    const empty: FetchLike = () =>
      Promise.resolve(Response.json({ source: 'fallback', proposals: [] }));
    render(<App fetchFn={empty} storage={null} />);
    await userEvent.type(
      screen.getByLabelText('Client request'),
      'Need a logo for my cafe. Budget 5k, by next Friday.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    expect(await screen.findByText(/7-decision general checklist/)).toBeTruthy();
    for (const b of screen.queryAllByRole('button', { name: /^Delete / })) await userEvent.click(b);
    await userEvent.click(screen.getByRole('tab', { name: 'Draft brief' }));
    expect(screen.getByText(/No deliverable is confirmed yet/)).toBeTruthy();
    await userEvent.click(screen.getByRole('tab', { name: /Questions/ }));
    expect(screen.getByText(/No open questions/)).toBeTruthy();
  });
});

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  } as Storage;
}

describe('<App /> saved draft and warnings', () => {
  it('saves the review in the browser, resumes it, and clears it', async () => {
    const storage = memoryStorage();
    render(<App fetchFn={aiFetch()} storage={storage} />);
    await userEvent.click(screen.getByRole('button', { name: 'Bakery website' }));
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    await screen.findByText(/decisions settled/);
    await userEvent.click(screen.getByRole('button', { name: 'New request' }));
    await userEvent.click(screen.getByRole('button', { name: 'Resume your last review' }));
    expect(settled()).toContain('2 of 10');
    await userEvent.click(screen.getByRole('button', { name: 'Clear saved draft' }));
    expect(screen.queryByRole('button', { name: 'Resume your last review' })).toBeNull();
    expect(storage.getItem('briefready.draft.v1')).toBeNull();
  });

  it('warns when the request has no deliverable and little detail', async () => {
    const empty: FetchLike = () => Promise.resolve(Response.json({ source: 'ai', proposals: [] }));
    render(<App fetchFn={empty} storage={null} />);
    await userEvent.type(
      screen.getByLabelText('Client request'),
      'Hi, need some help with a project.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    expect(await screen.findByText(/No deliverable found/)).toBeTruthy();
    expect(screen.getByText(/Very little detail/)).toBeTruthy();
  });
});
