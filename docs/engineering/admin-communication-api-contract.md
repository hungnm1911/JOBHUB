# V18 Admin announcements and statistics HTTP contract

All endpoints prefix /api. Admin requires ACTIVE authenticated PLATFORM_ADMIN.
Errors use existing {error:{message,details}} transport: 400 malformed body/query,
401 session missing/invalid, 403 unauthorized, 404 unavailable entity, 409 state or
idempotency conflict. Body keys strict; extra keys rejected. Plain-text inputs are
trimmed and bounded per Product V18. IDs valid Mongo ObjectIds or 404.

All new V18 list queries: page default1, limit default20/max100, q optional trimmed <=200,
sort default-createdAt; unsupported/repeated keys return400. Stable _id tie-breaker.
Response pagination {page,limit,total,totalPages}; empty totalPages0, beyond-last200.

| Method/path | Input | Result |
| --- | --- | --- |
| GET /platform-admin/announcements | page,limit,q,sort(createdAt) | {announcements,pagination} |
| POST /platform-admin/announcements | {title,content,clientRequestId} | 202 {announcement} (also idempotent replay) |
| GET /platform-admin/announcements/:announcementId | no query | {announcement} |
| GET /platform-admin/statistics | no query | {statistics} |

Announcement DTO: id,title,content,authorUserId,publishedAt,createdAt,totalRecipients,
deliveredCount,failedCount,lastError,status(PENDING/COMPLETE). Progress means durable
inbox materialization only. Recipient internals never returned.
Statistics: generatedAt, users:{total,byStatus,byActorType}, companies:{total,
byApprovalStatus,byOperationalStatus}, jobs:{total,byStatus}, applications:{total,byStatus}.

Own inbox uses existing /notifications endpoints, adding the two V18 types and
references (PLATFORM_ANNOUNCEMENT and COMPANY_SUBMITTED). Notification read state
and realtime payload remain the existing contract. Company support endpoints and
its realtime protocol were removed on 2026-11-29 and are no longer available.
Historical retired notifications do not appear in inbox/count or materialize again.

Existing Admin account/Company/Recruiter/category endpoints remain defined in
v1-v4-api-contract.md; V18 FE must consume those current shapes without mock data.
