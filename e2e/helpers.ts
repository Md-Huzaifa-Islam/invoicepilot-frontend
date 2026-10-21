import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import { expect, type Page } from '@playwright/test';

export const CLERK = { email: 'clerk@invoicepilot.dev', password: 'Demo1234!' };
export const ADMIN = { email: 'admin@invoicepilot.dev', password: 'Demo1234!' };

/** The backend repo's mock mailbox (sibling checkout locally, `.backend` in CI). */
export const PENDING_DIR =
  process.env.E2E_PENDING_DIR ?? path.resolve(process.cwd(), '../backend/inbox-drop/pending');

export async function login(page: Page, user = CLERK) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/inbox/);
}

/**
 * A demo invoice from inbox-drop/pending, made unique (a PDF comment after %%EOF) so repeated
 * runs aren't rejected as byte-identical duplicates.
 */
export async function pendingInvoice(
  prefix: string,
): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const name = (await readdir(PENDING_DIR)).find((n) => n.startsWith(prefix));
  if (!name)
    throw new Error(`No pending invoice starting with ${prefix} in ${PENDING_DIR} (run make seed)`);
  const data = await readFile(path.join(PENDING_DIR, name));
  const buffer = name.endsWith('.pdf')
    ? Buffer.concat([data, Buffer.from(`\n% e2e ${Date.now()}\n`)])
    : data;
  return { name, mimeType: name.endsWith('.pdf') ? 'application/pdf' : 'image/png', buffer };
}
