import { expect, test } from '@playwright/test';

import { ADMIN, login } from './helpers';

test('e-mail intake: the bank-change invoice is flagged, highlighted and rejected', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await login(page);
  await page.goto('/email-simulator');
  await page.getByLabel('From').fill('accounts@bluepeak.example');
  await page.locator('label').filter({ hasText: /^bp-/ }).locator('input').check();
  await page.getByLabel('Other attachments (any type)').setInputFiles({
    name: 'terms.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not an invoice'),
  });
  await page.getByRole('button', { name: 'Send e-mail' }).click();

  const message = page
    .getByTestId('email-log')
    .locator('li')
    .filter({ hasText: 'terms.txt' })
    .first();
  await expect(message).toContainText('ignored', { timeout: 30_000 });
  await expect(message.locator('li').filter({ hasText: /^bp-/ })).toContainText(
    /stored|duplicate/,
    { timeout: 30_000 },
  );
  await message.getByRole('link', { name: 'open' }).first().click();

  await expect(page.getByTestId('checks')).toContainText('Bank details changed', {
    timeout: 30_000,
  });
  await page.getByText('Bank account', { exact: true }).click();
  await expect(page.locator('[data-box="field:bankAccount"]')).toBeVisible();

  // R opens the reject dialog.
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('r');
  await page
    .getByLabel('Reason')
    .fill('New bank account not confirmed by the vendor (possible fraud)');
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(page.getByText('Rejected').first()).toBeVisible();
});

test('every page renders for the finance admin', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await login(page, ADMIN);
  for (const [path, text] of [
    ['/inbox', 'Inbox'],
    ['/dashboard', 'Auto-approval rate'],
    ['/vendors', 'Northwind Office Supply Co.'],
    ['/exports', 'Exports'],
    ['/workflows', '01 Intake: upload'],
    ['/settings', 'Confidence threshold'],
    ['/email-simulator', 'E-mail intake log'],
    ['/dev/inbox', 'Dev inbox'],
    ['/upload', 'Upload invoices'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByText(text).first()).toBeVisible();
    if (path === '/workflows') await expect(page.getByTestId('executions').locator('tr').first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});
