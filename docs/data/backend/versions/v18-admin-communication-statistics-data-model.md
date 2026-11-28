# V18 — Admin communication and statistics Data Contract

Status: APPROVED FOR IMPLEMENTATION; supports approved V18 Product Specification.

## Purpose and changes

Announcement and AnnouncementRecipient remain the V18 source entities.
Extend canonical Notification/NotificationEvent with type-specific announcementId
and companyId. Existing types/reference invariants unchanged.
Statistics reads existing entities only; no aggregate-counter persistence.

## Entity relations and invariants

Announcement: authorUserId, clientRequestId, title, content, publishedAt,
totalRecipients, timestamps. Unique {authorUserId,clientRequestId}; immutable
published content/audience count. User audience is captured under a MongoDB snapshot
transaction; selected IDs streamed and inserted in chunks, not one unbounded array.

AnnouncementRecipient: announcementId, recipientUserId, deliveredAt nullable,
lastError nullable, attempts default 0, timestamps. Unique pair; index
{deliveredAt,updatedAt,_id}. Delivered only after canonical Notification materialized.
Failed delivery remains pending. Recovery retries bounded batches and deduplicates
through canonical eventKey and {eventId,recipientUserId}. Progress is derived from
recipient rows, not a second delivery counter. No recipient email/profile copies.

Notification and NotificationEvent new reference matrix:
- PLATFORM_ANNOUNCEMENT: announcementId required, all other resource refs null.
- COMPANY_SUBMITTED: companyId required, all other resource refs null.
New refs forbidden for all old types. Canonical eventId required for every inbox item.
New type recipient/content snapshots use existing NotificationEvent; broadcast
uses one bounded single-recipient event per AnnouncementRecipient.

Company submit adds submittedAdminRecipients (User IDs) captured atomically with
snapshot/submit transition; this outbox seed is immutable and internal, never in
public Company DTO. Recovery creates canonical per-recipient obligations from
this source seed and marks submittedAdminNotifiedAt after all durable events exist.
An empty seed also completes. Source Company is retained; no unbounded retries in HTTP.

## Transactions and concurrency

Announcement + all audience rows commit together, snapshot read concern; sender
ACTIVE Admin is reacquired inside transaction. Published content/audience remain
immutable. Idempotent replay returns the existing logical result and rejects changed
payload. Realtime Notification delivery follows durable materialization.

## Index readiness and compatibility

Canonical startup initializes new indexes before workers. New fields default null
(or empty source recipients) so old records retain old meaning. Legacy pending
submissions are not retroactively broadcast; only the new submit seed is recovered.
No migration of Application chats or statistics counters. Required replica-set
transaction deployment is inherited from existing backend workflows.

## Support retirement approved — 2026-11-29

SupportConversation/SupportMessage and supportMessageId are no longer runtime schema.
`SUPPORT_MESSAGE_CREATED` is a retired type, retained only in the canonical retired
vocabulary to exclude historical records and select cleanup targets.

Explicit migration `v18-retire-company-support`:
- read-only preflight counts `supportconversations`, `supportmessages`, retired
  notifications/events and obsolete `supportMessageId` fields;
- delete only retired notifications/events, unset that obsolete field on retained
  notifications/events, then drop only the two retired source collections;
- idempotent verify confirms no remaining retired data/fields/collections;
- does not touch Users, Companies, announcements or Application conversations/messages;
- runs through the existing migration runner, with model auto-init disabled. Never
  run on startup. Stop old application writers before executing the migration.

Until migration, retired inbox items are hidden from every own-read/count/open API,
and pending retired events are excluded from recovery and direct materialization.
No migration on a user/prod database is implied by implementing this code change.
