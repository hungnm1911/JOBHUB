# Frontend Company Manager Workspace Project Status

## Current project state

**2026-11-30: Company Manager website redesign and operational Notification presentation implemented; Frontend gate passed.**

The existing CM homepage and management screens now use website navigation:
Home, Jobs, recruitment team and Company profile are available
in AppHeader, left-aligned beside the logo. Account actions stay on the right,
with an unread Notification bell immediately after the account menu. Below xl,
Manager navigation uses a centered, max-w-6xl scrollable second row with
center alignment, space-between distribution and gap-1, as explicitly
requested in the latest menu rollback. The workspace
sidebar is removed. AppFooter reuses the Candidate/public website structure
with Manager-specific copy and links. Recruiter and Guest/Candidate defaults
are preserved.

CompanyPageHeader is feature-local presentation over the existing PageHeader:
consistent identity, title, description, back navigation and actions. The CM
presentation uses the existing blue/navy brand and Recruiter semantic color
families: sky information/assignment, violet personnel/team, amber pending
work/lock consequences, emerald active/success, rose termination and neutral
ended states. White data/form surfaces retain readable list rows, explicit
decision consequences and form/context columns. Job stages, Application source
and identity avatar colors reuse the canonical Recruiter palette. Existing
labels and readiness precedence are preserved; color is supplementary.
The redesign adds no dependency or role permission. The separate approved
V13 F12 Notification extension adds nullable source references consumed by
CM presentation, with the existing inbox API and realtime owner.

- `/` remains the Manager login default. Four independent reads supply pending
  Jobs (3), persisted-published Jobs (2), newest Recruiters (3) and owned Company.
  The three summary links reuse server pagination totals, retain unknown values
  as unknown and label persisted-published counts honestly. Focus/CONNECT and
  identity-switch behavior remain with the existing owners.
- `/company/jobs` defaults to pending approval, with server search/sort/paging
  and effective-expiration labels. Detail retains read-only content, irreversible
  approval/rejection/close confirmations, team management and Application
  assignment. Decisions have visible consequences; Manager processing, CV,
  Chat, Interview, Invitation and Discovery access are not introduced.
- `/company/recruiters`, `/new`, `/:recruiterId` retain search, server sorting,
  activation, metadata editing, password-reset email and membership unlock.
  List rows show identity, employee metadata and readiness. Detail separates
  employee information from access controls. Creation includes contextual
  guidance without changing fields, validation or activation behavior.
- `/:recruiterId/handover?intent=lock|terminate` shows unfinished Primary Job
  titles, including DRAFT titles, plus status, Supporting count and mandatory
  eligible replacements. A DRAFT without a title shows “Chưa đặt tiêu đề”.
  DRAFT content, Job detail and edit stay unavailable. Two visual sections
  explain replacement selection and access/Application consequences. Conflict
  handling, partial-progress rereads, member IDs and confirmations remain.
- `/company/profile` keeps the active CompanyProfileForm owner, immutable legal
  identity, image upload locking, rich text and unsaved-change protection.
  Contextual guidance sits beside the form on desktop and below it on mobile.
- `/company/notifications` keeps its existing inbox/API/realtime owner and opts
  into the local CM heading. Admin's default presentation is unchanged.
- The header bell opens a dropdown with the latest eight own Notifications, uses the current User's
  `/notifications/unread-count` API and shows a red capped `99+` badge. Zero
  and unknown counts have no badge; count failures retain an accessible preview
  button. The dropdown supports loading/empty/error/retry and marking an owned
  unread item read. Its “Xem tất cả thông báo” link opens the existing inbox
  without marking records read. The former Notifications header menu entry has
  been removed; footer navigation remains. Escape restores focus to the bell;
  pointer clicks outside close the preview. It reuses AdminNotificationBell's opt-in iconOnly mode and the existing
  focus/CONNECT/Notification/read-event resynchronization, keyed by User ID.
- RootLayout still owns header/footer/unsaved changes, and now offers a
  keyboard skip link for CM. CompanyManagerLayout owns the centered content
  frame and Outlet. Backend guards remain authoritative.

## Deferred / not started

- Authenticated browser-to-running-Backend E2E, SMTP delivery and live image
  uploads were not rerun for this presentation change. Browser QA uses temporary
  fixture transport with the actual routes/layouts/features.
- The existing Vite large-chunk warning remains. No dependency or bundling
  configuration change was made.

## Verification status

- 2026-12-24 DRAFT title on handover: `yarn test:company-manager` passed
  **25/25**. `yarn verify:agent` passed, including lint and production build;
  the existing large-chunk warning remains. Browser check as Company Manager
  on lock and terminate handover showed `[UI TEST] Bản nháp - Thực tập sinh
  Frontend` with the Bản nháp badge. `/company/jobs` still omitted that DRAFT.
- CM semantic color follow-up, 2026-11-30: `cd frontend &&
  NODE_OPTIONS=--no-experimental-global-navigator corepack yarn verify:agent`
  passed **179/179 tests**, ESLint and production build, exit 0. The existing
  chunk warning remains. No dependency/API/persistence/business behavior change.
