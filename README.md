# InvoicePilot — web app

The review and operations UI for **InvoicePilot**, an AI invoice-processing pipeline orchestrated by n8n. Invoices arrive by upload or e-mail; the backend extracts every field with OCR + AI, validates the numbers, flags duplicates and fraud signals, and sends uncertain invoices here for a person to check before export.

Backend (API, extractor, n8n workflows, seed): [`invoicepilot-backend`](https://github.com/Md-Huzaifa-Islam/invoicepilot-backend).

![Review screen: a changed bank account is flagged and its box highlighted on the invoice](docs/screenshots/review-bank-change.png)

## What you can do

| Page | What it shows |
|---|---|
| **Inbox** `/inbox` | Queue with tabs per status (needs review, approved, exported, rejected, failed), search, red/amber check flags, extraction confidence; updates live while n8n works. |
| **Review** `/invoices/[id]` | Split screen: the invoice (zoom, straightened scans) on the left, the extracted form on the right. Low-confidence fields amber, failing checks red, reasons at the top. Clicking a field highlights its box on the document (and the other way round). Edit fields and line items: totals recompute instantly and the server re-runs the rules as you type. Approve / Reject / Mark as duplicate, keyboard **A / R / J / K**. Pipeline steps and a timeline with every correction and export attempt. |
| **Upload** `/upload` | Drag-drop several PDFs or images; each goes to n8n's intake webhook. An identical file is rejected with a link to the original. |
| **Email simulator** `/email-simulator` | "E-mails" the demo invoices (plus any other file) into the mock mailbox that n8n watches; the intake log shows what happened to each attachment. |
| **Dashboard** `/dashboard` | Invoices by status, auto-approval rate, processing time, field accuracy from corrections, anomalies caught, top vendors by spend, upcoming due. |
| **Vendors** `/vendors` | The vendor master the checks use (aliases for fuzzy matching, tax ID, bank account fingerprint, PO policy, average invoice). Admins edit. |
| **Exports** `/exports` | Every export attempt by workflow 03, retries included; download `invoices.csv`. |
| **Workflows** `/workflows` | The n8n workflows with descriptions and editor links, plus the last 20 executions from the n8n API. |
| **Settings** `/settings` | Confidence threshold, auto-approve, finance-admin approval limit, export target, and a switch that simulates an export outage (to show retries + alerting). |
| **Dev inbox** `/dev/inbox` | Notifications (anomalies, failed exports, due soon, daily digest) as the mock channel delivers them. |

Demo users (password `Demo1234!`): `clerk@invoicepilot.dev` (AP clerk) and `admin@invoicepilot.dev` (finance admin; approves invoices above the limit, edits vendors and settings).

## Run it

Start the backend first (it creates the `invoicepilot-net` network and the seeded data):

```bash
cd ../backend && make up && make seed
cd ../frontend && docker compose up -d --build --wait
open http://localhost:3060
```

For development: `cp .env.example .env && pnpm install && pnpm dev` (the API must be reachable at `API_INTERNAL_URL`).

Live demo: open **Email simulator**, tick the 10 demo invoices, send. Within seconds n8n has extracted them: a few go straight to export, the rest wait in the inbox with the reason (changed bank details, possible duplicate, missing PO, math error, unusual total, a low-confidence scan).

## How it is built

- Next.js 15 (App Router), React 19, Tailwind 4, Radix-based components, TanStack Query, Recharts.
- Auth.js (credentials). The API token stays inside the encrypted session cookie; the browser calls `/api/backend/*`, a same-origin proxy that adds it. No CORS, no token in JavaScript.
- Bounding boxes come from the extractor normalised to the page (0–1), and the page images are rendered with the same deskew angle the OCR used, so boxes line up at every zoom.
- Pure review logic (draft diffing, live totals, field states, box geometry, queue navigation) lives in `src/lib/review.ts` and is unit-tested.

## Tests

```bash
pnpm lint && pnpm typecheck && pnpm test     # 11 unit tests
pnpm test:e2e                                # Playwright against the running, freshly seeded stack
node scripts/screenshots.mjs                 # README screenshots (THEME=dark for dark mode)
```

The Playwright suite covers spec §10's flow end to end (upload → review → fix a field → approve → the row appears in the CSV export), e-mail intake with the bank-change fraud flag, and every page. It changes demo data, so run `make seed` in the backend before it. CI runs lint, typecheck, unit tests, the build and the Docker image; the e2e job checks out the backend repo and boots the full stack (needs the backend repo to be public, or a `BACKEND_REPO_TOKEN` secret and `E2E_WITH_TOKEN=true`).

## Screenshots

| | |
|---|---|
| ![Inbox](docs/screenshots/inbox.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| ![Scanned invoice with low-confidence fields](docs/screenshots/review-scanned.png) | ![Math error](docs/screenshots/review-math-error.png) |
| ![Workflows](docs/screenshots/workflows.png) | ![Email simulator](docs/screenshots/email-simulator.png) |
| ![Exports](docs/screenshots/exports.png) | ![Dev inbox](docs/screenshots/dev-inbox.png) |

Dark mode versions: `docs/screenshots/*-dark.png`.
