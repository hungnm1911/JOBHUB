# Backend V18 Admin announcements and statistics

## Current project state

The 2026-11-29 user-approved support retirement is implemented and verified.
Admin–Company support services/models/controllers/routes/Socket fan-out are gone.
Its notification type is retired, hidden from every inbox/count/fetch/open read
and excluded from both direct materialization and pending recovery.
Announcements, Company-submit Admin notifications, platform statistics and original
Application chat remain implemented. Product/Data/API authority reflects retirement.

## Deferred / not started

Explicit `v18-retire-company-support` data cleanup has been verified only on a
throwaway test database, not run on the user/production database. Stop old writers,
run the canonical runner's read-only preflight, then execute migration per README.
No destructive cleanup runs on startup. Until then retired data is inaccessible
through inbox/recovery and the removed support API.
Production load/deployment and external SMTP/Cloudinary smoke are not claimed.
Announcement audience capture still inherits MongoDB transaction resource limits.

## Verification status

- `npm run verify:agent -- -- --maxWorkers=2` passed: 227 files / 2288 tests,
  lint 0 errors/2 existing warnings and ARCH-001–019 passed. No skipped suites.
- Focused removal/notification/statistics regression: 5 files / 21 tests passed.
- Retirement tests cover absent HTTP endpoints; hidden legacy inbox/unread/fetch/
  open/filter; no retired rematerialization; read-only preflight, scoped cleanup,
  retained Application messages/notifications and idempotent migration.
- Original support behavior tests were deleted; statistics and permission tests
  were retained in `test/admin/v18-statistics.test.js`.
- Chrome against a temporary real BE/FE and MongoDB passed Admin/Manager navigation
  removal, Company chat CTA removal, remaining stats/inbox and retired HTTP 404s.
