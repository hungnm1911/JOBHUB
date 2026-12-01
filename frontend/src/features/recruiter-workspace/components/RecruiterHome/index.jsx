import {
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  ClipboardList,
  MailCheck,
  MapPin,
  Plus,
  Sparkles,
  UserSearch,
} from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'

import { listExperienceLevelsApi } from '@/apis/experience-level.api'
import { listProvincesApi } from '@/apis/location.api'
import { listOwnNotificationsApi } from '@/apis/notification.api'
import { listMyApplicationsApi } from '@/apis/recruiter-application.api'
import { listRecruiterJobsApi } from '@/apis/recruiter-job.api'
import { ErrorState, ListSkeleton, Pager, StateMessage } from '@/components/common/ListStates'
import { BentoCard, BentoGrid } from '@/components/ui/bento-grid'
import { Button } from '@/components/ui/button'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { selectAuthenticatedUser, selectMembership } from '@/features/authentication/slice'
import { EMPLOYMENT_TYPE_LABEL, formatSalary, formatWorkModes } from '@/features/job-discovery/public'
import { subscribeRealtimeEvent } from '@/socket/realtime-subscriptions'
import { useAppSelector } from '@/store/hooks'
import { JOB_STATUS, REALTIME_EVENT, SOCKET_LIFECYCLE_EVENT } from '@/utils/constant'

import useDistrictNames from '../../hooks/useDistrictNames'
import useListSearch, { toListQuery, useDebouncedValue } from '../../hooks/useListSearch'
import useResource from '../../hooks/useResource'
import { JOB_STAGE_THEME } from '../../status-styles'
import { JOB_LIST_SCOPE, JOB_ROLE, formatDay, formatMoment, getEffectiveJobStatus } from '../../utils'
import ApplicationStatusLabel from '../ApplicationStatusLabel'
import { JobRoleChip, JobStatusLabel } from '../JobStatusBadge'
import { Avatar, FilterBar, SearchInput } from '../Panel'

const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Tạo mới nhất' },
  { value: 'applicationDeadline', label: 'Hạn nhận gần nhất' },
  { value: 'title', label: 'Tiêu đề A–Z' },
]
const SCOPE_OPTIONS = [
  { value: JOB_LIST_SCOPE.COMPANY_PUBLISHED, label: 'Toàn công ty' },
  { value: JOB_LIST_SCOPE.MY_TEAM, label: 'Tôi tham gia' },
]
const SEARCH_SPEC = Object.freeze({
  q: 'text',
  scope: SCOPE_OPTIONS.map((option) => option.value),
  sort: SORT_OPTIONS.map((option) => option.value),
})
const RECENT_APPLICATIONS_QUERY = Object.freeze({ page: 1, limit: 3, sort: '-updatedAt' })
const RECENT_NOTIFICATIONS_QUERY = Object.freeze({ page: 1, limit: 3, sort: '-createdAt' })

