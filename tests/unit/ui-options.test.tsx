/**
 * @vitest-environment jsdom
 * @module tests/unit/ui-options.test
 * UI test for Improvement 1: ticking option chips updates Questions, and
 * clicking "Not included" adds the option to the Brief's Not included list.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../src/App';

afterEach(cleanup);

const rulesFetch = () => Promise.reject(new Error('offline'));

describe('Improvement 1 UI: option chips in App', () => {
  it('ticks an option chip into Questions and moves another option to Not included', async () => {
    render(<App fetchFn={rulesFetch} storage={null} />);
    await userEvent.click(screen.getByRole('button', { name: 'Bakery website' }));
    await userEvent.click(screen.getByRole('button', { name: 'Review request' }));

    const chip = await screen.findByRole('button', { name: /\+ Minimal and clean/i });
    await userEvent.click(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('true');

    // Toggle off and back on to exercise both branches
    await userEvent.click(chip);
    await userEvent.click(chip);

    const excludeBtn = screen.getByRole('button', {
      name: /Mark "Bold and colourful" as Not included/i,
    });
    await userEvent.click(excludeBtn);
    const secondExclude = screen.getByRole('button', {
      name: /Mark "Classic and elegant/i,
    });
    await userEvent.click(secondExclude);

    await userEvent.click(screen.getByRole('tab', { name: /Questions/ }));
    const questionsBox = screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: /Message to the client/,
    });
    expect(questionsBox.value).toContain('(a) Minimal and clean');

    await userEvent.click(screen.getByRole('tab', { name: /Draft brief/ }));
    const briefBox = screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Draft brief/ });
    expect(briefBox.value).toContain('Not included:');
    expect(briefBox.value).toContain('Bold and colourful');
  });
});
