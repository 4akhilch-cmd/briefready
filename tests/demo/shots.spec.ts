import { expect, test, type Page } from '@playwright/test';

/**
 * Screenshots for the Round 2 PDF (docs/shots/*.png).
 * Uses the real API by default; SHOTS_MOCK=1 replays a fixed AI response so
 * layout can be checked without a key (regenerate with a key before submitting).
 */
const MOCK = [
  {
    decision: 'deliverable',
    label: 'confirmed',
    value: 'Bakery website',
    quote: 'website for my bakery',
  },
  { decision: 'features', label: 'confirmed', value: 'Menu display', quote: 'show our menu' },
  {
    decision: 'features',
    label: 'unclear',
    value: 'Cake ordering',
    quote: 'let people order cakes',
  },
  { decision: 'budget', label: 'confirmed', value: 'Around ₹20k', quote: 'budget is around ₹20k' },
  { decision: 'style', label: 'confirmed', value: 'Modern', quote: 'modern' },
  { decision: 'pages', label: 'confirmed', value: '5 pages', quote: '5-page layout' },
];

test.use({ video: 'off', viewport: { width: 1280, height: 900 }, launchOptions: { slowMo: 0 } });

async function useMockIfRequested(page: Page): Promise<void> {
  if (process.env['SHOTS_MOCK'] !== '1') return;
  await page.route('**/api/review', (r) => r.fulfill({ json: { source: 'ai', proposals: MOCK } }));
}

test('round 2 screenshots', async ({ page }) => {
  await useMockIfRequested(page);
  await page.goto('/');
  await page.screenshot({ path: 'docs/shots/1-start.png' });
  await page.getByRole('button', { name: 'Bakery website' }).click();
  await page.getByRole('button', { name: 'Review request' }).click();
  await expect(page.getByText(/decisions settled/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Show in request' }).nth(1).click();
  await page.screenshot({ path: 'docs/shots/2-review.png', fullPage: true });
  await page.getByRole('tab', { name: 'Draft brief' }).click();
  await page.locator('.tabs').screenshot({ path: 'docs/shots/3-brief.png' });
  await page.getByRole('tab', { name: /Questions/ }).click();
  await page.locator('.tabs').screenshot({ path: 'docs/shots/4-questions.png' });
});

test('round 2 mobile screenshot', async ({ page }) => {
  await useMockIfRequested(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Bakery website' }).click();
  await page.getByRole('button', { name: 'Review request' }).click();
  await expect(page.getByText(/decisions settled/)).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: 'docs/shots/5-mobile.png', fullPage: true });
});
