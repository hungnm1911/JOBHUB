# V18 — Admin announcements and statistics

Status: APPROVED FOR IMPLEMENTATION by the user on 2026-11-28, following review
of `work/admin-interface-proposal/implementation-scope.md` and explicit approval
of all proposed defaults. This specification owns the new behavior; existing
V1–V17 lifecycle and Application chat authority remain unchanged.

Revision approved by the user on 2026-11-29: retire Admin–Company support chat.

## Goal and scope

Implement the selected JOBHUB Bàn điều hành, platform announcements, Admin
inbox and point-in-time platform statistics. FE uses real
HTTP contracts, existing auth and Socket.IO. No mock production data.

## F01 — Platform announcements

ACTIVE Platform Admin publishes immutable plain-text title (1–160 chars) and
content (1–4000 chars), after preview/confirmation. Required clientRequestId
(1–80 ASCII letters/digits/hyphen/underscore) identifies a logical publish per
sender. Same key + payload retries return the same announcement; changed payload
returns 409. Audience is all ACTIVE Users at publish snapshot, except sender,
including other Admins. New/later-activated Users are excluded. Offline recipients
retain durable inbox items. Recipient eligibility changing later does not rewrite
that historical audience; normal auth still controls access.

The publish transaction fixes the audience in separate bounded-size records;
notification delivery is asynchronous and bounded, recoverable and deduplicated.
History shows totalRecipients, deliveredCount (durable inbox items, NOT read or
socket delivery), pending/complete progress, failedCount and lastError. Zero audience
completes immediately. No edit/delete/recall/scheduling, targeting, email/push/SMS.

## F02 — Admin notifications

Reuse own Notification list, unread-count, fetch/open and realtime. V18 adds
PLATFORM_ANNOUNCEMENT and COMPANY_SUBMITTED. On Company submit, snapshot currently
ACTIVE Admin recipients. Human sender never self-notifies. Required source
obligations are atomic with source writes, recovery uses snapshots, readAt remains
per User. No mark-all, unread reset or per-module unread persistence.

## F03 — Retired Company support

Admin–Company support is removed by explicit user decision on 2026-11-29.
No Admin/Manager support route, API, UI, realtime payload or new notification is
available. Original V11 Application chat remains unchanged and does not grant
Admin/Manager recruitment-chat authority.

Existing retired notifications are excluded from inbox/count/open/recovery even
before cleanup. Explicit versioned migration removes only retired support source
collections, its notifications/events and obsolete reference fields. Deploy after
stopping old writers; never perform destructive cleanup implicitly on startup.

## F04 — Platform statistics

ACTIVE Admin reads totals and independent status breakdowns of all persisted Users,
Companies (including drafts), Jobs and Applications at read time. User actorType
resolves COMPANY_STAFF via CompanyMember.role; missing membership is explicitly
UNRESOLVED, never guessed as Recruiter. Empty collections return zero totals and
zero-valued canonical status keys. Include generatedAt; independent aggregates are
not a transactional cross-collection snapshot. V2 review summary remains separate
and excludes drafts. No trend/date filters, export, revenue, ratios or realtime KPI.

## F05 — Frontend surfaces

Bàn điều hành uses navy sidebar and existing JOBHUB tokens/React components.
Admin routes include overview, Company registrations/list/snapshot decision,
Companies/current detail/Recruiters, Accounts/detail with independent membership
state, immutable FIELD/POSITION creation, announcements/compose/progress, own
notifications and statistics. Manager retains its notification inbox.
Existing V2 approve/reject/lock/account rules remain authoritative, including 503
approval email failure after a committed approval: reread before another action.
List filtering/sorting/paging uses server contracts, no client-side total guesses.
Loading/error/empty states, confirmations and duplicate-submit protection required.

## Business rules

BR-01: Authentication and current eligibility are server-owned on every protected read/write.
BR-02: Durable source/obligation writes are atomic; recipient+logical event unique.
BR-03: Realtime is post-commit best-effort; HTTP persisted state is authoritative.
BR-04: Retiring support must preserve Application Conversation/Message and their permissions.
BR-05: Announcement audience and published content are immutable.
BR-06: Existing product/data meanings and account/membership separation are preserved.
