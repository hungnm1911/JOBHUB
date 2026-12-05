# Recruiter FE API completion — 2026-11-26

Approved scope: the user's five-item Recruiter FE API completion request. This
extends reads only: choices for Supporting and Assignee, team display,
Primary Application detail, and list controls. Existing mutation authorization,
continuous eligibility, tenant resolution, snapshots, scheduling and Chat rules
remain canonical in Product V5/V6/V10–V15. No schema, index or migration changes.

## New reads

All paths below have `/api` prefix and require authenticated business access.

| GET path | Authority | Result |
| --- | --- | --- |
| `/jobs/:jobId/team/supporting-options` | Owning Company Manager or current Primary; effectively PUBLISHED Job | `{ recruiters, pagination }`; eligible same-company Recruiters excluding current Primary/Supporting; ACTIVE membership and User, completed password setup |
| `/jobs/:jobId/assignment-options` | Owning Company Manager or current Primary; effectively PUBLISHED/CLOSED/EXPIRED Job | `{ recruiters, pagination }`; ACTIVE Recruiters in current team, using V10 target eligibility; includes current Assignee when on-team; client excludes that identity for Reassign |
| `/jobs/:jobId/applications/:applicationId` | Current Primary only, same Company and matching Job | `{ job, application }`; same Application projection as Job list/workspace, including snapshot metadata, Availability, Schedule history and version; no Chat authority |

Choices always paginate, default page=1/limit=20, max limit=100. `q` searches
fullName/jobTitle as literal case-insensitive substring. `sort=fullName` or
`-fullName`, default ascending, stable CompanyMember ID tie-break. Each item is
`{ companyMemberId, fullName, jobTitle, avatarUrl }`; no email, credential,
account details or personnel-management authority. Mutation still revalidates
current eligibility. Manager/Primary identification comes from trusted
membership; supplied companyId is only a tenant guard. Nonexistent/invalid new
resource IDs return 404, forbidden actor/tenant 403, ineligible Job state 409.

Existing `GET /jobs/:jobId/team` retains ID fields and adds `primaryRecruiter`
(nullable summary) and `supportingRecruiters` (summary array) with the same
minimal fields as choices. The dedicated ended-Job team-read policy is unchanged;
assignment choices do not rely on that endpoint. Missing/deleted User records
retain legacy ID references, but have no display summary.

## List controls

Query controls are additive. Without controls existing endpoints retain their
unpaginated shape/order (except scoped Job lists, which always paginate).
Supplying q/filter/sort/page/limit enables pagination with the same defaults and
limits as choices. Existing CV metadata/keyword alone retain their prior shape.
Unknown controls, repeated controls, invalid enums/IDs, blank or >200-character
q, unsupported sorts or malformed pagination return 400. `companyId` never
changes the actor/tenant. Sort prefix `-` means descending; ID is the tie-break.

| Existing GET | Search | Filters | Sort (default) |
| --- | --- | --- | --- |
| `/jobs` | q: title | scope, persisted status | createdAt (ASC), title, applicationDeadline |
| `/jobs/managed` | q: title | persisted status | createdAt (ASC), title |
| `/jobs/:jobId/applications` | q: Candidate fullName | status, source, jobId, assigneeCompanyMemberId (ID or NONE) | createdAt (ASC), updatedAt |
| `/jobs/my-applications` | q: Candidate fullName or Job title | status, source, jobId, assigneeCompanyMemberId (ID or NONE) | createdAt (ASC), updatedAt |
| `/jobs/candidate-search/cvs` | existing keyword: skills only; q rejected | existing V14 metadata filters | updatedAt (DESC) |
| `/jobs/:jobId/invitations` | q: Candidate or sender fullName | evaluated current status | createdAt (DESC), sentAt |
| `/notifications` | q: content | type, readState=READ/UNREAD | createdAt (DESC) |

Responses retain resource keys and add
`pagination: { page, limit, total, totalPages }`. Total is after eligibility and
filters, before slicing; empty totalPages=0, out-of-range page returns [].
Application/workload/unread statistics remain scoped to the full authorized
resource set, independent of list filters or page. No state transition is added.
Workspace/Kanban remains an unpaginated projection with its eight status groups.
Notification controls are shared for all authenticated recipients, preserving
ownership and existing Candidate consumers.

Job lists, Notifications, Supporting/Assignee choices and paginated CV results
filter/count/page in MongoDB. CV owner ACTIVE/email verification and chooser
User eligibility are joined before count/page. Job/My Application reads select
page IDs in MongoDB and hydrate snapshots/Availability/Schedules only for that
page; workload counts remain full-scope. Managed Jobs paginate lightweight Job
metadata before loading full Job content and retain full-scope lightweight
Application aggregates. Invitation reads evaluate current status on metadata
before paging and load full CV snapshots only for selected IDs. Managed/Invitation
metadata selection and inbox authority evaluation remain in memory; no bounded
DB-scan or production-load claim is made. No new indexes/migrations are added.

## Recruiter independent Inbox — approved follow-up 2026-11-26

