# Recruiter home — Company Jobs first

## Current project state

**2026-11-29: RECRUITER DISCOVERY REMOVED; FRONTEND GATE VERIFIED.**

Recruiter home remains at `/` under the website `RootLayout`, with company-first
internal Jobs, assigned Applications/workload and Notification previews. Search,
sort, scope and paging apply only to internal Company Jobs. Cards now open
`/recruiter/jobs/:jobId`. The market search, NEWEST market preview, public
Job/Company links and Discovery navigation have been removed. Header/footer
contain only home and recruitment-workspace links.

`JobDiscoveryRoute` admits Guest/Candidate to V8 resource pages; Company Staff
and Admin are denied there. Its root-only Company Staff exception preserves
Recruiter and Company Manager homepages after active membership resolves.
`GuestRoute` still waits/retries account context and owns login navigation;
Recruiter return links to retired Discovery pages fall back to `/`, while
`/recruiter` and `/recruiter/*` deep links remain valid. Workspace and activation
landings are preserved. No new schema, endpoint, dependency or migration.
Product authority: the 2026-11-29 V6 home adjustment and V8 actor boundary.

## Deferred / not started

- Earlier Recruiter review fixes (message-history resync, Notification target
  routing, scheduling timezone and historical Assignee filters) remain outside
  this removal.
- Live authenticated Recruiter/Backend E2E is unverified. Browser checks use
  temporary fixtures against the actual router/layout/components.

## Verification status

- `NODE_OPTIONS=--no-experimental-global-navigator corepack yarn verify:agent`:
  passed all **168 tests**, full ESLint and production build. The existing large
  bundle warning remains; no lint rule or test was disabled.
- Focused home/website tests: **10 passed**. Discovery guard: **19 passed**.
  Deleted obsolete successful Recruiter Discovery tests/fixtures; added denial
  coverage on each resource route, no Discovery calls/links from home, retired
  login deep links and internal Job-detail navigation. Generic footer Discovery
  links are also absent while staff membership loads/fails and on activation.
  Existing login retry,
  workload, scope/paging and partial-failure regressions remain covered.
- Browser fixtures: 1440px home shows Company Jobs and recruitment links, with no
  market search/preview or public links. 375px has no horizontal overflow and the
  Job card targets internal detail. Direct `/jobs`, `/jobs/:jobId` and
  `/companies/:companyId` render access denied for Recruiter without Discovery
  reads or browser console errors. Temporary fixture source was removed.
- Guest/Candidate Discovery, Company Manager homepage/workspace and the remaining
  Frontend suites passed in the common gate. Backend evidence belongs to V8.
