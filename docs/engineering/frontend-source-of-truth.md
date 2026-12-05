# Frontend Sources of Truth

## Purpose

This document identifies the single canonical owner for each frontend responsibility. It is normative for new and changed code under `frontend/`, while the **Current known mismatches** section records where the repository does not yet match the target convention.

Backend owners are recorded separately in [`source-of-truth.md`](source-of-truth.md). Detailed frontend rules are defined in [`frontend-conventions.md`](frontend-conventions.md).

“Allowed consumers” identifies which code may import or call the owner. It does not grant a consumer permission to take ownership of the responsibility itself.

## Ownership table

| Responsibility | Canonical owner | Allowed consumers | Forbidden duplication |
| --- | --- | --- | --- |
| Browser entry point, global style import, React root, and application-wide providers | `frontend/src/main.jsx` | `frontend/index.html` | A second `createRoot`, a second Redux `Provider`, or providers composed inside features or pages |
| Top-level application composition beneath providers | `frontend/src/App.jsx` | `frontend/src/main.jsx` | Feature routing, data loading, or business state inside `App.jsx` |
| Transient feedback toast mount and defaults | `frontend/src/App.jsx` mounts the single Sonner `<Toaster />`; defaults in `TOASTER_CONFIG` of `frontend/src/utils/constant.js`; colors in `frontend/src/styles/globals.css` theme tokens | Components and feature hooks call `toast` from `sonner` directly | A second `<Toaster />`, inline Toaster props, per-call restyling, or toasts from API modules, the HTTP/socket clients, slices, or validation modules |
| One-time post-redirect flash message | `frontend/src/components/common/FlashMessage.jsx`, mounted once in `frontend/src/components/layouts/RootLayout.jsx`; types in `FLASH_MESSAGE_TYPE` and duration in `FLASH_MESSAGE_CONFIG` of `frontend/src/utils/constant.js` | Components navigate with `state.flash = { type, title, message }` (structured-cloneable values only); the banner renders once on the destination path, removes `flash` from history state, and auto-dismisses after `FLASH_MESSAGE_CONFIG.DURATION_MS` (or earlier via the close button) | A second flash renderer, per-page flash state, or flash messages carrying JSX or functions |
| Project constants, closed vocabularies, shared default messages, and library defaults | `frontend/src/utils/constant.js` (`RUNTIME_ENV`, `HTTP_HEADER`, `API_CONFIG`, `API_ERROR_MESSAGE`, `FLASH_MESSAGE_TYPE`, `SOCKET_CONFIG`, `REALTIME_EVENT`, `COMPANY_MEMBER_ROLE`, `COMPANY_MEMBER_STATUS`, `VALIDATION_MESSAGE`, `TOASTER_CONFIG`) | Any frontend module through `@/utils/constant` | Redeclaring the same literal, a parallel constants module, or a role/status/event vocabulary not aligned with the backend contract |
| Reading `import.meta.env` and `VITE_*` variables | `frontend/src/utils/constant.js` | No other module reads `import.meta.env`; consumers use the derived constants | Direct `import.meta.env` access anywhere else; secrets in any `VITE_*` variable |
| Vite environment files | `frontend/.env*` at the frontend project root (`.env.example` documents the public variables) | Vite at build/dev time | Environment files under `frontend/src/` |
| Configured HTTP client, base URL, timeout, and interceptors | `frontend/src/apis/client/index.js` | Resource `*.api.js` modules | Importing Axios to send requests elsewhere, `axios.create()` outside the client, or per-module interceptors |
| Normalized API error contract | `frontend/src/apis/client/api-error.js` (`ApiError`, `normalizeApiError`; reads `{ error: { message, details } }` and `X-Request-Id`) | The HTTP client; features and components reading `ApiError` fields | Resource-specific global error classes for the same transport concern or parsing Axios internals in pages and components |
| Development logging of failed requests | `frontend/src/apis/client/index.js` (`logApiErrorInDevelopment`) | None; it runs inside the response interceptor | Additional `console.error` for API failures in API modules, features, or components |
| Resource HTTP calls | `frontend/src/apis/<name>.api.js`, one module per coherent backend resource; `frontend/src/apis/job-discovery.api.js` owns the three V8 public reads and sends the optional session for actor enforcement | Feature hooks and services | Endpoint calls inside pages, components, slices, or route modules |
| Socket.IO client, configuration, connection lifecycle, and handshake authentication | `frontend/src/socket/index.js` (`realtimeSocket`, `connectRealtimeSocket`, `disconnectRealtimeSocket`; lazy, `autoConnect: false`) | Feature hooks and services that own realtime behavior | `io()` or `socket.io-client` imports elsewhere; connecting at bootstrap without an authenticated workflow |
| Realtime event names | `REALTIME_EVENT` in `frontend/src/utils/constant.js`, aligned with `backend/src/constants/realtime-event.js` | Feature realtime listeners | Event-name literals in features or a second event-name module |
| Feature subscribe/unsubscribe and event interpretation | The owning `frontend/src/features/<feature>/` (none exist yet) | Pages and components of that feature | Feature event handling inside the shared socket facade, pages, or common components |
| Browser router creation and route-group composition | `frontend/src/routes/index.jsx` | `frontend/src/App.jsx` | A second router or `createBrowserRouter` outside this module |
| Route declarations for one area | `frontend/src/routes/<name>.routes.jsx` (`public.routes.jsx`, `guest.routes.jsx`, `company-manager.routes.jsx`, `candidate.routes.jsx`, and `platform-admin.routes.jsx`); `frontend/src/routes/index.jsx` composes the first three under `RootLayout`, `/candidate` under `CandidateLayout`, and `/admin` under `PlatformAdminLayout` | `frontend/src/routes/index.jsx`, or a parent route-group module that nests the area under its layout | Routes declared inside layouts, pages, or features |
| Client navigation guards | `frontend/src/routes/components/ProtectedRoute.jsx`, `GuestRoute.jsx`, `RoleRoute.jsx`, `JobDiscoveryRoute.jsx` (consume resolved authentication; `RoleRoute` supports optional CompanyMember role/status conditions; guest login/registration uses `GuestRoute`; `/onboarding/company` uses `ProtectedRoute` + `RoleRoute` for `COMPANY_STAFF` in `PENDING_ACTIVATION`; every `/candidate` route uses `ProtectedRoute` + `RoleRoute` for active `CANDIDATE`; every `/admin` route uses `ProtectedRoute` + `RoleRoute` for `PLATFORM_ADMIN`; V8 resource pages use `JobDiscoveryRoute` for Guest/Candidate only; its explicit root-only staff home exception waits/retries for active Recruiter/Company Manager membership; its opt-in Company Manager exception applies only to `/` and consumes internal APIs; `GuestRoute` alone owns post-login navigation and waits for CompanyMember context, while backend API authorization remains authoritative) | Route-group modules | Guard logic inside pages or layouts; guards that create auth state, call APIs, or decode authority |
| Shared structural frames | `frontend/src/components/layouts/` (`RootLayout.jsx` for public, guest, and onboarding screens; `CandidateLayout.jsx` for Candidate dashboard screens, with static navigation to Candidate area routes and no feature business imports beyond shared account menu; `PlatformAdminLayout.jsx` for the V02 Platform Admin screens, with static navigation only to implemented admin screens and no feature imports; account controls are composed by pages/layouts) | Route-group modules | Layout markup inside route modules; role-specific layouts without approved screens |
| URL-mapped screens | `frontend/src/pages/` (V8 discovery: `HomePage.jsx`, `JobSearchPage.jsx`, `JobDetailPage.jsx`, `CompanyDetailPage.jsx`) | Route-group modules | Business workflows, HTTP/socket configuration, or global state defined in pages |
| Client behavior of one business feature | `frontend/src/features/<feature>/` (`components/`, `hooks/`, `services/`, `slice.js`, `utils.js` only when needed); `features/job-discovery/` owns V8 list/profile hooks and Company Jobs presentation, with independent Company profile and filtered Job list reads; `HomePage.jsx` keeps its Featured list on `FEATURED` and routes keyword, Category, and Location selections to `/jobs` using the canonical search params; `DiscoveryJobsSection.jsx` renders the 18-Job/6-per-page Featured list and `/jobs` link for Guest/Candidate; filtered search and `/jobs` default continue through the same hook/API owner; `HomeHero.jsx` links each newest-Job preview to Job detail; `JobCard.jsx` and `JobResultCard.jsx` link Job title and Company logo to Job detail and Company name to Company detail, while Apply/Save remain separate page-composed actions | Pages; route modules only through pages | Feature workflows in pages, common components, `utils/`, or `lib/`; importing another feature's internals |
| Authentication persistence and UI state | `frontend/src/features/authentication/services/authentication-storage.js` exclusively owns the `jobhub.authentication` localStorage record; `frontend/src/features/authentication/slice.js` owns UI-facing state, transient CompanyMember context, and selectors | Authentication workflows, HTTP authentication adapter, route guards, and features through these owners | Direct authentication-key storage access from components/pages; tokens treated as Redux's source of truth; auth state created by guards, pages, HTTP client, or socket facade |
| Authentication lifecycle coordination | `frontend/src/features/authentication/services/authentication.service.js` composes the testable manager with the auth API, storage, Redux store, shared HTTP client, and shared Socket.IO facade; `AuthenticationBootstrap.jsx` triggers reload restoration and account-context loading; `account-context-loader.js` loads `/auth/me` for authenticated Company Staff and ignores responses for a replaced session; the service's single `storage` listener calls the manager's `synchronizeExternalChange` so a login, logout, or refresh written by another tab updates this tab's Redux state and socket; `frontend/src/features/authentication/services/authentication-thunks.js` exposes the Redux Toolkit `createAsyncThunk` entry points for login and registration, delegating to the manager or auth API module and never placing credentials in action payloads | Authentication feature UI and application composition | Login/refresh/retry/logout/bootstrap orchestration in components, pages, route guards, resource API modules, or the socket facade |
| Redux store creation and reducer registration | `frontend/src/store/store.js` | `frontend/src/main.jsx` | A second store or feature slices defined under `src/store/` |
| Shared Redux hook aliases | `frontend/src/store/hooks.js` (`useAppDispatch`, `useAppSelector`) | Feature hooks and components | Parallel hook aliases in features |
| Domain-neutral UI primitives | `frontend/src/components/ui/` (shadcn/ui approach; includes `button.jsx` and `alert-dialog.jsx`) | Common components, layouts, pages, and feature components | A competing primitive system; primitives aware of roles, endpoints, slices, or statuses |
| Application-level shared presentation | `frontend/src/components/common/` (includes `AppHeader.jsx`, `FlashMessage.jsx`, `CenteredState.jsx`, and the read-only V02 Company profile presentation `CompanyProfileCard.jsx` shared by Company onboarding review and Platform Admin registration review) | Layouts, pages, and features | Feature state or business API calls in common components |
| Unsaved form departure confirmation | `frontend/src/components/common/UnsavedChangesProvider/index.jsx` is the component entry point mounted once by `RootLayout.jsx` and owns the React Router blocker, browser `beforeunload` listener, and shared confirmation; its `hooks/useUnsavedChangesPrompt.js` registers each form's unsaved state and handles its local discard action; `frontend/src/components/ui/alert-dialog.jsx` is the domain-neutral shadcn primitive | Existing create/edit forms import the hook from its provider folder, supply only their own dirty state, and call `markSaved` after a successful write | A blocker or `beforeunload` listener in each form, a second confirmation component, or treating server-loaded values as user edits |
| Reusable rich text editing (Slices 01–02 F01–F02) | `frontend/src/components/common/RichTextEditor.jsx` owns the Tiptap v3 instance, preset extension/schema configuration, HTML synchronization, disabled and placeholder behavior; `frontend/src/components/common/RichTextToolbar.jsx` owns the JSX/shadcn formatting controls and commands | Approved future form consumers use `RichTextEditor` through `value` and `onChange(html)`; the editor composes its toolbar | A second editor configuration or feature-owned copy; formatting controls duplicated in the editor or forms; Viewer, API, or persistence behavior in these owners |
| Tailwind class merging helper | `cn()` in `frontend/src/lib/utils.js` (the path referenced by `components.json`) | UI primitives and other components | A second class-merging helper |
| Library integration helpers and platform adapters | `frontend/src/lib/` | Any layer that needs the integration | Feature workflows, route behavior, or business state in `lib/` |
| Pure domain-neutral helpers | `frontend/src/utils/` beside `constant.js` (no helper module exists yet) | Any layer | Feature rules, API calls, React hooks, or imports of application layers in `utils/` |
| Application-wide validation provider | `frontend/src/validation/index.js` (re-exports `validators`, `z`, `zodResolver`, and approved schemas) | Form components and feature hooks through `@/validation` | Inline schemas in `index.js`; validation modules importing `index.js` |
| Reusable validator factories | `frontend/src/validation/<scope>.validators.js` (currently `common.validators.js`) | Schema modules in `src/validation/` | Generic validators duplicated in features or components |
| Form and payload schemas | `frontend/src/validation/<scope>.schema.js` (none exist yet) | Form components through `@/validation` | Schemas declared inline in components or duplicated across forms |
| Global CSS, theme tokens, and Tailwind v4 integration | `frontend/src/styles/globals.css` with `@tailwindcss/vite` in `frontend/vite.config.js` | `frontend/src/main.jsx` imports the stylesheet | Tailwind v3-style config or PostCSS setup; raw colors duplicating theme tokens |
| Vite plugins and runtime `@` alias | `frontend/vite.config.js` | Vite | Alias definitions that drift from `jsconfig.json` or `components.json` |
| Editor/tooling alias mirror | `frontend/jsconfig.json` | Editors and static tooling | A second alias definition source |
| shadcn/ui generation conventions and aliases | `frontend/components.json` | The shadcn/ui CLI | Generated components that bypass layer rules or aliases that disagree with Vite |
| Lint configuration | `frontend/eslint.config.js` | `yarn lint` and `yarn verify:agent` | Per-directory lint configuration files |
| Common frontend verification gate | `verify:agent` script in `frontend/package.json` (focused authentication tests, ESLint, then the Vite production build) | Agents and contributors before declaring frontend work verified | Ad hoc final gates documented elsewhere |