- Actual layout/component browser fixtures checked overview, Job list/detail
  and assignment, Recruiter list/detail/create, lock/termination handover,
  Company profile and Notification inbox/dropdown at desktop (1440px), with
  mobile checks at 375px. Source/readiness/status labels stayed visible;
  the inbox/document did not overflow. The exact user-requested below-xl menu
  class was confirmed unchanged. Sampled semantic foreground/background pairs
  measure 8.77:1–10.06:1. Fixtures use mocked transport; no live Backend write,
  SMTP or upload was performed. An incomplete handover fixture was corrected
  to include its canonical recruiter options before checking that page.
  Viewport override reset, temporary fixture files removed and server stopped.

- Latest user-requested menu rollback: restored the exact AppHeader class
  `mx-auto flex max-w-6xl items-center justify-between gap-1 overflow-x-auto border-t px-4 py-2 text-sm font-semibold sm:px-6 xl:hidden`.
  Confirmed the source class and `git diff --check`; the full Frontend gate
  and browser checks below predate this class-only rollback and were not rerun.
  The 8px Notification label/action gap is retained.

- Header/Notification spacing correction, 2026-11-30: the below-xl navigation
  now uses `w-full` without a max-width cap, with `items-center justify-between`
  and a 12px minimum gap. At the 1240px browser fixture viewport the nav measured
  1225px, matching the scrollbar-adjusted content viewport; the outer links
  reached the two 24px content gutters. CM Notification headings use wrapping
  flex layout with an 8px label/action/badge gap; the handover label-to-button
  gap measured exactly 8px. At 375px actions wrap and document scroll width
  equals client width. Checks used actual RootLayout/CompanyManagerLayout,
  AppHeader and Notifications with fixture transport. Viewport reset, files
  removed and server stopped. The final Frontend gate was rerun successfully:
  179 tests, ESLint and production build, exit 0; existing chunk warning remains.

- Operational Notification follow-up: all seven CM types have labels and filters.
  Source actions mark the owned item read before navigating to Job review,
  Application assignment, team or Recruiter detail. DRAFT handover uses
  Recruiter detail without reading draft content. Legacy missing references
  retain readable history without a target link. The canonical inbox/bell,
  API client, read-event and realtime subscription owners remain.
- Browser fixture checks for this follow-up used actual RootLayout, header,
  bell and Notifications page at 1024px, 375px and 320px. Computed nav styles
  are `align-items: center; justify-content: space-between`; four links span
  the tablet row. The dropdown displayed the new types; opening Job review
  reached its expected route and reduced unread count 7→6. View-all reached
  the inbox without another read mutation. No page overflow at 375/320px.
  Target pages in this fixture were route placeholders; source API reads
  were independently checked against Atlas by the seed script. Viewport
  reset, temporary files removed and server stopped.

- Final command, 2026-11-30:
  `cd frontend && NODE_OPTIONS=--no-experimental-global-navigator corepack yarn verify:agent`
  passed **179/179 tests**, complete ESLint and production build, exit 0. No test or lint rule was disabled; the Node option accommodates
  the existing JSDOM navigator setup. The CM homepage/header suite passed **24/24** tests,
  including desktop/mobile header destinations, detail-route active navigation,
  Manager footer destinations and preserved public footer behavior. Header
  regressions cover authenticated unread reads, bell/account ordering, `99+`,
  zero/error fallback, read-event refresh and focus/CONNECT listener cleanup.
  Dropdown regressions verify lazy loading, canonical read mutation/count/list
  refresh, Escape/focus restoration, outside-close, navigation without read
  mutation and empty/error/retry states. Existing
  approval/rejection, handover, assignment, immutable profile and async regressions
  remain in the common gate.
- Browser fixture checks used actual RootLayout, Company routes and components
  at 1440px, 1024px, 375px and 320px (100% zoom). Verified homepage, Job list/detail,
  Application assignment view, Recruiter list/detail/create/handover, Company
  profile and Notifications; navigation, approval confirmation/result,
  handover required replacement/confirmation, create-form validation and
  read-only legal fields worked. Empty and partial-failure homepage states
  retained other regions and truthful totals. No page-level horizontal overflow
  was observed; the small-screen header scrolls within its own navigation.
- Keyboard Tab reached the skip link and Enter focused `company-main`. Main
  screens retained one h1, labelled controls and visible state text. Measured
  token-pair contrast: secondary text/card 6.82:1, primary text/card 5.26:1,
  footer body/navy 8.48:1, footer heading/navy 15.18:1. This is scoped visual and
  keyboard evidence, not a full accessibility audit. No console errors were
  recorded in the fixture checks. Viewport overrides were reset, temporary
  fixture files removed and the fixture server stopped.
- Header follow-up browser checks at 1440px, 1024px, 375px and 320px confirmed
  left-aligned navigation (16px after the logo at 1440px), the red `99+` badge,
  no page overflow and successful dropdown/view-all navigation to the inbox.
  Final dropdown checks confirmed mark-read/count synchronization, eight-item
  preview, bounded internal scrolling and Escape focus. At 320px its fixed
  mobile panel measured x=12px, width=281px within a 305px content viewport;
  the page did not overflow. These
  used actual RootLayout/AppHeader/account/bell with fixture transport; viewport
  overrides were reset and temporary fixture files/server removed.
- `git diff --check` passed. Product presentation context and Engineering owner
  descriptions were updated; the project-status index did not change.
- API handoff: [V1–V4 API](../../engineering/v1-v4-api-contract.md#company-manager-handover-preview--2026-11-27)
  and [Job/assignment API](../../engineering/recruiter-api-contract.md#company-manager-workspace-consumption--2026-11-27).
