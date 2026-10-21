# Decisions

One line per decision, with the reason. Spec: `requirements/PROJECT_REQUIREMENTS.md`.

- Frontend and backend are separate repositories that share no code (owner's layout). This repo holds every page from spec §8; `invoicepilot-backend` holds the API, extractor, n8n workflows and seed. API types are duplicated in `src/lib/types.ts`.
- Next.js 15 (App Router) + Tailwind 4 + shadcn-style components (Radix primitives) + TanStack Query, the same stack as the other portfolio frontends.
- Auth: Auth.js credentials. `authorize()` calls the API's login; the API token lives only inside the encrypted Auth.js cookie. The browser talks to `/api/backend/*`, a same-origin proxy that adds the token as a Bearer header (no CORS, no token in JS). Page images go through the same proxy, so a plain `<img>` works.
- Live updates by polling (TanStack Query `refetchInterval`): inbox every 4 s, an invoice every 2 s while the pipeline still works on it (received/extracted/approved), workflows and exports every 5 s. Simple, and enough to watch n8n process a dropped invoice.
- Review screen: the document viewer shows the page PNGs rendered by the extractor with the same deskew angle the OCR used, so normalised bounding boxes line up at every zoom level (boxes are percentages of the page). Clicking a field highlights and scrolls to its box; clicking a box focuses its field.
- Highlight colours: red = a failing error rule names the field (stays red until the rule passes); amber = confidence below the threshold or a warning rule, cleared once the reviewer edits the field; boxes for red fields are always drawn, others on focus or with "All boxes".
- Live re-validation: edits are sent (debounced 350 ms) to `POST /invoices/:id/validate`, which runs the server's rule engine on the unsaved draft; the line-item arithmetic is also recomputed instantly in the browser (`src/lib/review.ts`).
- Approve saves pending edits first (each change becomes a Correction), then approves. If checks still fail, a dialog lists them and asks for a reason; a new vendor can be added to the vendor master from the same dialog.
- Keyboard: A approve, R reject, J/K next/previous in the review queue; ignored while typing in a field.
- The export log has its own page (/exports) in addition to the per-invoice timeline, because spec §4.5 asks for the log to be visible.
- Email simulator lists the 10 demo invoices from `inbox-drop/pending` and accepts any extra file (so "ignores others" can be shown); the intake log shows each attachment's outcome.
- Port 3060; the compose joins the backend's `invoicepilot-net` network and reaches the API as `api:4060`.
- Playwright runs against the real seeded stack (no mocks). The upload test makes its demo PDF unique by appending a PDF comment, so repeated runs aren't rejected as identical files.