## Recruiter home owners

- `/`: `routes/public.routes.jsx` → `JobDiscoveryRoute` →
  `pages/WebsiteHomePage.jsx` (role composition) → `pages/RecruiterHomePage.jsx` →
  `features/recruiter-workspace/components/RecruiterHome/index.jsx`.
- The feature owns scoped Job search/paging, recent Application/workload and
  Notification previews plus HTTP resync through shared realtime subscriptions.
  Existing `recruiter-job.api.js`, `recruiter-application.api.js` and
  `notification.api.js` own internal transport. Company Job cards open internal
  detail; the home makes no Discovery request. No endpoint or mutation is added.
- `job-discovery/public.js` exposes existing employment/work-mode/salary
  formatting; `candidate-dashboard/public.js` exposes the existing
  `ApplicationStatusBadge`. Other features consume these stable interfaces.
- `RootLayout`/`AppHeader` provide the website shell for `/` and Discovery.
  `GuestRoute` resolves login return/default locations after account context; the
  default Recruiter destination and activation success link are `/`. Retired
  Discovery return links fall back to `/`; internal Recruiter deep links remain.
  Resolved Recruiter website header/footer offer home and recruitment workspace
  links; generic Discovery links are hidden for all Company Staff even during
  membership loading/failure or activation. Workspace
  links use `/recruiter/jobs`; `/recruiter` redirects there, retaining its separate
  `RecruiterLayout`. Sidebar home/logo return to `/`.

