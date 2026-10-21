# Progress

## Phases 6 and 9 — Review UI, all pages, Playwright (2026-10-21)

- Done: login; inbox with status tabs, search, flags and confidence; split-screen review (page viewer with zoom and bounding boxes, field form with confidence/rule colouring, editable line items with live arithmetic, live server re-validation, approve/reject/duplicate dialogs, A/R/J/K shortcuts, pipeline steps and timeline); upload (drag-drop, multiple); email simulator with intake log; vendors (admin edit); dashboard; workflows (n8n workflows + last 20 executions); exports log + CSV download; settings (threshold, auto-approve, approval limit, export target, simulated outage); dev inbox.
- Verified: lint, typecheck, 11 unit tests, build; Playwright 3/3 against the seeded Docker stack (upload → review → fix total → approve → exported row in the CSV; e-mail with an ignored attachment → bank-change flag → box highlight → reject; every page renders).
- Found & fixed from screenshots: the review screen scrolled the whole window (grid row now constrained); the dashboard counted invoices auto-routed to the finance admin as straight-through (backend fix + test).
- Next: README with screenshots, clean-room verification.

## Final verification (2026-10-21)

- Clean-room run from fresh GitHub clones of both repos (no `.env`, fresh volumes): `make up` healthy in 2 min 17 s (workflows imported and published, owner + API key created), `make seed` 19 s (27 exported, 2 rejected, 10 pending), `/api/ready` all up; n8n e2e 7/7; API 66, extractor 42 (OCR in Docker), seed 7 tests; frontend 11 unit tests and Playwright 3/3 against the clone's stack. CI green on both repos (frontend e2e job skipped while the repos are private).
