import { ArrowUpRight, Bell, CircleX, LoaderCircle, RotateCw, SearchX } from 'lucide-react'

import { ListSkeleton, Pager, StateMessage } from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'
import { MagicCard } from '@/components/ui/magic-card'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import {
  formatRelativeTime,
  getNotificationTypeMeta,
} from '@/features/candidate-notifications/utils'
import { cn } from '@/lib/utils'

import {
  NOTIFICATION_SORT_OPTIONS,
  READ_STATE_OPTIONS,
  TYPE_OPTIONS,
  getRecruiterNotificationDestination,
} from '../notification-utils'
import { formatMoment } from '../utils'
import { FilterBar, SearchInput } from './Panel'

function NotificationFilterBar({ search, onSearchChange }) {
  return (
    <FilterBar className="space-y-3" stacked>
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <SearchInput
          label="Tìm trong nội dung thông báo"
          onChange={(keyword) => onSearchChange({ keyword })}
          placeholder="Tìm trong nội dung thông báo..."
          value={search.keyword}
        />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:flex lg:shrink-0">
          <SelectDropdown
            ariaLabel="Lọc theo loại thông báo"
            className="lg:w-56"
            onChange={(value) => onSearchChange({ type: value })}
            options={TYPE_OPTIONS}
            value={search.type}
          />
          <SelectDropdown
            ariaLabel="Sắp xếp"
            className="lg:w-40"
            onChange={(value) => onSearchChange({ sort: value })}
            options={NOTIFICATION_SORT_OPTIONS}
            value={search.sort}
          />
        </div>
      </div>

      <div
        aria-label="Lọc nhanh theo trạng thái đọc"
        className="flex flex-wrap items-center gap-1.5 border-t pt-2.5"
        role="toolbar"
      >
        {READ_STATE_OPTIONS.map((option) => {
          const active = search.readState === option.value
          return (
            <button
              aria-pressed={active}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'bg-primary text-primary-foreground shadow-2xs'
                  : 'bg-secondary/75 text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
              key={option.value || 'all'}
              onClick={() => onSearchChange({ readState: option.value })}
              type="button"
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </FilterBar>
  )
}

function RowContent({ notification, busy, hasDestination }) {
  const meta = getNotificationTypeMeta(notification.type)
  const Icon = meta.icon
  const unread = !notification.readAt

  return (
    <>
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-xl',
          meta.tone,
        )}
      >
        {busy ? (
          <LoaderCircle
            aria-hidden="true"
            className="size-4 animate-spin motion-reduce:animate-none"
          />
        ) : (
          <Icon aria-hidden="true" className="size-4" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs font-semibold text-muted-foreground">{meta.label}</span>
          {unread && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
              Chưa đọc
            </span>
          )}
        </span>
        <span
          className={cn(
            'mt-1 block text-sm leading-relaxed break-words',
            unread ? 'font-semibold text-foreground' : 'text-foreground/85',
          )}
        >
          {notification.content}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {notification.createdAt && (
          <time
            className="text-xs text-muted-foreground tabular-nums"
            dateTime={notification.createdAt}
            title={formatMoment(notification.createdAt)}
          >
            {formatRelativeTime(notification.createdAt)}
          </time>
        )}
        {hasDestination && (
          <ArrowUpRight aria-hidden="true" className="size-4 text-muted-foreground" />
        )}
      </span>
    </>
  )
}

// Opening a notification marks it read, then opens its screen when one exists.
function NotificationRow({ notification, busy, onOpen }) {
  const destination = getRecruiterNotificationDestination(notification)
  const unread = !notification.readAt

  if (notification.readAt && !destination) {
    return (
      <MagicCard as="li" className="shadow-2xs">
        <div className="flex w-full items-start gap-3.5 px-4 py-3.5 text-left sm:px-5">
          <RowContent busy={busy} hasDestination={false} notification={notification} />
        </div>
      </MagicCard>
    )
  }

  return (
    <MagicCard
      as="li"
      className={cn(
        'shadow-2xs transition-all hover:border-primary/35 hover:shadow-sm',
        unread && 'border-l-[3.5px] border-l-primary bg-primary/[0.03]',
      )}
    >
      <button
        aria-busy={busy}
        className="flex w-full items-start gap-3.5 rounded-[inherit] px-4 py-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-70 sm:px-5"
        disabled={busy}
        onClick={() => onOpen(notification)}
        title={destination ? 'Mở chi tiết' : 'Đánh dấu đã đọc'}
        type="button"
      >
        <RowContent
          busy={busy}
          hasDestination={Boolean(destination)}
          notification={notification}
        />
      </button>
    </MagicCard>
  )
}

function RecruiterNotificationList({
  search,
  notifications,
  pagination,
  loading,
  error,
  busyId,
  onOpen,
  onRetry,
  onSearchChange,
  onPageChange,
  onClearFilters,
}) {
  const hasFilters = Boolean(search.keyword || search.readState || search.type)

  let body
  if (loading) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <ListSkeleton label="Đang tải thông báo" rows={6} />
      </div>
    )
  } else if (error) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <StateMessage
          action={
            <Button onClick={onRetry} size="sm" type="button" variant="outline">
              <RotateCw aria-hidden="true" className="size-4" />
              Tải lại
            </Button>
          }
          description={
            error.status === 403
              ? 'Tài khoản của bạn hiện không được xem thông báo.'
              : 'Không tải được thông báo. Vui lòng thử lại.'
          }
          icon={CircleX}
          title="Chưa tải được thông báo"
        />
      </div>
    )
  } else if (notifications.length === 0) {
    const outOfRange = (pagination?.total ?? 0) > 0
    let description = 'Thông báo về hồ sơ, lịch phỏng vấn, tin nhắn và lời mời sẽ hiện ở đây.'
    if (outOfRange) {
      description = 'Trang này không còn thông báo.'
    } else if (hasFilters) {
      description = 'Không có thông báo nào khớp với bộ lọc.'
    }
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <StateMessage
          action={
            (hasFilters || outOfRange) && (
              <Button onClick={onClearFilters} size="sm" type="button" variant="outline">
                {hasFilters ? 'Xóa bộ lọc' : 'Về trang đầu'}
              </Button>
            )
          }
          description={description}
          icon={hasFilters ? SearchX : Bell}
          title={hasFilters || outOfRange ? 'Không có kết quả' : 'Chưa có thông báo'}
        />
      </div>
    )
  } else {
    body = (
      <>
        <ul aria-label="Danh sách thông báo" className="space-y-2.5">
          {notifications.map((notification) => (
            <NotificationRow
              busy={busyId === notification.id}
              key={notification.id}
              notification={notification}
              onOpen={onOpen}
            />
          ))}
        </ul>
        {pagination && pagination.totalPages > 1 && (
          <div className="overflow-hidden rounded-xl border bg-card [&>div]:border-t-0">
            <Pager onPageChange={onPageChange} pagination={pagination} unit="thông báo" />
          </div>
        )}
      </>
    )
  }

  return (
    <div className="space-y-4">
      <NotificationFilterBar onSearchChange={onSearchChange} search={search} />
      {body}
    </div>
  )
}

export default RecruiterNotificationList