## Consumption rules

- Consumers import the canonical owner; they do not reconstruct its state or configuration.
- A convenience re-export, such as `@/validation` or the `ApiError` re-export from the HTTP client, exposes an owner but does not become a second owner.
- Cross-area imports use the `@` alias; relative imports stay inside one local module boundary.
- Feature-specific code stays with its feature until real cross-area reuse justifies promotion to `components/common/` or `utils/`.
- Hooks that belong to a component stay in that component's named folder under `hooks/`; consumers import the component through that folder's index entry point. This does not establish a general shared hooks layer.
- Server-owned facts, such as authorization, lifecycle state, and catalogs, are consumed from the backend and are never re-derived as client authority.
- When an ownership decision changes, this document, [`frontend-conventions.md`](frontend-conventions.md), and [`architecture.md`](architecture.md) must change with it.

## Current known mismatches

The following items describe the audited repository. They are not target patterns and do not propose a remediation.

### Authentication utility placeholder has no content

[`frontend/src/features/authentication/utils.js`](../../frontend/src/features/authentication/utils.js) contains only an empty comment. The conventions allow `utils.js` only when it has real content and represent explicitly requested empty scaffolds with `.gitkeep`. The file is not imported and is not evidence of implemented behavior.

### The UI primitive filename does not follow the component filename rule

