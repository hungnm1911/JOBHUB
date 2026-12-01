import {
  ChevronDown,
  Lock,
  MailCheck,
  Search,
  SearchX,
  SlidersHorizontal,
  Sparkles,
  UserSearch,
  X,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { listSearchCandidateCvsApi } from '@/apis/recruiter-sourcing.api'
import { ErrorState, Pager, StateMessage } from '@/components/common/ListStates'
import { BlurFade } from '@/components/ui/blur-fade'
import { BorderBeam } from '@/components/ui/border-beam'
import { Button } from '@/components/ui/button'
import { MagicCard } from '@/components/ui/magic-card'
import { NumberTicker } from '@/components/ui/number-ticker'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import useCvCatalogOptions from '@/features/candidate-cvs/hooks/useCvCatalogOptions'
import {
  EMPLOYMENT_TYPE_LABEL,
  EXPERIENCE_LEVEL_LABEL,
  WORK_MODE_LABEL,
} from '@/features/job-discovery/utils'
import { cn } from '@/lib/utils'

import { toCvSummary } from '../candidate-cv-summary'
import {
  SORT,
  readCandidateSearch,
  toCandidateSearchParams,
  toCandidateSearchQuery,
} from '../candidate-search'
import useDistrictNames from '../hooks/useDistrictNames'
import usePositionsByField from '../hooks/usePositionsByField'
import useResource from '../hooks/useResource'
import CandidateCvCard from './CandidateCvCard'
import CandidateFilters from './CandidateFilters'
import InviteDialog from './InviteDialog'
import RecruiterPageHeader from './RecruiterPageHeader'
import ScrollFade from './ScrollFade'
import SentInvitationsList from './SentInvitationsList'

const SOURCING_TABS = Object.freeze([
  { key: 'search', label: 'Tìm kiếm CV', icon: Search },
  { key: 'invitations', label: 'Lời mời đã gửi', icon: MailCheck },
])

const SORT_OPTIONS = [
  { value: SORT.NEWEST, label: 'Mới cập nhật' },
  { value: SORT.OLDEST, label: 'Cập nhật cũ nhất' },
]

const SUGGESTED_SKILLS = ['React', 'Node.js', 'TypeScript', 'Java', 'Python', 'UI/UX', 'Tester']

const loadCvs = (query) => listSearchCandidateCvsApi(new URLSearchParams(query))

function KeywordBar({ keyword, onSearch }) {
  return (
    <MagicCard className="p-4 shadow-2xs sm:p-5">
      <BorderBeam duration={8} size={72} />
      <form
        aria-label="Tìm CV theo kỹ năng"
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          onSearch(new FormData(event.currentTarget).get('keyword').trim())
        }}
        role="search"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-input bg-secondary/45 px-3.5 transition-colors hover:bg-secondary/75 focus-within:border-ring focus-within:bg-background focus-within:ring-2 focus-within:ring-ring/40">
            <Search aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span className="sr-only">Kỹ năng cần tìm</span>
            <input
              className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              defaultValue={keyword}
              maxLength={200}
              name="keyword"
              placeholder="Nhập kỹ năng cần tìm (ví dụ: React, Node.js, Tester)..."
              type="search"
            />
          </label>
          <ShimmerButton className="h-11 px-5" type="submit">
            <Search aria-hidden="true" className="size-4" />
            Tìm kiếm
          </ShimmerButton>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
            <Sparkles aria-hidden="true" className="size-3.5 text-violet-600" />
            Gợi ý nhanh:
          </span>
          {SUGGESTED_SKILLS.map((skill) => {
            const isActive = keyword.toLowerCase() === skill.toLowerCase()
            return (
              <button
                aria-pressed={isActive}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'border-violet-300 bg-violet-100 text-violet-900'
                    : 'border-border bg-secondary/60 text-muted-foreground hover:border-primary/35 hover:bg-primary/8 hover:text-primary',
                )}
                key={skill}
                onClick={() => onSearch(isActive ? '' : skill)}
                type="button"
              >
                {skill}
              </button>
            )
          })}
        </div>
      </form>
    </MagicCard>
  )
}

// One removable chip per active condition.
function toActiveFilters(search, names) {
  const without = (field, value) => ({ [field]: search[field].filter((item) => item !== value) })
  const branches = (field, nameOf) =>
    search[field].map((branch) => ({
      key: `${field}-${branch.id}`,
      label: `${nameOf(branch.id) ?? 'Đã chọn'}${branch.childIds.length ? ` (${branch.childIds.length})` : ''}`,
      patch: { [field]: search[field].filter((item) => item.id !== branch.id) },
    }))
  const values = (field, nameOf) =>
    search[field].map((value) => ({
      key: `${field}-${value}`,
      label: nameOf(value) ?? value,
      patch: without(field, value),
    }))

  return [
    ...(search.keyword
      ? [{ key: 'keyword', label: `Từ khóa: ${search.keyword}`, patch: { keyword: '' } }]
      : []),
    ...branches('categories', (id) => names.categories.get(id)),
    ...values('experienceLevelIds', (id) => names.experience.get(id)),
    ...values('skillTags', (skill) => skill),
    ...branches('locations', (code) => names.provinces.get(code)),
    ...values('employmentTypes', (value) => EMPLOYMENT_TYPE_LABEL[value]),
    ...values('workModes', (value) => WORK_MODE_LABEL[value]),
  ]
}

