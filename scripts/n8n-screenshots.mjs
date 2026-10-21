// n8n canvas screenshots for the backend README: `node scripts/n8n-screenshots.mjs [outDir]`.
// Logs into the n8n editor of the running backend stack and captures each shipped workflow.
import path from 'node:path';

import { chromium } from '@playwright/test';

const N8N = process.env.N8N_URL ?? 'http://localhost:5678';
const OUT = path.resolve(process.argv[2] ?? '../backend/docs/screenshots');
const WORKFLOWS = [
  ['ipIntakeUpload01', 'n8n-01-intake-upload'],
  ['ipIntakeEmail002', 'n8n-02-intake-email'],
  ['ipProcessDoc0010', 'n8n-10-process-document'],
  ['ipExport00000003', 'n8n-03-export'],
  ['ipNotify00000004', 'n8n-04-notifications'],
  ['ipErrorHandler99', 'n8n-99-error-handler'],
];

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1600, height: 820 } })).newPage();
// n8n answers /healthz before its UI is ready; retry until the sign-in form shows.
for (let i = 0; ; i++) {
  await page.goto(`${N8N}/signin`).catch(() => undefined);
  if (
    await page
      .getByLabel('Email')
      .isVisible({ timeout: 5000 })
      .catch(() => false)
  )
    break;
  if (i > 20) throw new Error('n8n sign-in page did not load');
  await page.waitForTimeout(3000);
}
await page.getByLabel('Email').fill(process.env.N8N_OWNER_EMAIL ?? 'admin@invoicepilot.dev');
await page.getByLabel('Password').fill(process.env.N8N_OWNER_PASSWORD ?? 'Demo1234!');
await page.getByRole('button', { name: /sign in/i }).click();
await page.waitForURL((u) => !u.pathname.includes('signin'), { timeout: 30_000 });

for (const [id, name] of WORKFLOWS) {
  await page.goto(`${N8N}/workflow/${id}`);
  await page.locator('.vue-flow, [data-test-id="canvas"]').first().waitFor({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await page.keyboard.press('Escape');
  await page.mouse.click(800, 700);
  await page.keyboard.press('1'); // zoom to fit
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}
await page.goto(`${N8N}/home/executions`).catch(() => undefined);
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(OUT, 'n8n-executions.png') });
await browser.close();
console.log(`n8n screenshots written to ${OUT}`);
