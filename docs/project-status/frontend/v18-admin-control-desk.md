# Frontend V18 Admin Bàn điều hành

## Current project state

Admin–Company support was removed by user approval on 2026-11-29: no support pages,
links, Manager menu, resource API, form schema, notification action or subscription
remains. Admin/Manager notification inbox, announcements, statistics and all
account/Company/category/review workflows remain implemented. Application chat is
unchanged. The approved shadcn Charts/Recharts visual redesign will be delivered
separately for review, without a commit/push until requested.

## Deferred / not started

Visual redesign review and its browser verification are separate from the removal
commit. Native zoom/assistive technology, production deployment and load tests are
not claimed. Existing build warns about a chunk larger than 500 kB.

## Verification status

- Removal common gate passed: `NODE_OPTIONS=--no-experimental-global-navigator yarn verify:agent`:
  all included tests, ESLint and production build passed (2 retirement tests added
  to the canonical gate). Node 24 compatibility flag is for the existing harness.
- Retirement tests verify old Admin/Manager routes are absent, inbox/statistics stay
  routable, retired form/event/notification exports are gone and original recruitment
  message/notification vocabularies remain.
- Chrome with temporary real BE/FE/MongoDB also confirmed Admin/Manager menus and
  Company chat CTA are absent, inbox/statistics remain usable and retired HTTP
  paths return 404; no browser page errors.
- Older 2026-11-28 browser checks covered the previous V18 baseline. Their support-chat
  checks are historical and do not describe an available feature after retirement.