[`frontend/src/components/ui/button.jsx`](../../frontend/src/components/ui/button.jsx) uses the lowercase name generated by shadcn/ui, while the conventions require PascalCase `.jsx` filenames for React components. The conventions do not state whether shadcn/ui primitives are an exception.

### The shadcn/ui `hooks` alias has no documented owner

[`frontend/components.json`](../../frontend/components.json) declares `"hooks": "@/hooks"`, but `frontend/src/hooks/` does not exist and the conventions define no global shared hooks folder. Current hooks are owned by features (`features/<feature>/hooks/`), components with their own folders (such as `components/common/UnsavedChangesProvider/hooks/`), or `src/store/hooks.js`.

## Decisions still requiring human confirmation

The target conventions do not settle these points:

- whether shadcn/ui primitives under `components/ui/` keep the generated lowercase filenames or are renamed to PascalCase;
- whether a shared `src/hooks/` owner is wanted for domain-neutral hooks, or the `components.json` alias should point elsewhere;
- whether a server-state library is introduced or server responses stay in feature hooks and slices; and
- whether the dependency-free Node authentication tests should later be expanded into a browser-oriented frontend test harness, and which deterministic architecture checks become part of `verify:agent`.

Until those decisions are made, code must not establish a second owner or infer a new architectural layer.

