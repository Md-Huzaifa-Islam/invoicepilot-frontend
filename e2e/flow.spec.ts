import { expect, test } from '@playwright/test';

import { login, pendingInvoice } from './helpers';

/**
 * Spec §10: upload → review → fix a field → approve → the row appears in the CSV export.
 * Uses the Helios invoice whose printed total is 100.00 off (subtotal + tax ≠ total).
 */
test('upload → review → fix the total → approve → exported to CSV', async ({ page }) => {
  test.setTimeout(120_000);
  await login(page);

  await page.goto('/upload');
  const file = await pendingInvoice('hf-HFM-26-0432');
  await page.getByTestId('file-input').setInputFiles(file);
  await page.getByRole('button', { name: /Upload 1 file/ }).click();
  const result = page.getByTestId('upload-results').locator('li').first();
  await expect(result).toContainText('extracting');
  await result.getByRole('link').click();

  // n8n → extractor → app: the math error holds it for review.
  await expect(page.getByText('Needs review').first()).toBeVisible({ timeout: 30_000 });
  const checks = page.getByTestId('checks');
  await expect(checks).toContainText('but the total says');
  await expect(page.getByLabel('Total', { exact: true })).toHaveAttribute('aria-invalid', 'true');

  // Clicking a field highlights its box on the document.
  await page.getByLabel('Total', { exact: true }).click();
  await expect(page.locator('[data-box="field:total"]')).toBeVisible();

  // Fix the total; the rules re-run live.
  const subtotal = Number(await page.getByLabel('Subtotal', { exact: true }).inputValue());
  const tax = Number(await page.getByLabel('Tax', { exact: true }).inputValue());
  const fixed = (subtotal + tax).toFixed(2);
  await page.getByLabel('Total', { exact: true }).fill(fixed);
  await expect(page.getByText(/All \d+ checks pass with your edits/)).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByTestId('live-totals')).toContainText('matches');

  // A approves (saving the correction first).
  await page.getByLabel('Total', { exact: true }).blur();
  await page.keyboard.press('a');
  await expect(page.getByText('Exported →')).toBeVisible({ timeout: 30_000 });
  const invoiceNumber = 'HFM/26/0432';

  // The correction is in the history, and the export log + CSV have the row.
  await page.getByRole('tab', { name: 'Timeline' }).click();
  await expect(page.getByTestId('timeline')).toContainText(`corrected Total`);
  await page.goto('/exports');
  await expect(page.getByTestId('export-log').locator('tr').first()).toContainText(invoiceNumber);
  const csv = await (await page.request.get('/api/backend/exports/csv')).text();
  const row = csv
    .split('\n')
    .reverse()
    .find((l) => l.includes(invoiceNumber));
  expect(row).toContain(`,${fixed},`);
});
