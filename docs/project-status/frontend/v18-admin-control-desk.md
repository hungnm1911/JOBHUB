# Frontend V18 Admin Bàn điều hành

## Current project state

Admin–Company support was removed by user approval on 2026-11-29, verified and
committed/pushed separately as `976a673` on `minhnd`. No support page, link,
Manager menu, transport/form schema, notification action or subscription remains.
Application chat is unchanged.

The approved Admin visual redesign is implemented and verified, with user-authorized
commit/push delivery on `minhnd`: JOBHUB navy/blue shell, overview, registrations/review, accounts,
Companies/Recruiters, categories, announcements, inbox and statistics. Statistics
uses shadcn/ui Charts + Recharts 3.8.0 with four KPI totals and six current-state
breakdowns from the existing API. The redesign and its documentation are included in that delivery. No new Backend
behavior was added in this delta.

## Deferred / not started

User visual acceptance, native zoom/assistive-technology testing, production
deployment and load tests are not claimed. Existing production build still warns
about the main chunk exceeding 500 kB (about 2.06 MB minified); chart code is a
separate lazy-loaded chunk (about 348 kB). No time-series/trend API or date filter
is provided. The support-retirement migration was tested on temporary databases;
execution on the real deployment database is an operational rollout step.

## Verification status

- Docker dev-server follow-up (2026-11-29): reproduced HTTP 500 on the chart module
  because the existing frontend named dependency volume lacked Recharts, despite
  host installation. Synchronized the approved lockfile in the container and
  restarted only frontend. The same URL then returned 200 and fresh Chrome
  successfully imported the chart module/dependency graph on localhost:5173.
  Docker common gate passed with `NODE_OPTIONS=--no-experimental-global-navigator`:
  all tests, lint and build. Existing bundle-size warning remains. No chart/API
  behavior changed; frontend README documents volume synchronization and reload
  after a cached React.lazy import failure.

- 2026-11-29 redesign common gate passed:
  `NODE_OPTIONS=--no-experimental-global-navigator yarn verify:agent`.
  All included tests, ESLint and production build passed. This includes the two
  retirement tests and four new chart tests: actual rendering and accessible
  count tables, unresolved/unknown/zero states, and loading/error states without
  fabricated KPI values. Node 24 flag is for the existing test harness.
- Chrome against a temporary real Express/Socket.IO/MongoDB/Vite stack confirmed
  overview/statistics reads and all Admin routes/details. A separately intercepted,
  populated statistics response exercised all six chart types, labels and tooltips;
  its illustrative numbers are not production data or a production fallback.
- Seven main routes were checked at 390, 768 and 1024 px with no full-page
  horizontal overflow. Desktop and mobile screenshots were inspected. Browser
  checks reported no page JavaScript errors; they do not prove complete accessibility.
- Real temporary-database form checks passed: field/position creation;
  broadcast preview/cancel/publish and eventual complete inbox distribution;
  Company-lock cancel; approve/reject confirmation cancel; server pagination
  forward/back. Approval/rejection mutations and external email delivery were not
  exercised by this visual delta's browser checks.
- Removal baseline: frontend gate and Chrome checks verified absent Admin/Manager
  support navigation/CTA and 404 retired HTTP routes while inbox/statistics and
  Application chat vocabulary remain. Backend removal common gate separately
  passed 227 files / 2,288 tests, including scoped/idempotent migration coverage.