## Company Manager workspace owners

Approved screen implementation (2026-11-27) lives under
`frontend/src/features/company-management/components/`; `Company*Page.jsx`
files compose that feature with URL params. `CompanyManagerLayout.jsx` owns
the centered content frame and Outlet, nested under RootLayout's existing
header/footer and unsaved-change provider. Since the approved 2026-11-30 visual
refresh, AppHeader exposes Home, Jobs, Recruiters and Company profile on
desktop and in a horizontally scrollable mobile navigation;
there is no Manager sidebar. Manager navigation is left-aligned beside the
logo; account actions remain on the right. RootLayout mounts the existing
AdminNotificationBell through its public facade with iconOnly dropdown
presentation. CM operational labels, filters and Job/Recruiter destinations are
owned by `features/company-management/notification-utils.js`, consumed through
its `public.js` facade by the existing inbox and bell. Nullable backend `jobId`
and `recruiterUserId` drive links; no target is invented for legacy records.
Opening an own source link reuses the canonical mark-read API before navigation.
The dropdown lazily reads the latest eight own Notifications,
keeps its count/list/error states independent, opens owned unread records through
the existing open API and dispatches the shared read event. Outside pointer and
Escape close it; Escape restores bell focus. “Xem tất cả thông báo” opens
`/company/notifications` without changing read state. Admin's default link mode
is preserved; no Recruiter destination or authority is reused. The existing unread API/useAdminResource
owner handles focus, reconnect, Notification and read-event resynchronization;
`company-management/components/PrimaryRecoveryModal.jsx` owns the F13
notification-linked current Job list and modal state. Notification metadata
routes the new type from the existing bell and inbox to the modal URL;
`recruiter-workspace/components/JobTeamTab.jsx` remains the owner of the
reused ReplacePrimaryDialog and existing replacement mutation. The recovery
option source is the Company Manager-only Job API; no eligibility rule or
replacement mutation is recreated in the modal.

