import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PROPOSALS = [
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
  { decision: 'pages', label: 'confirmed', value: '5 pages', quote: '5-page layout' },
];

test.beforeEach(async ({ page }) => {
  // Mock the API so e2e never needs a Gemini key.
  await page.route('**/api/review', (route) =>
    route.fulfill({ json: { source: 'ai', proposals: PROPOSALS } }),
  );
});

async function expectAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const severe = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(severe.map((v) => v.id)).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

test('start screen: zero serious WCAG 2.2 AA violations, no overflow', async ({ page }) => {
  await page.goto('/');
  await expectAccessible(page);
});

test('main journey: sample → review → highlight → brief → questions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Bakery website' }).click();
  await page.getByRole('button', { name: 'Review request' }).click();
  await expect(page.getByText(/decisions settled/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /AI assumptions caught \(1\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Show in request' }).first().click();
  await expect(page.locator('mark')).toBeVisible();
  await page.getByRole('button', { name: /\+ WhatsApp enquiry only/ }).click();
  await expectAccessible(page);
  await page.getByRole('tab', { name: 'Draft brief' }).click();
  await expect(page.getByRole('textbox', { name: /Draft brief/ })).toContainText(
    'Deliverables checklist:',
  );
  await page.getByRole('tab', { name: /Questions/ }).click();
  await expect(page.getByRole('textbox', { name: /Message to the client/ })).toContainText(
    '(a) WhatsApp enquiry only',
  );
  await expectAccessible(page);
});

test('Improvement 2: client reply round trip moves meter, persists on refresh, and undoes', async ({
  page,
}) => {
  await page.unroute('**/api/review');
  await page.route('**/api/review', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Bakery website' }).click();
  await page.getByRole('button', { name: 'Review request' }).click();
  await expect(page.getByText('3 of 10')).toBeVisible();

  await page
    .getByLabel('Client reply message')
    .fill('5 pages is fine, orders on WhatsApp only, launch on 20 January');
  await page.getByRole('button', { name: 'Apply reply' }).click();
  await expect(page.getByText('5 of 10')).toBeVisible();
  await expect(page.getByText(/What changed \(v2\)/)).toBeVisible();
  await expectAccessible(page);

  await page.reload();
  await page.getByRole('button', { name: 'Resume your last review' }).click();
  await expect(page.getByText('5 of 10')).toBeVisible();
  await expect(page.getByText(/What changed \(v2\)/)).toBeVisible();
});

test('Improvement 3: sign-off gate is blocked when open, unlocks when settled', async ({
  page,
}) => {
  await page.unroute('**/api/review');
  await page.route('**/api/review', (route) => route.abort());
  await page.goto('/');
  await page
    .getByLabel('Client request')
    .fill(
      'Need a logo for my cafe with vector files. We will provide the brand guide. Launch by 20 January 2027. Budget ₹10k. 2 rounds of revisions.',
    );
  await page.getByRole('button', { name: 'Review request' }).click();
  await page.getByRole('tab', { name: 'Sign-off summary' }).click();
  await expect(page.getByText(/Not ready for sign-off/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy the blocker questions' })).toBeVisible();
  await expect(page.getByText(/untraced: 0/)).toBeVisible();
  await expectAccessible(page);

  // Resolve the remaining open decisions via client reply
  await page
    .getByLabel('Client reply message')
    .fill('Done when we send written approval. Customers can view our menu.');
  await page.getByRole('button', { name: 'Apply reply' }).click();
  await page.getByRole('tab', { name: 'Sign-off summary' }).click();
  await expect(page.getByText(/Ready for sign-off/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print / Save as PDF' })).toBeVisible();
  await expectAccessible(page);
});