const SOURCING_PREVIEW_SKILLS = Object.freeze([
  { label: 'React / Next.js', tone: 'border-sky-200 bg-sky-50 text-sky-800' },
  { label: 'Node.js', tone: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  { label: 'TypeScript', tone: 'border-indigo-200 bg-indigo-50 text-indigo-800' },
  { label: 'UI/UX Design', tone: 'border-violet-200 bg-violet-50 text-violet-800' },
  { label: 'Product Manager', tone: 'border-amber-200 bg-amber-50 text-amber-900' },
  { label: 'QA Automation', tone: 'border-teal-200 bg-teal-50 text-teal-800' },
])

function HomeJobCard({ job, membershipId, isTeamScope = false, location, experience }) {
  const role = job.primaryRecruiterCompanyMemberId === membershipId
    ? JOB_ROLE.PRIMARY
    : isTeamScope || job.supportingRecruiterCompanyMemberIds?.includes(membershipId)
      ? JOB_ROLE.SUPPORTING
      : JOB_ROLE.NONE
  const effectiveStatus = getEffectiveJobStatus(job)
  const accent = JOB_STAGE_THEME[effectiveStatus]?.accent ?? 'border-l-slate-300'
  const path = `/recruiter/jobs/${job.id}`
  const metaItems = [EMPLOYMENT_TYPE_LABEL[job.employmentType], experience].filter(Boolean)

  return (
    <li className={`flex flex-col justify-between rounded-xl border border-l-[3px] bg-card p-5 transition-all hover:border-primary/40 hover:shadow-xs ${accent}`}>
      <div className="min-w-0 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <Link
            className="rounded-sm text-base font-semibold tracking-tight break-words outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
            to={path}
          >
            {job.title || 'Chưa đặt tiêu đề'}
          </Link>
          <div className="flex flex-wrap items-center gap-1.5">
            {role !== JOB_ROLE.NONE && <JobRoleChip role={role} />}
            <JobStatusLabel status={effectiveStatus} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-primary/75" />
            <span>{[location, formatWorkModes(job.workModes)].filter(Boolean).join(' · ') || 'Chưa có địa điểm'}</span>
          </span>
          {metaItems.length > 0 && <span>{metaItems.join(' · ')}</span>}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {job.salary && (
            <p className="rounded-md border border-emerald-200/80 bg-emerald-50/80 px-2 py-0.5 text-xs font-semibold text-emerald-800">
              {formatSalary(job.salary)}
            </p>
          )}
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarClock aria-hidden="true" className="size-3.5 shrink-0 text-amber-600" />
            Hạn nhận hồ sơ: {formatDay(job.applicationDeadline) || 'Chưa đặt'}
          </p>
        </div>
        {role === JOB_ROLE.NONE && (
          <span className="text-xs text-muted-foreground">Bạn chưa tham gia đội tuyển dụng</span>
        )}
      </div>
    </li>
  )
}

function ApplicationsBentoBackground({ resource }) {
  if (resource.loading) {
    return (
      <div className="bg-linear-to-br from-primary/[0.08] via-sky-500/[0.04] to-transparent p-4">
        <ListSkeleton label="Đang tải hồ sơ mới cập nhật" rows={2} />
      </div>
    )
  }
  if (resource.error) {
    return (
      <div className="bg-linear-to-br from-primary/[0.08] via-sky-500/[0.04] to-transparent px-4 py-2">
        <ErrorState className="py-4" error={resource.error} onRetry={resource.reload} />
      </div>
    )
  }
  if (!resource.data.applications.length) {
    return (
      <div className="flex h-full items-center bg-linear-to-br from-primary/[0.08] via-sky-500/[0.04] to-transparent px-5 py-6">
        <p className="rounded-xl border border-dashed border-primary/25 bg-card/80 px-4 py-3 text-sm text-muted-foreground">
          Hiện chưa có hồ sơ nào được giao cho bạn.
        </p>
      </div>
    )
  }

  return (
    <div className="h-full bg-linear-to-br from-primary/[0.09] via-sky-500/[0.04] to-transparent p-4">
      <ul aria-label="Hồ sơ mới cập nhật" className="space-y-2">
        {resource.data.applications.map((application) => (
          <li key={application.id}>
            <Link
              className="flex items-center gap-3 rounded-xl border border-border/80 bg-card/95 px-3.5 py-2.5 shadow-2xs transition-all outline-none hover:border-primary/45 hover:shadow-xs focus-visible:ring-2 focus-visible:ring-ring"
              to={`/recruiter/my-applications/${application.id}`}
            >
              <Avatar className="size-8" person={application.candidate} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {application.candidate?.fullName || 'Ứng viên'}
                </span>
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                  {application.job?.title && <span className="truncate">{application.job.title}</span>}
                  {!application.isActiveWorkload && <span>· Hồ sơ đã kết thúc · Xem lại</span>}
                </span>
              </span>
              <ApplicationStatusLabel status={application.status} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ManagedJobsBentoBackground() {
  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-linear-to-br from-emerald-500/[0.09] via-teal-500/[0.05] to-transparent p-5">
      <div className="flex flex-wrap gap-1.5" aria-hidden="true">
        <JobStatusLabel status={JOB_STATUS.DRAFT} />
        <JobStatusLabel status={JOB_STATUS.PENDING_APPROVAL} />
        <JobStatusLabel status={JOB_STATUS.PUBLISHED} />
      </div>
      <div className="mt-4 rounded-xl border border-emerald-200/80 bg-card/90 p-3 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-emerald-900">Quy trình đăng tuyển</span>
          <Sparkles aria-hidden="true" className="size-3.5 text-emerald-600" />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Soạn nháp → Gửi duyệt → Quản lý đội & Kanban
        </p>
      </div>
    </div>
  )
}

function SourcingBentoBackground() {
  return (
    <div className="relative flex h-full flex-col justify-center overflow-hidden bg-linear-to-br from-violet-500/[0.1] via-indigo-500/[0.05] to-transparent p-5">
      <div aria-hidden="true" className="flex flex-wrap gap-1.5">
        {SOURCING_PREVIEW_SKILLS.map((skill) => (
          <span
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold shadow-2xs transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none ${skill.tone}`}
            key={skill.label}
          >
            {skill.label}
          </span>
        ))}
      </div>
    </div>
  )
}

function NotificationsBentoBackground({ resource }) {
  if (resource.loading) {
    return (
      <div className="h-full bg-linear-to-br from-amber-500/[0.09] via-orange-500/[0.04] to-transparent p-4">
        <ListSkeleton label="Đang tải thông báo gần đây" rows={2} />
      </div>
    )
  }
  if (resource.error) {
    return (
      <div className="h-full bg-linear-to-br from-amber-500/[0.09] via-orange-500/[0.04] to-transparent px-4 py-2">
        <ErrorState className="py-4" error={resource.error} onRetry={resource.reload} />
      </div>
    )
  }
  if (!resource.data.notifications.length) {
    return (
      <div className="flex h-full items-center bg-linear-to-br from-amber-500/[0.09] via-orange-500/[0.04] to-transparent px-5 py-6">
        <p className="rounded-xl border border-dashed border-amber-300/60 bg-card/80 px-4 py-3 text-sm text-muted-foreground">
          Chưa có thông báo.
        </p>
      </div>
    )
  }

  return (
    <div className="h-full bg-linear-to-br from-amber-500/[0.09] via-orange-500/[0.04] to-transparent p-4">
      <ul aria-label="Thông báo gần đây" className="space-y-2">
        {resource.data.notifications.map((notification) => (
          <li
            className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-card/95 px-3.5 py-2.5 shadow-2xs"
            key={notification.id ?? notification._id}
          >
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <Bell aria-hidden="true" className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-sm font-medium break-words text-foreground">{notification.content}</p>
              <time className="block text-xs text-muted-foreground tabular-nums" dateTime={notification.createdAt}>
                {formatMoment(notification.createdAt)}
              </time>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RecruiterHome() {
  const membership = useAppSelector(selectMembership)
  const user = useAppSelector(selectAuthenticatedUser)
  const { search, setFilters, setPage, reset } = useListSearch(SEARCH_SPEC)
  const q = useDebouncedValue(search.q)
  // Both scopes on Home are published Jobs; effective expiry is displayed, never filtered after paging.
  const query = useMemo(() => ({ ...toListQuery({ ...search, q }, 6), status: JOB_STATUS.PUBLISHED }), [search, q])
  const jobs = useResource(listRecruiterJobsApi, query)
  const applications = useResource(listMyApplicationsApi, RECENT_APPLICATIONS_QUERY)
  const notifications = useResource(listOwnNotificationsApi, RECENT_NOTIFICATIONS_QUERY)
  const provinces = useResource(listProvincesApi)
  const experienceLevels = useResource(listExperienceLevelsApi)
  const items = jobs.data?.jobs ?? []
  const districts = useDistrictNames(items.map((job) => job.location?.provinceCode).filter(Boolean))
  const reloadJobs = jobs.reload
  const reloadApplications = applications.reload
  const reloadNotifications = notifications.reload

  useEffect(() => {
    const offNotification = subscribeRealtimeEvent(REALTIME_EVENT.NOTIFICATION, () => {
      reloadApplications()
      reloadNotifications()
    })
    const offConnect = subscribeRealtimeEvent(SOCKET_LIFECYCLE_EVENT.CONNECT, () => {
      reloadJobs()
      reloadApplications()
      reloadNotifications()
    })
    return () => { offNotification(); offConnect() }
  }, [reloadJobs, reloadApplications, reloadNotifications])

  let jobList
  if (jobs.loading) {
    jobList = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <ListSkeleton label="Đang tải Job đã công bố" rows={3} />
      </div>
    )
  } else if (jobs.error) {
    jobList = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <ErrorState error={jobs.error} onRetry={jobs.reload} />
      </div>
    )
  } else if (!items.length) {
    jobList = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <StateMessage
          action={
            (search.q || search.scope !== JOB_LIST_SCOPE.COMPANY_PUBLISHED || search.page > 1) && (
              <Button onClick={reset} size="sm" type="button" variant="outline">
                Xóa bộ lọc
              </Button>
            )
          }
          description={
            search.q
              ? 'Thử tiêu đề khác hoặc thay đổi phạm vi tìm kiếm.'
              : 'Các Job đã công bố trong phạm vi này sẽ xuất hiện ở đây.'
          }
          icon={BriefcaseBusiness}
          title="Chưa có Job phù hợp"
        />
      </div>
    )
  } else {
    jobList = (
      <div className="space-y-4">
        <ul aria-label="Job đã công bố" className="grid gap-3.5 md:grid-cols-2">
          {items.map((job) => {
            const location = job.location
            const locationLabel = [
              districts[location?.provinceCode]?.[location?.districtCode],
              provinces.data?.provinces?.find((province) => province.code === location?.provinceCode)?.name,
            ]
              .filter(Boolean)
              .join(', ')
            return (
              <HomeJobCard
                experience={
                  experienceLevels.data?.experienceLevels?.find((level) => level.id === job.experienceLevelId)?.name
                }
                isTeamScope={search.scope === JOB_LIST_SCOPE.MY_TEAM}
                job={job}
                key={job.id}
                location={locationLabel}
                membershipId={membership?.id}
              />
            )
          })}
        </ul>
        <div className="overflow-hidden rounded-xl border bg-card [&>div]:border-t-0">
          <Pager onPageChange={setPage} pagination={jobs.data.pagination} unit="Job" />
        </div>
      </div>
    )
  }

  const workloadCount =
    applications.error || applications.loading ? '—' : applications.data.currentWorkloadCount

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <section
        aria-labelledby="recruiter-home-heading"
        className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-primary/15 bg-linear-to-br from-primary/[0.09] via-sky-500/[0.04] to-card p-5 sm:p-6"
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl" id="recruiter-home-heading">
            Tổng quan tuyển dụng
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {user?.fullName ? `${user.fullName} · ` : ''}Không gian điều phối Job, hồ sơ ứng viên và thông báo của bạn
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild className="bg-card/85" variant="outline">
            <Link to="/recruiter/invitations">
              <MailCheck aria-hidden="true" className="size-4 text-indigo-600" />
              Lời mời đã gửi
            </Link>
          </Button>
          <Button asChild className="bg-card/85" variant="outline">
            <Link to="/recruiter/candidates">
              <UserSearch aria-hidden="true" className="size-4 text-violet-600" />
              Săn ứng viên
            </Link>
          </Button>
          <Button asChild>
            <Link to="/recruiter/jobs/new">
              <Plus aria-hidden="true" className="size-4" />
              Tạo job mới
            </Link>
          </Button>
        </div>
      </section>

      <BentoGrid
        aria-label=" Bàn làm việc nhanh"
        className="auto-rows-auto grid-cols-1 gap-4 lg:grid-cols-3"
      >
        <BentoCard
          Icon={ClipboardList}
          background={<ApplicationsBentoBackground resource={applications} />}
          className="col-span-1 lg:col-span-2"
          cta="Xem hồ sơ của tôi"
          description={
            <p aria-live="polite">
              <span className="mr-1.5 text-base font-bold text-primary tabular-nums">{workloadCount}</span>{' '}
              hồ sơ bạn đang xử lý · Gồm cả hồ sơ trong Job đã đóng hoặc hết hạn
            </p>
          }
          href="/recruiter/my-applications"
          iconClassName="text-primary"
          name="Hồ sơ mới cập nhật"
        />

        <BentoCard
          Icon={BriefcaseBusiness}
          background={<ManagedJobsBentoBackground />}
          className="col-span-1"
          cta="Mở Job phụ trách chính"
          description="Quản lý bản nháp, gửi Quản lý công ty duyệt, điều phối đội và phân công ứng viên."
          href="/recruiter/jobs"
          iconClassName="text-emerald-600"
          name="Job phụ trách chính"
        />

        <BentoCard
          Icon={UserSearch}
          background={<SourcingBentoBackground />}
          className="col-span-1"
          cta="Bắt đầu săn ứng viên"
          description="Tìm kiếm CV công khai theo kỹ năng, cấp bậc, địa điểm và gửi lời mời trực tiếp."
          href="/recruiter/candidates"
          iconClassName="text-violet-600"
          name="Săn ứng viên"
        />

        <BentoCard
          Icon={Bell}
          background={<NotificationsBentoBackground resource={notifications} />}
          className="col-span-1 lg:col-span-2"
          cta="Xem tất cả thông báo"
          description="Theo dõi phản hồi lời mời, lịch phỏng vấn và tin nhắn mới từ ứng viên."
          href="/recruiter/notifications"
          iconClassName="text-amber-600"
          name="Thông báo gần đây"
        />
      </BentoGrid>

      <section aria-labelledby="home-jobs-heading" className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight" id="home-jobs-heading">
            Job đã công bố của công ty
          </h2>
          {!jobs.loading && !jobs.error && (
            <span
              aria-live="polite"
              className="rounded-full border border-primary/20 bg-primary/8 px-3 py-0.5 text-xs font-semibold text-primary tabular-nums"
            >
              {jobs.data.pagination.total} Job
            </span>
          )}
        </div>
        <FilterBar>
          <SearchInput label="Tìm theo tiêu đề Job" onChange={(value) => setFilters({ q: value })} value={search.q} />
          <div className="grid gap-2.5 sm:grid-cols-2 lg:flex">
            <SelectDropdown
              ariaLabel="Phạm vi Job"
              className="lg:w-40"
              onChange={(scope) => setFilters({ scope })}
              options={SCOPE_OPTIONS}
              value={search.scope}
            />
            <SelectDropdown
              ariaLabel="Sắp xếp Job"
              className="lg:w-44"
              onChange={(sort) => setFilters({ sort })}
              options={SORT_OPTIONS}
              value={search.sort}
            />
          </div>
        </FilterBar>
        {jobList}
      </section>
    </div>
  )
}

export default RecruiterHome