Manager identity changes remount the bell. At widths below xl, Manager links
use the scrollable second row to preserve space for account actions.
AppFooter reuses its Candidate/public website
structure with Manager-specific copy and destinations. CompanyPageHeader is
feature-local presentation composed over the existing common PageHeader;
its optional tone drives CM-scoped semantic surface/accent styles in
`styles/globals.css`. Existing Recruiter `status-styles.js` remains the sole
Job stage/Application source/avatar palette owner, exposed through its public
facade for CM consumption. CM readiness labels retain `company-management/utils.js`
as their owner, with an adjacent presentation-class mapping; Notification
metadata owns event-to-tone mapping for the CM bell/inbox.
CompanyPageHeader owns no queries or business workflow. RootLayout passes opt-in
presentation props to AppHeader/AppFooter so active Manager navigation returns
to `/`, offers Company management links and omits public Discovery actions;
public defaults are unchanged. `company-manager.routes.jsx`
owns the existing onboarding boundary and ACTIVE Company Manager membership
boundary for `/company/jobs`, Job detail, Recruiter list/create/detail/handover,
and `/company/profile`, plus the existing notification inbox at
`/company/notifications`.

The approved website homepage `/` composes `CompanyHomePage.jsx` through
`WebsiteHomePage.jsx` and the existing authentication viewer's `isCompanyManager`.
`JobDiscoveryRoute` allows this root-only exception after active User/membership
and account-context resolution; `/jobs`, Job Discovery detail and public Company
detail remain unavailable to Managers. `GuestRoute` and the existing navigation
helper still own post-login routing: Manager defaults to `/` and preserves only
root/Company workspace return locations. WebsiteHomePage keys CompanyHomePage by
User ID so account switches discard the previous tenant's previews.

`features/company-management/components/CompanyHome/index.jsx` owns four
independent reads (pending Jobs, persisted-published Jobs, latest Recruiters,
owned Company) through existing API modules and resource hooks. Server paging
totals remain authoritative. Focus and shared socket CONNECT subscriptions reread
HTTP state; cleanup removes listeners. Homepage links enter existing workspace
flows; no new mutation, endpoint, event, client or persistence owner is added.

Resource calls extend the existing `company-recruiter.api.js`,
`recruiter-job.api.js`, `recruiter-application.api.js`, and `company.api.js`.
No second HTTP client, store, router or socket is introduced. New Recruiter
form schemas live in `validation/company-recruiter.schema.js`; the active
Company schema extends the existing company profile schema through the
`@/validation` facade.

`recruiter-workspace/public.js` is the explicit cross-feature interface to the
existing JobOverviewTab, JobTeamTab (additive isManager mode), AssignmentPanel
(additive allowProcessing/disabled inputs), status/date helpers and resource/list
hooks; those underlying modules remain the canonical owners. The facade does
not create another team or assignment implementation. `useResource.refreshing`
lets mutation controls wait for current-state rereads while retaining current
content. `company-onboarding/public.js` exposes its existing CompanyProfileForm
with additive active mode; image upload, rich text, error association, validation
and unsaved changes remain in their original owners. CompanyProfileForm locks
text inputs while saving and tracks logo/banner requests through the optional
CompanyImageField upload-state callback. Pending uploads block submission and
participate in the existing departure guard; successful upload remains dirty
until profile save, failed upload releases its pending lock, and unmounted image
fields ignore late responses. Default onboarding and
Recruiter callers preserve their behavior.

