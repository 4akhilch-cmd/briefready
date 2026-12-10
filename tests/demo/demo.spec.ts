import { expect, test } from '@playwright/test';

/** Walkthrough for the judges: sample → review → highlight → brief → questions. */
test('demo walkthrough', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Bakery website' }).click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Review request' }).click();
  await expect(page.getByText(/decisions settled/)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Show in request' }).first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/screenshot.png', fullPage: true });
  await page.getByRole('tab', { name: 'Draft brief' }).click();
  await page.waitForTimeout(2000);
  await page.getByRole('tab', { name: /Questions/ }).click();
  await page.waitForTimeout(2000);
});
