# Frontend V18 Admin Bàn điều hành

## Current project state

2026-11-30 Admin restored-session root fix: JobDiscoveryRoute redirects an ACTIVE
Admin at `/` to the canonical `/admin` landing with replace, after authentication
restoration resolves. Discovery resource restrictions remain unchanged.

2026-11-30 row-action refinement: account/Company lists replace “Xem →” with a
labeled blue Eye button and aligned destructive icon slot. Company list now shares
its identity confirmation, eligibility and termination logic with detail through
AdminTerminateCompany; results use toast feedback without expanding table cells.
The user has authorized commit/push of these refinements on `minhnd`.

2026-11-30: Admin termination-only UX is implemented locally and remains
approved for commit/push by user request. Accounts list/detail share a red UserX action,
identity confirmation and explicit data-retention/no-reactivation copy. Direct
termination is limited to Candidate/resolved Recruiter; Manager goes through
Company. Admin lock controls/transport were removed; Company termination uses
`/companies/:companyId/terminate`. Stored legacy LOCKED values remain readable.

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

On 2026-12-04 the owner accepted the current Admin interface and the remaining
review/rollout limits below. This decision does not assert an unperformed visual,
assistive-technology, production, or load test.

## Deferred / not started

Human visual review, native zoom/assistive-technology testing, production
deployment and load tests remain unperformed; the owner accepted these limits
for the current interface. Existing production build still warns
about the main chunk exceeding 500 kB (about 2.06 MB minified); chart code is a
separate lazy-loaded chunk (about 348 kB). No time-series/trend API or date filter
is provided. The support-retirement migration was tested on temporary databases;
execution on the real deployment database is an operational rollout step.

## Verification status

- Admin root regression was reproduced before the fix (restored session stayed
  at `/` instead of `/admin`). Route tests now cover restoration/loading,
  Admin landing, history replace and unchanged Discovery resource restrictions.
  Host FE common gate passed with the navigator compatibility flag. Chrome with
  a temporary real stack confirmed persisted refresh-token navigation `/` →
  `/admin` and direct Admin reload without page errors. Existing bundle warning
  remains. This fix is authorized for commit only, not push.

- Final action-column alignment: header and the two fixed action slots are centered
  together in account/Company tables. Chrome measured zero horizontal center
  offset for every checked row at 1440px and 390px, including rows without a
  termination action; no browser page errors.

- Row-action refinement: host FE common gate passed with the navigator flag,
  including six Admin UI tests. The new Company action test covers invalid source
  states/Manager eligibility, identity, cancel, one-submit behavior and reread.
  Chrome with a fresh temporary DB passed detail navigation, Candidate termination,
  Company row cancel/termination, old route 404 and 390px no page overflow, with no
  page errors. Desktop Company action screenshot was visually inspected. Existing
  main-bundle size warning remains; no Backend implementation change in this delta.

- 2026-11-30: host FE common gate passed with
  `NODE_OPTIONS=--no-experimental-global-navigator yarn verify:agent`, including
  five Admin UI tests (identity confirmation, protected-target hiding, submit lock,
  charts/loading/error). The Docker attempt was unavailable because the frontend
  container was stopped; it was not restarted by this task. Chrome against a
  temporary real BE/FE/MongoDB stack passed cancel, Candidate termination from
  detail, hidden terminated-row action, Company termination, old Company lock
  404 and 390px no full-page overflow; no page errors. No real DB was mutated.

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