Verification owners: `test/company-manager-workspace.test.js` and
`test/company-manager-home.test.js`, included by
`test:company-manager` in the common `verify:agent` gate. HTTP API semantics are
recorded in the V1–V4 and Recruiter API contracts; project status records evidence.

## V18 Admin control desk

- `features/company-registration-review/` remains canonical for review overview,
  list and snapshot decision. Overview now reads server summary independently;
  list uses server search, filters, stable sort and pagination.
- `features/admin-management/` owns Admin accounts/current Companies/Recruiters,
  immutable category creation, announcements/inbox and statistics presentation.
  `public.js` is its explicit interface for Admin notification bell and shared
  Admin resource/presentation used by review screens; it does not
  introduce a second data cache or another hook layer.
- Admin–Company support UI, API module, pages, routes, menu items, form schema,
  notification links and socket subscriptions were removed on 2026-11-29.
  The Manager notification inbox remains; Application chat owners are unchanged.
- Existing `platform-admin.api.js`, `notification.api.js`, `category.api.js`
  own transport. Layouts only compose navigation and feature widgets, never call
  resource APIs. `useAdminResource` wraps canonical useResource with
  focus/CONNECT/Notification HTTP rereads and cleanup.
- `utils/constant.js` owns NOTIFICATION_TYPE and
  the local NOTIFICATION_READ_EVENT, which refreshes the bell after read mutation.
  Candidate notification utility reexports its former vocabulary for compatibility;
  Candidate/Recruiter inbox owners retain their presentation/navigation behavior.
- `validation/admin-communication.schema.js` owns actual form schemas and is
  reexported through `@/validation`; existing ConfirmDialog and CompanyProfileCard
  are consumed through their existing facade/presentation mode.
- Candidate Application status presentation metadata lives in
  `features/candidate-dashboard/application-status-style.js`; badge/list consumers
  share it. The component exports only a React component for Fast Refresh.

- Admin presentation labels, count formatting and chart series metadata are owned
  by `features/admin-management/admin-presentation.js`. `AdminUi.jsx` owns common
  Admin tables/toolbars/pagination/status and `AdminMetricCard.jsx` owns KPI cards.
- `components/ui/chart.jsx` is the shadcn/ui Recharts primitive (license in
  `frontend/THIRD_PARTY_NOTICES.md`), using the existing `lib/utils` cn owner.
  `AdminStatisticsCharts.jsx` composes six current-state breakdowns; the statistics
  feature lazy-loads it so chart code is separate from the main bundle. No second
  statistics API or store is introduced.
- `test/admin-control-desk.test.js` covers real chart rendering, accessible counts,
  zero/unresolved states and loading/error honesty. `yarn test:admin-ui` is included
  in `yarn verify:agent` alongside the support-retirement regression checks.

- `AdminTerminateAccount.jsx` owns the shared list/detail termination action,
  Candidate/resolved Recruiter visibility, identity confirmation, submit lock and
  HTTP reread after success or possible post-commit failure. Manager links to
  Company management. Admin transport exposes terminate only; Company termination
  uses `/companies/:companyId/terminate`, preserving the stored LOCKED enum.

- `AdminDetailLink.jsx` owns the matching Eye detail link for Admin account/Company
  table actions. `AdminTerminateCompany.jsx` owns the shared Company list/detail
  confirmation, Company+Manager eligibility, submit lock, feedback and HTTP reread.
  Both lists keep aligned action slots; read and destructive actions have distinct
  labeled icon buttons and keyboard focus. No transport or Backend change here.
