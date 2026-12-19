/**
 * @vitest-environment jsdom
 * @module tests/unit/ui-upgrades.test
 * UI tests for Upgrade 1 (ClientAnswerView + QuestionsPanel Copy client answer link)
 * and Upgrade 2 (SavedBriefsList open & delete in App).
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { ClientAnswerView } from '../../src/components/ClientAnswerView';
import { QuestionsPanel } from '../../src/components/QuestionsPanel';
import { encodeClientLink } from '../../src/core/share-link';
import type { DraftStorage } from '../../src/lib/draft-store';

afterEach(() => {
  cleanup();
  globalThis.history.replaceState(null, '', '/');
});

function memStorage(): DraftStorage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

describe('Upgrade 1 & 2 UI', () => {
  it('ClientAnswerView renders valid payload, picks chip, copies answers, and handles invalid link', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    const onExit = vi.fn();

    render(
      <ClientAnswerView
        payload={{
          p: 'Bakery website',
          q: [
            { t: 'How should cake ordering work?', o: ['WhatsApp enquiry only', 'Online cart'] },
            { t: 'Target launch date?' },
          ],
        }}
        onExit={onExit}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'WhatsApp enquiry only' }));
    await userEvent.type(screen.getByLabelText(/2\. Target launch date/), '20 January');
    await userEvent.click(screen.getByRole('button', { name: 'Copy my answers' }));
    expect(writeText).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href')).toContain(
      'https://wa.me/?text=',
    );

    cleanup();
    render(<ClientAnswerView payload={null} onExit={onExit} />);
    expect(screen.getByText(/invalid or incomplete/i)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Open BriefReady' }));
    expect(onExit).toHaveBeenCalledOnce();
  });

  it('QuestionsPanel copies a stateless client answer link', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    render(
      <QuestionsPanel
        projectTitle="Bakery website"
        questions={[{ decision: 'pages', text: 'How many pages?', rank: 1, ticked: true }]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Copy client answer link' }));
    expect(writeText).toHaveBeenCalledOnce();
    expect(screen.getByText(/Client link copied!/)).toBeTruthy();
  });

  it('App routes #q= hash to ClientAnswerView and supports SavedBriefsList open & delete', async () => {
    const url = encodeClientLink('http://localhost/', 'Salon site', [
      { decision: 'pages', text: 'Pages?', rank: 1, ticked: true },
    ]);
    globalThis.history.replaceState(null, '', url.slice(url.indexOf('#')));
    const storage = memStorage();
    render(<App fetchFn={() => Promise.reject(new Error('offline'))} storage={storage} />);
    expect(screen.getByText(/Questions for: Salon site/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Open BriefReady' }));

    // Review a request, return to start, open from Saved briefs, then delete
    await userEvent.click(screen.getByRole('button', { name: 'Bakery website' }));
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));
    await userEvent.click(screen.getByRole('button', { name: 'New request' }));
    expect(screen.getByText(/Saved briefs \(1\)/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: /^website for my bakery/i }));
    expect(screen.getByText(/decisions settled/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'New request' }));
    await userEvent.click(screen.getByRole('button', { name: /Delete saved brief/i }));
    expect(screen.queryByText(/Saved briefs/)).toBeNull();
  });
});
