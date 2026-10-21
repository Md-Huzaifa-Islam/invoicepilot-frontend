# InvoicePilot Frontend — Checklist

Spec: `requirements/PROJECT_REQUIREMENTS.md` (§4.4, §4.7, §4.8, §8). Companion repo: `invoicepilot-backend`.
Legend: `[ ]` pending · `[~]` in progress · `[x]` done & verified.

- [x] Scaffold: Next.js 15, Tailwind, Auth.js credentials, same-origin API proxy, Docker, CI
- [x] /login with demo accounts (clerk, admin)
- [x] /inbox: tabs per status, search, flags, confidence, live polling
- [x] /invoices/[id]: split screen, zoom, bbox highlighting both ways, amber/red states, reasons at top
- [x] Edit fields + line items, live totals, live re-validation, corrections saved
- [x] Approve (override reason, add new vendor), Reject (reason), Mark as duplicate; A/R/J/K
- [x] Pipeline timeline (received → extracted → validated → reviewed → exported) + history
- [x] /upload drag-drop multiple; duplicate answer links to the original
- [x] /email-simulator + intake log; /dev/inbox
- [x] /vendors (admin CRUD), /settings (thresholds, auto-approve, approval limit, export target, outage switch)
- [x] /dashboard: processed by status, auto-approval rate, processing time, field accuracy from corrections, top vendors, upcoming due, anomalies
- [x] /workflows: n8n workflows, editor links, last 20 executions; /exports log
- [x] Unit tests (review logic, formatting), Playwright flow (upload → fix → approve → CSV)
- [x] README with screenshots
- [x] Clean-room run from fresh clones
