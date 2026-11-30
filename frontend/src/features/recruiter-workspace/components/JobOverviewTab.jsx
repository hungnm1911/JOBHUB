import { Banknote, Briefcase, CalendarClock, FileText, Info, Pencil, Send, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { deleteDraftJobApi, submitDraftJobApi } from '@/apis/recruiter-job.api'
import RichTextViewer from '@/components/common/RichTextViewer'
import { BentoGrid } from '@/components/ui/bento-grid'
import { Button } from '@/components/ui/button'
import useCvCatalogOptions from '@/features/candidate-cvs/hooks/useCvCatalogOptions'
import {
  EMPLOYMENT_TYPE_LABEL,
  EXPERIENCE_LEVEL_LABEL,
  formatSalary,
  formatWorkModes,
} from '@/features/job-discovery/utils'
import { JOB_STATUS } from '@/utils/constant'

import useDistrictNames from '../hooks/useDistrictNames'
import usePositionsByField from '../hooks/usePositionsByField'
import { formatDay, getEffectiveJobStatus, toRecruiterErrorMessage } from '../utils'
import ConfirmDialog from './ConfirmDialog'

const ACTION = Object.freeze({ SUBMIT: 'submit', DELETE: 'delete' })

const CONFIRM_COPY = Object.freeze({
  [ACTION.SUBMIT]: {
    title: 'Gửi tin cho Quản lý công ty duyệt?',
    description: 'Nội dung tin sẽ bị khóa cho đến khi Quản lý công ty duyệt hoặc từ chối.',
    confirmLabel: 'Gửi duyệt',
    success: 'Đã gửi tin đi duyệt.',
  },
  [ACTION.DELETE]: {
    title: 'Xóa bản nháp này?',
    description: 'Tin sẽ bị xóa vĩnh viễn và không thể khôi phục.',
    confirmLabel: 'Xóa tin',
    destructive: true,
    success: 'Đã xóa bản nháp.',
  },
})

const STATUS_NOTICE = Object.freeze({
  [JOB_STATUS.PENDING_APPROVAL]: 'Tin đang chờ Quản lý công ty duyệt. Nội dung đã bị khóa.',
  [JOB_STATUS.CLOSED]: 'Tin đã đóng tuyển dụng.',
  [JOB_STATUS.EXPIRED]: 'Tin đã hết hạn nhận hồ sơ.',
})

function useCatalogNames(job) {
  const catalogs = useCvCatalogOptions()
  const fieldIds = useMemo(() => job.fieldCategoryIds ?? [], [job])
  const { positionsByField } = usePositionsByField(fieldIds)
  const districts = useDistrictNames(job.location?.provinceCode ? [job.location.provinceCode] : [])
  const fieldNames = new Map(catalogs.fields.map((field) => [field.id, field.name]))
  const positionNames = new Map(
    Object.values(positionsByField).flat().map((position) => [position.id, position.name]),
  )
  const level = catalogs.experienceLevels.find((item) => item.id === job.experienceLevelId)

  return {
    fields: fieldIds.map((id) => fieldNames.get(id)).filter(Boolean).join(', '),
    positions: (job.positionCategoryIds ?? []).map((id) => positionNames.get(id)).filter(Boolean).join(', '),
    location: [
      districts[job.location?.provinceCode]?.[job.location?.districtCode],
      catalogs.provinces.find((province) => province.code === job.location?.provinceCode)?.name,
    ]
      .filter(Boolean)
      .join(', '),
    experience: level ? (EXPERIENCE_LEVEL_LABEL[level.code] ?? level.name) : null,
  }
}

function JobOverviewTab({ job, isPrimary, onChanged }) {
  const navigate = useNavigate()
  const names = useCatalogNames(job)
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const status = getEffectiveJobStatus(job)
  const copy = pending ? CONFIRM_COPY[pending] : null

  const confirm = async () => {
    setBusy(true)
    try {
      if (pending === ACTION.DELETE) {
        await deleteDraftJobApi(job.id)
        toast.success(copy.success)
        navigate('/recruiter/jobs', { replace: true })
        return
      }
      await submitDraftJobApi(job.id)
      toast.success(copy.success)
      onChanged()
    } catch (error) {
      toast.error(toRecruiterErrorMessage(error))
      if (error.status === 409) onChanged()
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  const positionFacts = [
    { label: 'Lĩnh vực', value: names.fields },
    { label: 'Vị trí chuyên môn', value: names.positions },
    { label: 'Cấp bậc kinh nghiệm', value: names.experience },
    { label: 'Loại hình', value: EMPLOYMENT_TYPE_LABEL[job.employmentType] },
    { label: 'Hình thức làm việc', value: formatWorkModes(job.workModes) },
    { label: 'Địa điểm', value: names.location },
  ]

  const timelineFacts = [
    { label: 'Hạn nhận hồ sơ', value: formatDay(job.applicationDeadline) },
    { label: 'Ngày tạo', value: formatDay(job.createdAt) },
    { label: 'Ngày đăng', value: formatDay(job.publishedAt) },
  ]

  return (
    <div className="space-y-4">
      {STATUS_NOTICE[status] && (
        <p
          className={
            status === JOB_STATUS.PENDING_APPROVAL
              ? 'flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-foreground'
              : 'flex items-start gap-2.5 rounded-xl border bg-secondary/60 px-4 py-3 text-sm text-foreground'
          }
        >
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{STATUS_NOTICE[status]}</span>
        </p>
      )}

      {isPrimary && status === JOB_STATUS.DRAFT && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3.5">
          <p className="text-sm text-foreground">
            Tin đang ở trạng thái <strong>Bản nháp</strong>. Kiểm tra nội dung trước khi gửi Quản lý công ty duyệt.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => setPending(ACTION.SUBMIT)} size="sm" type="button">
              <Send aria-hidden="true" className="size-4" />
              Gửi duyệt
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to={`/recruiter/jobs/${job.id}/edit`}>
                <Pencil aria-hidden="true" className="size-4" />
                Sửa
              </Link>
            </Button>
            <Button
              className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setPending(ACTION.DELETE)}
              size="sm"
              type="button"
              variant="outline"
            >
              Xóa
            </Button>
          </div>
        </div>
      )}

      <BentoGrid className="auto-rows-auto grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="flex flex-col justify-between rounded-2xl border border-emerald-200/80 bg-linear-to-br from-emerald-500/[0.08] via-teal-500/[0.03] to-card p-5 lg:col-span-1">
          <div>
            <div className="flex items-center gap-2 text-emerald-800">
              <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <Banknote aria-hidden="true" className="size-4" />
              </span>
              <h2 className="text-sm font-semibold tracking-tight">Mức lương & Thời hạn</h2>
            </div>
            <p className="mt-3 text-xl font-bold tracking-tight break-words text-emerald-800">
              {job.salary ? formatSalary(job.salary) : 'Chưa có'}
            </p>
          </div>

          <dl className="mt-4 space-y-2 border-t border-emerald-200/60 pt-3.5 text-sm">
            {timelineFacts.map(({ label, value }) => (
              <div className="flex items-center justify-between gap-3" key={label}>
                <dt className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  {label === 'Hạn nhận hồ sơ' && <CalendarClock aria-hidden="true" className="size-3.5 text-amber-600" />}
                  {label}
                </dt>
                <dd className="text-xs font-semibold text-foreground tabular-nums">{value || 'Chưa có'}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl border border-primary/15 bg-linear-to-br from-primary/[0.05] via-sky-500/[0.02] to-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Briefcase aria-hidden="true" className="size-4" />
            </span>
            <h2 className="text-sm font-semibold tracking-tight">Thông tin vị trí & Địa điểm</h2>
          </div>
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {positionFacts.map(({ label, value }) => (
              <div className="min-w-0" key={label}>
                <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-sm font-semibold break-words text-foreground">{value || 'Chưa có'}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl border bg-card p-5 sm:p-6 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2 border-b pb-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <FileText aria-hidden="true" className="size-4" />
            </span>
            <h2 className="text-base font-semibold tracking-tight">Mô tả công việc</h2>
          </div>
          <div className="max-w-3xl leading-relaxed">
            <RichTextViewer
              format={job.jobDescriptionHtml ? 'html' : 'plain'}
              value={job.jobDescriptionHtml || job.jobDescription || 'Chưa có mô tả.'}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-indigo-200/80 bg-linear-to-br from-indigo-500/[0.07] via-violet-500/[0.03] to-card p-5 lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                <Sparkles aria-hidden="true" className="size-4" />
              </span>
              <h2 className="text-sm font-semibold tracking-tight">Kỹ năng yêu cầu</h2>
            </div>
            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-800 tabular-nums">
              {job.requiredSkills?.length ?? 0}
            </span>
          </div>
          {job.requiredSkills?.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {job.requiredSkills.map((skill) => (
                <li
                  className="rounded-lg border border-indigo-200/90 bg-card/90 px-2.5 py-1 text-xs font-semibold text-indigo-900 shadow-2xs"
                  key={skill}
                >
                  {skill}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">Chưa có kỹ năng.</p>
          )}
        </section>
      </BentoGrid>

      <ConfirmDialog
        busy={busy}
        confirmLabel={copy?.confirmLabel}
        description={copy?.description}
        destructive={copy?.destructive}
        onCancel={() => setPending(null)}
        onConfirm={confirm}
        open={Boolean(copy)}
        title={copy?.title}
      />
    </div>
  )
}

export default JobOverviewTab