The user chose independent Messages and Interview data only within Application.
No standalone Calendar API is added.

### Recruiter Sent Invitations read — approved 2026-11-30

`GET /api/jobs/my-invitations` always paginates (default `page=1`, `limit=20`,
max `100`). Authorized for active Recruiter business access; returns only
Invitations where `sentByRecruiterCompanyMemberId` matches the actor's current
`CompanyMember` and the owning `Job.companyId` matches the actor's operational
Company (V15 `BR-61`). `q` searches Candidate `fullName`, Job `title`, or
`invitedCvSnapshot.name`; filters `jobId` and evaluated current `status`; sort
`createdAt` or `sentAt` (default `-createdAt`), with Invitation ID tie-break.
Each item projects the Primary Invitation fields plus minimal `job` summary
(`{ id, title, status, applicationDeadline }`), derived `applicationId` (from
`Application.sourceInvitationId`, nullable), `isCurrentPrimary`, and
`isAssignedToViewer`, while `canRevoke` is `true` only when the Invitation is
actionable AND the actor is the current Primary of that Job (`BR-27`/`BR-28`).
Primary Invitation views (`GET /api/jobs/:jobId/invitations`,
`GET /api/jobs/:jobId/invitations/:invitationId`) and Candidate Invitation views
also project derived `applicationId`. Frozen `invitedCvSnapshot` PDF inline
previews (`Cache-Control: private, no-store`, never live `CandidateCV`) are
served at `GET /api/jobs/my-invitations/:invitationId/invited-cv/preview`
(sender-scoped), `GET /api/jobs/:jobId/invitations/:invitationId/invited-cv/preview`
(Primary-only), and `GET /api/candidate/invitations/:invitationId/invited-cv/preview`
(Candidate owner). Full Job-wide `GET /api/jobs/:jobId/invitations` and
`POST /api/jobs/:jobId/invitations/:invitationId/revoke` remain Primary-only.

`GET /api/jobs/my-conversations` always paginates. q searches Candidate fullName
or Job title; filters jobId and mode=ACTIVE/READ_ONLY/FROZEN_COMPANY; sort createdAt
or lastMessageAt (default -lastMessageAt), with Conversation ID tie-break.
Response `{ conversations, pagination }`; each row contains id, applicationId,
jobId, minimal Job/Candidate summaries, mode, authority, createdAt, lastMessageAt
and lastMessage. No unread-message counter, receipt, presence or independent
chat relationship is created. Eligibility uses the canonical V11 authority
evaluator; current/final persisted Assignee with ACTIVE account/membership may
read frozen/terminal history. Former Assignee, non-assigned Primary, Manager
and foreign Company get no new Chat authority. Pagination follows authorization.

Recruiter `GET /api/jobs/my-applications/:applicationId/conversation` additionally
accepts page/limit, q (literal message-content search) and sort=createdAt or
-createdAt. Without controls, the old complete-history response is preserved;
with controls, messages are counted/paged in MongoDB and pagination is added.
Sending still uses the existing POST endpoint and its commit-time authority.

## Ownership and verification

Routes/controllers parse transport input; existing resource services enforce
policy and project lists. `utils/list-query.js` owns only generic parsing,
filter/sort/page mechanics via resource-provided field/search selectors.
No second router, service layer, directory model or permission source is added.
Tests: `backend/test/job/recruiter-fe-api-completion.test.js`, amended scoped
Job/team projection regressions, and the official Backend gate. Live providers,
Frontend UI and production load require separate verification.

## Recruiter Discovery boundary

Recruiter Discovery was removed by the approved change on 2026-11-29.

Approved authority: [V8 §4.3, F01–F08, BR-03/04/38](../product/backend/versions/v8-job-discovery.md).
Authenticated Recruiter requests to `GET /api/job-discovery/jobs`,
`GET /api/job-discovery/jobs/:jobId` and `GET /api/job-discovery/companies/:companyId`
return `403` with `details.field=role`, like other Company Staff and Admin.
The Discovery service no longer resolves Recruiter membership or Company business
context. Guest/Candidate public reads retain optional-session authentication.

The Recruiter website stays at `/`, using internal Company Job/My Application/
Notification APIs. Job cards open `/recruiter/jobs/:jobId`; the header/footer and
homepage contain no Discovery links, market search or market preview. Login keeps
valid `/recruiter`/`/recruiter/*` return links and sends obsolete public Discovery
return links to `/`. No schema, endpoint or persistence change is needed.

## Company Manager workspace consumption — 2026-11-27

The approved Company Manager workspace reuses these existing resource APIs;
it does not consume Recruiter-only `/managed`, `/workspace`, My Applications,
CV preview/download, Conversation, Invitation or Interview mutations.

- `/company/jobs` defaults to `GET /api/jobs?status=PENDING_APPROVAL` with
  q/sort/page/limit; no Recruiter `scope` and no DRAFT list control. Visibility
  stays V5 BR-37. PUBLISHED filtering uses persisted status; badges evaluate
  deadline separately and do not recalculate a server total after paging.
