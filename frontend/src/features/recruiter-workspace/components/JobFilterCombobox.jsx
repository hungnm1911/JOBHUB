import { BriefcaseBusiness, Check, ChevronDown, LoaderCircle, Search, X } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { getRecruiterJobApi, listRecruiterJobsApi } from '@/apis/recruiter-job.api'
import useAnchoredPanel from '@/components/ui/useAnchoredPanel'
import { cn } from '@/lib/utils'
import { JOB_STATUS } from '@/utils/constant'

import { useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { JOB_STAGE_THEME } from '../status-styles'
import { JOB_LIST_SCOPE, JOB_STATUS_LABEL, getEffectiveJobStatus } from '../utils'

const PAGE_LIMIT = 25

// Never-published Jobs cannot have Applications, so omit them from Application filtering.
function canHoldApplications(job) {
  return job?.status !== JOB_STATUS.DRAFT && job?.status !== JOB_STATUS.PENDING_APPROVAL
}

const loadSelectedJobOrNull = (jobId) =>
  jobId ? getRecruiterJobApi(jobId).then((res) => res?.job ?? res).catch(() => null) : Promise.resolve(null)

function JobFilterCombobox({ value = '', onChange, fallbackJobs = [], className }) {
  const containerRef = useRef(null)
  const panelRef = useRef(null)
  const triggerRef = useRef(null)
  const inputRef = useRef(null)
  const listboxId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query.trim())
  const resolvePanelWidth = useCallback((anchorRect) => {
    const minimum = window.innerWidth >= 640 ? 384 : 288
    return Math.max(anchorRect.width, minimum)
  }, [])
  const panelBox = useAnchoredPanel({
    open,
    anchorRef: containerRef,
    preferredMaxHeight: 360,
    resolveWidth: resolvePanelWidth,
  })

  const searchParams = useMemo(
    () => ({
      scope: JOB_LIST_SCOPE.MY_TEAM,
      sort: '-createdAt',
      limit: PAGE_LIMIT,
      ...(debouncedQuery ? { q: debouncedQuery } : {}),
    }),
    [debouncedQuery],
  )

  const { data, loading, refreshing } = useResource(listRecruiterJobsApi, searchParams)

  const options = useMemo(() => {
    const byId = new Map()
    for (const job of data?.jobs ?? []) {
      if (job?.id && canHoldApplications(job)) {
        byId.set(job.id, {
          id: job.id,
          title: job.title || 'Chưa đặt tiêu đề',
          status: getEffectiveJobStatus(job),
        })
      }
    }
    if (!debouncedQuery) {
      for (const fallback of fallbackJobs) {
        if (fallback?.id && !byId.has(fallback.id) && canHoldApplications(fallback)) {
          byId.set(fallback.id, {
            id: fallback.id,
            title: fallback.title || 'Job liên quan',
            status: getEffectiveJobStatus(fallback),
          })
        }
      }
    }
    return [...byId.values()]
  }, [data?.jobs, debouncedQuery, fallbackJobs])

  const knownSelected = useMemo(() => {
    if (!value) return null
    const fromOptions = options.find((item) => item.id === value)
    if (fromOptions) return fromOptions
    const fromFallback = fallbackJobs.find((item) => item.id === value)
    if (fromFallback) {
      return {
        id: fromFallback.id,
        title: fromFallback.title || 'Job đang lọc',
        status: getEffectiveJobStatus(fromFallback),
      }
    }
    return null
  }, [value, options, fallbackJobs])

  // Deep-linked `?jobId=` outside the initial 25 rows resolves its title on demand.
  const fetchedSelected = useResource(loadSelectedJobOrNull, value && !knownSelected ? value : '')
  const selectedJob =
    knownSelected ??
    (fetchedSelected.data?.id
      ? {
          id: fetchedSelected.data.id,
          title: fetchedSelected.data.title || 'Job đang lọc',
          status: getEffectiveJobStatus(fetchedSelected.data),
        }
      : null)

  useEffect(() => {
    if (!open) return undefined

    const closeOnOutsidePointer = (event) => {
      if (
        !containerRef.current?.contains(event.target) &&
        !panelRef.current?.contains(event.target)
      ) {
        setOpen(false)
        setQuery('')
      }
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        setQuery('')
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  useEffect(() => {
    if (open && panelBox) inputRef.current?.focus()
  }, [open, panelBox])

  const selectJob = (nextId, nextTitle = '') => {
    onChange(nextId, nextTitle)
    setOpen(false)
    setQuery('')
  }

  const totalServerJobs = data?.pagination?.total ?? 0
  const isSearching = loading || refreshing || query.trim() !== debouncedQuery

  return (
    <div className={cn('relative flex min-w-0 items-center gap-1', className)} ref={containerRef}>
      <button
        aria-controls={open ? listboxId : undefined}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Lọc theo Job"
        className={cn(
          'flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm shadow-2xs transition-all outline-none',
          'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40',
          value
            ? 'border-primary/45 bg-primary/8 font-semibold text-primary hover:bg-primary/12'
            : 'border-input bg-secondary/50 text-foreground hover:bg-secondary/80',
          open && 'border-primary/60 bg-background ring-2 ring-primary/15',
        )}
        onClick={() => {
          setOpen((current) => {
            if (current) setQuery('')
            return !current
          })
        }}
        ref={triggerRef}
        title={selectedJob?.title ?? 'Lọc theo Job'}
        type="button"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <BriefcaseBusiness
            aria-hidden="true"
            className={cn('size-4 shrink-0', value ? 'text-primary' : 'text-muted-foreground')}
          />
          <span className={cn('truncate', !value && 'text-muted-foreground')}>
            {value ? (selectedJob?.title ?? 'Đang tải tên Job…') : 'Lọc theo Job'}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none',
            open && 'rotate-180 text-primary',
          )}
        />
      </button>

      {value && (
        <button
          aria-label="Bỏ lọc Job"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/8 text-primary transition-colors outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => selectJob('')}
          title="Bỏ lọc Job"
          type="button"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      )}

      {open && panelBox
        ? createPortal(
        <div
          className="pointer-events-auto fixed z-[70] flex flex-col overflow-hidden rounded-xl border bg-popover p-2 text-popover-foreground shadow-lg ring-1 ring-border/40"
          id={listboxId}
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
          ref={panelRef}
          role="listbox"
          style={{
            top: panelBox.top,
            bottom: panelBox.bottom,
            left: panelBox.left,
            width: panelBox.width,
            maxHeight: panelBox.maxHeight,
          }}
        >
          <div className="mb-1.5 shrink-0">
            <div className="flex h-9 items-center gap-2 rounded-lg border bg-secondary/40 px-2.5 focus-within:border-ring focus-within:bg-background">
              {isSearching ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-3.5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
                />
              ) : (
                <Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
              )}
              <input
                aria-label="Tìm tên Job trên máy chủ"
                className="w-full min-w-0 bg-transparent text-xs outline-none placeholder:text-muted-foreground sm:text-sm"
                maxLength={200}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && options.length > 0) {
                      event.preventDefault()
                      selectJob(options[0].id, options[0].title)
                    }
                }}
                placeholder="Gõ tên Job để tìm nhanh..."
                ref={inputRef}
                type="search"
                value={query}
              />
            </div>
          </div>

          <ul
            className="min-h-0 space-y-0.5 overflow-y-auto overscroll-contain"
            style={{ maxHeight: Math.max(120, panelBox.maxHeight - 64) }}
          >
            {!query.trim() && (
              <li>
                <button
                  aria-selected={!value}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors outline-none sm:text-sm',
                    !value
                      ? 'bg-primary/10 font-semibold text-primary'
                      : 'text-foreground hover:bg-secondary/80 focus-visible:bg-secondary/80',
                  )}
                  onClick={() => selectJob('')}
                  role="option"
                  type="button"
                >
                  <span>Tất cả Job</span>
                  {!value && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
                </button>
              </li>
            )}

            {options.length === 0 && !isSearching ? (
              <li className="px-3 py-5 text-center text-xs text-muted-foreground">
                {query.trim()
                  ? `Không tìm thấy Job nào khớp “${query.trim()}”.`
                  : 'Chưa có Job đã đăng tuyển nào trong đội của bạn.'}
              </li>
            ) : (
              options.map((job) => {
                const isSelected = job.id === value
                const dotClass = JOB_STAGE_THEME[job.status]?.dot ?? 'bg-slate-400'
                return (
                  <li key={job.id}>
                    <button
                      aria-selected={isSelected}
                      className={cn(
                        'flex w-full items-start justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors outline-none',
                        isSelected
                          ? 'bg-primary/10 text-primary'
                          : 'text-foreground hover:bg-secondary/80 focus-visible:bg-secondary/80',
                      )}
                      onClick={() => selectJob(job.id, job.title)}
                      role="option"
                      type="button"
                    >
                      <span className="min-w-0 flex-1">
                        <span className={cn('line-clamp-2 text-xs sm:text-sm', isSelected ? 'font-semibold' : 'font-medium')}>
                          {job.title}
                        </span>
                        {job.status && (
                          <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span aria-hidden="true" className={cn('size-1.5 rounded-full', dotClass)} />
                            {JOB_STATUS_LABEL[job.status] ?? job.status}
                          </span>
                        )}
                      </span>
                      {isSelected && <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />}
                    </button>
                  </li>
                )
              })
            )}
          </ul>

          {totalServerJobs > PAGE_LIMIT && !query.trim() && (
            <p className="mt-1.5 shrink-0 border-t px-2 pt-2 text-[11px] text-muted-foreground">
              Hiển thị các Job gần nhất — gõ từ khóa để tìm trong toàn bộ danh sách Job.
            </p>
          )}
        </div>,
        document.body,
      )
        : null}
    </div>
  )
}

export default JobFilterCombobox