function ActiveFilters({ filters, onRemove, onReset }) {
  if (!filters.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul aria-label="Điều kiện đang lọc" className="contents">
        {filters.map((filter) => (
          <li key={filter.key}>
            <button
              aria-label={`Bỏ điều kiện ${filter.label}`}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/8 pr-2.5 pl-3 text-xs font-medium text-primary outline-none hover:bg-primary/14 focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onRemove(filter.patch)}
              type="button"
            >
              {filter.label}
              <X aria-hidden="true" className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <Button onClick={onReset} size="sm" type="button" variant="ghost">
        Xóa tất cả
      </Button>
    </div>
  )
}

function ResultSkeleton() {
  return (
    <ul aria-busy="true" aria-label="Đang tìm CV" className="space-y-3" role="status">
      {Array.from({ length: 4 }, (_, index) => (
        <li className="flex gap-4 rounded-xl border bg-card p-5" key={index}>
          <div className="size-11 animate-pulse rounded-xl bg-secondary motion-reduce:animate-none" />
          <div className="flex-1 space-y-2.5">
            <div className="h-4 w-2/5 animate-pulse rounded bg-secondary motion-reduce:animate-none" />
            <div className="h-3 w-1/4 animate-pulse rounded bg-secondary motion-reduce:animate-none" />
            <div className="h-8 w-4/5 animate-pulse rounded bg-secondary motion-reduce:animate-none" />
          </div>
        </li>
      ))}
    </ul>
  )
}

function CandidateSearchView() {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = useMemo(() => readCandidateSearch(searchParams), [searchParams])
  const { data, loading, error, reload } = useResource(loadCvs, toCandidateSearchQuery(search))
  const catalogs = useCvCatalogOptions()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [inviting, setInviting] = useState(null)
  const cvs = data?.cvs ?? []
  const fieldIds = useMemo(() => catalogs.fields.map((field) => field.id), [catalogs.fields])
  const { positionsByField } = usePositionsByField(fieldIds)
  const districts = useDistrictNames(
    cvs.flatMap((cv) => cv.preferredLocations.map((location) => location.provinceCode)),
  )
  const experienceOptions = catalogs.experienceLevels.map((level) => ({
    value: level.id,
    label: EXPERIENCE_LEVEL_LABEL[level.code] ?? level.name,
  }))
  const names = {
    districts,
    provinces: new Map(catalogs.provinces.map((province) => [province.code, province.name])),
    categories: new Map(
      [...catalogs.fields, ...Object.values(positionsByField).flat()].map((item) => [
        item.id,
        item.name,
      ]),
    ),
    experience: new Map(experienceOptions.map((option) => [option.value, option.label])),
  }
  const activeFilters = toActiveFilters(search, names)
  const filterCount = activeFilters.length - (search.keyword ? 1 : 0)

  // Any filter change returns to page 1.
  const apply = useCallback(
    (patch) => setSearchParams(toCandidateSearchParams({ ...search, page: 1, ...patch })),
    [search, setSearchParams],
  )
  const reset = () => setSearchParams({})

  const hasAnyFilter = activeFilters.length > 0 || search.page > 1

  if (error?.status === 403) {
    return (
      <div className="rounded-xl border bg-card">
        <StateMessage
          description="Bạn cần đang là người phụ trách chính hoặc người hỗ trợ của ít nhất một Job để tìm ứng viên."
          icon={Lock}
          title="Chưa dùng được Tìm CV"
        />
      </div>
    )
  }

  let body
  if (loading) body = <ResultSkeleton />
  else if (error || cvs.length === 0) {
    body = (
      <div className="rounded-xl border bg-card">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <StateMessage
            action={
              hasAnyFilter ? (
                <Button onClick={reset} size="sm" type="button" variant="outline">
                  Xóa bộ lọc
                </Button>
              ) : null
            }
            description={
              hasAnyFilter
                ? 'Thử từ khóa kỹ năng khác hoặc bớt điều kiện lọc.'
                : 'Các CV được ứng viên cho phép tìm kiếm công khai sẽ xuất hiện tại đây.'
            }
            icon={hasAnyFilter ? SearchX : UserSearch}
            title="Không có CV phù hợp"
          />
        )}
      </div>
    )
  } else {
    const from = searchParams.size ? `?${searchParams}` : ''
    body = (
      <ul aria-label="Kết quả tìm CV" className="space-y-3">
        {cvs.map((cv) => (
          <CandidateCvCard
            cv={toCvSummary(cv, names)}
            from={from}
            key={cv.cvId}
            onInvite={setInviting}
          />
        ))}
      </ul>
    )
  }

  return (
    <div className="space-y-5">
      {/* Keyed by the URL keyword so removing its chip also clears the field. */}
      <KeywordBar
        key={search.keyword}
        keyword={search.keyword}
        onSearch={(keyword) => apply({ keyword })}
      />
      <div className="grid gap-5 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:items-start">
        <Button
          aria-controls="cv-filters"
          aria-expanded={filtersOpen}
          className="justify-between lg:hidden"
          onClick={() => setFiltersOpen((open) => !open)}
          type="button"
          variant="outline"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            Bộ lọc{filterCount > 0 ? ` (${filterCount})` : ''}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'size-4 transition-transform motion-reduce:transition-none',
              filtersOpen && 'rotate-180',
            )}
          />
        </Button>
        <CandidateFilters
          canReset={activeFilters.length > 0}
          catalogs={catalogs}
          className={cn('rounded-xl lg:block', !filtersOpen && 'hidden')}
          experienceOptions={experienceOptions}
          id="cv-filters"
          onApply={apply}
          onReset={reset}
          search={search}
        />
        <div className="min-w-0 space-y-3">
          <ActiveFilters filters={activeFilters} onRemove={apply} onReset={reset} />
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-2 shadow-2xs">
            <p className="text-sm font-medium text-muted-foreground tabular-nums" role="status">
              {data?.pagination ? (
                <>
                  Tìm thấy{' '}
                  <NumberTicker
                    className="font-bold text-foreground"
                    value={data.pagination.total}
                  />{' '}
                  CV phù hợp
                </>
              ) : (
                'Đang tải danh sách CV…'
              )}
            </p>
            <SelectDropdown
              ariaLabel="Sắp xếp"
              className="w-44"
              onChange={(sort) => apply({ sort })}
              options={SORT_OPTIONS}
              value={search.sort}
            />
          </div>
          {body}
          {data?.pagination?.totalPages > 1 && (
            <div className="rounded-xl border bg-card [&>div]:border-t-0">
              <Pager
                onPageChange={(page) => apply({ page })}
                pagination={data.pagination}
                unit="CV"
              />
            </div>
          )}
        </div>
      </div>
      {inviting && <InviteDialog cv={inviting} onClose={() => setInviting(null)} />}
    </div>
  )
}

