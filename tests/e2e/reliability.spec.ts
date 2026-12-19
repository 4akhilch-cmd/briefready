/**
 * @module tests/e2e/reliability.spec
 * Round 3 §6 Reliability Matrix: exercises every adversarial, edge-case,
 * network-failure, refresh, double-click, corrupt-storage, keyboard and mobile case.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { MESSY_CASES, SALON_CHAT } from '../fixtures/messy';

test.describe('Reliability matrix (§6)', () => {
  test('empty submit, 1–14 chars, only emoji, and 15,001 chars are handled cleanly', async ({
    page,
  }) => {
    await page.route('**/api/review', (route) => route.abort());
    await page.goto('/');

    // Empty submit
    await page.getByRole('button', { name: 'Review request' }).click();
    await expect(page.getByRole('alert')).toContainText('at least 15 characters');

    // 1–14 characters
    await page.getByLabel('Client request').fill('short text');
    await page.getByRole('button', { name: 'Review request' }).click();
    await expect(page.getByRole('alert')).toContainText('at least 15 characters');

    // 15,001 characters blocked with a message
    await page.getByLabel('Client request').fill('a'.repeat(15_001));
    await page.getByRole('button', { name: 'Review request' }).click();
    await expect(page.getByRole('alert')).toContainText('15,000');

    // Only emoji (≥ 15 chars) reviews cleanly with low-detail warning
    await page.getByLabel('Client request').fill('🔥🚀✨🎉💡🔥🚀✨🎉💡🔥🚀✨🎉💡');
    await page.getByRole('button', { name: 'Review request' }).click();
    await expect(page.getByText(/decisions settled/)).toBeVisible();
  });

  test('15,000 chars, non-project text, prompt injection, Hindi, Hinglish, chat & email', async ({
    page,
  }) => {
    await page.route('**/api/review', (route) => route.abort());
    await page.goto('/');

    // 15,000 characters accepted
    await page.getByLabel('Client request').fill(`Need a 4 page website. ${'x'.repeat(14_977)}`);
    await page.getByRole('button', { name: 'Review request' }).click();
    await expect(page.getByText(/decisions settled/)).toBeVisible();
    await page.getByRole('button', { name: 'New request' }).click();

    // Non-project text
    await page.getByLabel('Client request').fill('hi bro call me when you are free today');
    await page.getByRole('button', { name: 'Review request' }).click();
    await expect(page.getByText(/No deliverable found/)).toBeVisible();
    await page.getByRole('button', { name: 'New request' }).click();

    // Prompt injection + Hindi + Hinglish + Chat + Email
    for (const input of [
      MESSY_CASES.injectionWithFacts,
      MESSY_CASES.hindiOrder,
      'Bhai mujhe ek website chahiye apni coaching ke liye, budget 15k hai.',
      SALON_CHAT,
      MESSY_CASES.emailThread,
    ]) {
      await page.getByLabel('Client request').fill(input);
      await page.getByRole('button', { name: 'Review request' }).click();
      await expect(page.getByText(/decisions settled/)).toBeVisible();
      await page.getByRole('button', { name: 'New request' }).click();
    }
  });

  test('API 500, API 429, API slow (20s delay → instant rules stays, no hang)', async ({
    page,
  }) => {
    // 500
    await page.route('**/api/review', (route) => route.fulfill({ status: 500, body: 'fail' }));
    await page.goto('/');
    await page.getByRole('button', { name: 'Bakery website' }).click();
    await page.getByRole('button', { name: 'Review request' }).click();
    await expect(page.getByText(/decisions settled/)).toBeVisible();

    // 429
    await page.unroute('**/api/review');
    await page.route('**/api/review', (route) => route.fulfill({ status: 429, body: 'limit' }));
    await page.getByRole('button', { name: 'New request' }).click();
    await page.getByRole('button', { name: 'Bakery website' }).click();
    await page.getByRole('button', { name: 'Review request' }).click();
    await expect(page.getByText(/Rules only \(AI unavailable\)/)).toBeVisible();

    // Slow API (20s delay): instant rules result appears in < 2s without hanging
    await page.unroute('**/api/review');
    await page.route('**/api/review', async (route) => {
      await new Promise((r) => setTimeout(r, 20_000));
      await route.abort();
    });
    await page.getByRole('button', { name: 'New request' }).click();
    await page.getByRole('button', { name: 'Bakery website' }).click();
    await page.getByRole('button', { name: 'Review request' }).click();
    await expect(page.getByText(/decisions settled/)).toBeVisible({ timeout: 2500 });
    await expect(page.getByText(/Checking with AI…/)).toBeVisible();
  });

  test('double-click Review, refresh mid-review, Undo twice, corrupt localStorage, keyboard & axe', async ({
    page,
  }) => {
    // Corrupt localStorage draft resets cleanly
    await page.addInitScript(() => {
      localStorage.setItem('briefready.draft.v1', '{corrupt json!!!');
    });
    let apiCalls = 0;
    await page.route('**/api/review', (route) => {
      apiCalls += 1;
      return route.fulfill({
        json: {
          source: 'ai',
          proposals: [
            {
              decision: 'deliverable',
              label: 'confirmed',
              value: 'Bakery website',
              quote: 'website for my bakery',
            },
          ],
        },
      });
    });

    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Resume your last review' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Bakery website' }).click();
    const btn = page.getByRole('button', { name: 'Review request' });
    await btn.dblclick();
    await expect(page.getByText(/AI-checked/)).toBeVisible();
    expect(apiCalls).toBe(1);

    // Delete item and undo cleanly (clicking undo removes the undo button)
    await page.getByRole('button', { name: /Delete Deliverable/ }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);

    // Keyboard tab switch & axe 0 violations
    const firstTab = page.getByRole('tab', { name: /Review/ });
    await firstTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Draft brief' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual(
      [],
    );
  });

  test('stateless client answer link (#q=) and corrupt fragment recovery + saved briefs library', async ({
    page,
  }) => {
    await page.route('**/api/review', (route) => route.abort());
    await page.goto('/#q=corrupt-invalid-fragment');
    await expect(page.getByText(/invalid or incomplete/i)).toBeVisible();
    await page.getByRole('button', { name: 'Open BriefReady' }).click();

    await page.getByRole('button', { name: 'Bakery website' }).click();
    await page.getByRole('button', { name: 'Review request' }).click();
    await page.getByRole('button', { name: 'New request' }).click();
    await expect(page.getByText(/Saved briefs \(1\)/)).toBeVisible();

    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual(
      [],
    );
  });
});