- `/company/jobs/:jobId` reads the internal Job, its team and, when published or
  ended, its Application list. Creator/current Primary IDs remain the identifiers
  supplied by the Job DTO; the team supplies current display summaries.
- Approve/reject/close use `POST /api/jobs/:jobId/approve|reject|close`.
  Approve publishes immediately; reject hard-deletes the pending Job. The UI
  makes that consequence explicit and does not invent a REJECTED Job state,
  edit/resubmit, reopen, or separate approve-without-publish action.
- Team Supporting options/add/remove retain their current contracts. Manager
  Primary replacement uses `POST /api/jobs/:jobId/team/replace-primary` with
  `{ newPrimaryCompanyMemberId, keepOldPrimaryAsSupporting }`; new Primary must
  be an eligible current Supporting. Assignment options are paginated; the UI
  intersects eligible current-team choices with current Supporting for this
  operation. Every mutation independently revalidates current eligibility.
- `GET /api/jobs/primary-recovery` is a Company Manager-only, current-state
  list of own-Company unfinished Jobs whose persisted Primary User is LOCKED
  or TERMINATED. Each item contains `id`, `title` (null for DRAFT), `status`,
  `applicationDeadline`, and `primaryRecruiter` (`userId`,
  `companyMemberId`, `fullName`, `userStatus`). It does not mutate the team or
  expose DRAFT content. The inbox type `RECRUITER_PRIMARY_RECOVERY_REQUIRED`
  carries Company and Recruiter references and prompts this recovery flow;
  the existing replace-primary endpoint performs the actual mutation.
- `GET /api/jobs/:jobId/team/primary-recovery-options` is available only to
  the owning Company Manager while an unfinished Job has a Platform-ineligible
  Primary. It returns paginated, eligible current Supporting Recruiters using
  the existing option projection, including on DRAFT and PENDING_APPROVAL Jobs.
  The read does not select a replacement or change the team. Recovery submits
  `POST /api/jobs/:jobId/team/replace-primary` with
  `keepOldPrimaryAsSupporting: false`; the mutation rechecks eligibility.
- Manager Application list uses `GET /api/jobs/:jobId/applications`. Both legacy and
  paginated responses enforce canonical internal Job visibility before embedding
  Job content: a Manager receives 403 for DRAFT (V5 BR-37), even with no Applications. It displays
  Candidate summary/status/source/current Assignee but does not link to the
  Recruiter-only Application detail or CV/chat/pipeline surfaces. Assign sends
  `{ assigneeCompanyMemberId, expectedVersion }`; Reassign sends
  `{ assigneeCompanyMemberId, expectedAssigneeCompanyMemberId, expectedVersion }`;
  Unassign sends `{ expectedAssigneeCompanyMemberId, expectedVersion }` to the
  existing `assign|reassign|unassign` endpoints. IDs are CompanyMember IDs.
  Terminal Applications have no assignment actions. CLOSED/EXPIRED Jobs still
  allow management of non-terminal Applications. A conflict reloads the list;
  the user reviews and opens a new action rather than automatically retrying.
- Recruiter account routes use User IDs. Their CRUD/readiness/lifecycle contract
  and the additive handover preview are in `v1-v4-api-contract.md`. Company active
  profile uses GET/PATCH `/api/company` and image upload. PATCH omits immutable
  name/businessRegistrationNumber/status fields, and submits descriptionHtml
  through the existing V17 path only when description was edited.

This workspace introduces no new realtime event. HTTP reads resynchronize after
mutations and on explicit retry; it makes no live-update or real-provider claim.

### Company Manager homepage consumption — 2026-11-27

The approved website homepage `/` becomes the active Manager login default.
Existing `/company/*` return links remain valid. This root-only presentation
exception grants no access to `/jobs`, `/jobs/:jobId`, `/companies/:companyId`
or the V8 Discovery APIs. User and CompanyMember must both be ACTIVE, account
context resolved, membership role COMPANY_MANAGER and no password gate pending.

Independent reads use existing internal transport (paths below relative to `/api`):

- `GET /jobs?page=1&limit=3&status=PENDING_APPROVAL&sort=-createdAt`.
- `GET /jobs?page=1&limit=2&status=PUBLISHED&sort=-createdAt`.
- `GET /company/recruiters?page=1&limit=3&sort=-createdAt`.
- `GET /company`.

No client tenant/scope is supplied. Backend membership determines visibility.
Job totals use each response's `pagination.total`, never preview length. The
PUBLISHED filter remains persisted status; an expired deadline affects the badge,
not a client-adjusted total. Independent failures show unknown totals and retries.
Company profile and Recruiter readiness use the existing DTOs and helpers.

Review links open Manager Job detail; team/assignment links open its existing
tabs. No approval or Recruiter processing occurs on the homepage. Focus and the
existing socket CONNECT lifecycle trigger HTTP rereads, with no new event or
real-time delivery guarantee. Account changes remount previews by User ID.
No new endpoint, response shape, persisted counter or dependency is required.
