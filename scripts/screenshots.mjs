// README screenshots from a freshly seeded stack: `node scripts/screenshots.mjs` (THEME=dark for dark).
// The light run first e-mails the 10 pending demo invoices through the Email simulator, so the
// review queue looks like the live demo; run it on a fresh `make seed`.
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3060';
const OUT = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
const theme = process.env.THEME ?? 'light';
const suffix = theme === 'dark' ? '-dark' : '';

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  colorScheme: theme,
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const settle = async (ms = 1200) => {
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(ms);
};
const shot = async (name, full = false) => {
  await settle();
  await page.screenshot({ path: `${OUT}${name}${suffix}.png`, fullPage: full });
};
const openInvoice = async (vendor) => {
  await page.goto(`${BASE}/inbox`);
  await settle();
  await page.locator('tbody tr').filter({ hasText: vendor }).first().click();
  await page.getByRole('tab', { name: 'Review' }).waitFor();
  await settle(2500);
};

await page.goto(`${BASE}/login`);
await shot('login');
await page.getByLabel('Email').fill('clerk@invoicepilot.dev');
await page.getByLabel('Password').fill('Demo1234!');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL(/inbox/);

if (theme === 'light' && process.env.SKIP_SEND !== '1') {
  await page.goto(`${BASE}/email-simulator`);
  await settle();
  await page.getByLabel('From').fill('ap-forwarding@invoicepilot.dev');
  const boxes = page.locator('form input[type=checkbox]');
  for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
  await page
    .getByLabel('Other attachments (any type)')
    .setInputFiles({
      name: 'cover-letter.docx',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('docx'),
    });
  await page.getByRole('button', { name: 'Send e-mail' }).click();
  await page.waitForTimeout(30_000);
}
await page.goto(`${BASE}/email-simulator`);
await shot('email-simulator');

await page.goto(`${BASE}/inbox`);
await shot('inbox');

// Highlight a field, then bring the reasons at the top of the form back into view.
const highlight = async (label) => {
  await page.getByText(label, { exact: true }).click();
  await page.waitForTimeout(800);
  await page
    .locator('[role=tabpanel]')
    .first()
    .evaluate((el) => el.scrollTo(0, 0));
};
await openInvoice('Bluepeak');
await highlight('Bank account');
await shot('review-bank-change');
await openInvoice('Maple Leaf');
await highlight('Vendor tax ID');
await shot('review-scanned');
await openInvoice('Helios');
await highlight('Total');
await shot('review-math-error');
await page.getByRole('tab', { name: 'Timeline' }).click();
await shot('review-timeline');

for (const [path, name, full] of [
  ['/dashboard', 'dashboard', true],
  ['/workflows', 'workflows', false],
  ['/exports', 'exports', false],
  ['/dev/inbox', 'dev-inbox', false],
  ['/vendors', 'vendors', false],
  ['/settings', 'settings', false],
  ['/upload', 'upload', false],
]) {
  await page.goto(`${BASE}${path}`);
  await shot(name, full);
}
await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`screenshots (${theme}) written to docs/screenshots`);