function CandidateSearch() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'invitations' ? 'invitations' : 'search'

  const selectTab = (key) => {
    setSearchParams(key === 'invitations' ? { tab: 'invitations' } : {})
  }

  return (
    <div className="space-y-5">
      <BlurFade duration={0.3}>
        <RecruiterPageHeader
          breadcrumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Săn ứng viên' }]}
          description="Tìm kiếm CV công khai theo kỹ năng, lĩnh vực, kinh nghiệm và theo dõi toàn bộ lời mời ứng tuyển bạn đã gửi"
          leading={
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-violet-200/80 bg-violet-50 text-violet-700 shadow-2xs">
              <UserSearch aria-hidden="true" className="size-6" />
            </span>
          }
          title="Săn ứng viên"
        >
          <ScrollFade>
            <div aria-label="Mục săn ứng viên" className="flex min-w-max gap-1" role="tablist">
              {SOURCING_TABS.map((tab) => {
                const Icon = tab.icon
                const isSelected = tab.key === activeTab
                return (
                  <button
                    aria-controls="sourcing-tabpanel"
                    aria-selected={isSelected}
                    className={cn(
                      'inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:rounded-t-md focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? 'rounded-t-md border-primary bg-primary/10 font-semibold text-primary'
                        : 'border-transparent text-muted-foreground hover:rounded-t-md hover:bg-card/70 hover:text-foreground',
                    )}
                    id={`sourcing-tab-${tab.key}`}
                    key={tab.key}
                    onClick={() => selectTab(tab.key)}
                    role="tab"
                    tabIndex={isSelected ? 0 : -1}
                    type="button"
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </ScrollFade>
        </RecruiterPageHeader>
      </BlurFade>

      <div
        aria-labelledby={`sourcing-tab-${activeTab}`}
        id="sourcing-tabpanel"
        role="tabpanel"
        tabIndex={0}
      >
        {activeTab === 'invitations' ? <SentInvitationsList /> : <CandidateSearchView />}
      </div>
    </div>
  )
}

export default CandidateSearch
