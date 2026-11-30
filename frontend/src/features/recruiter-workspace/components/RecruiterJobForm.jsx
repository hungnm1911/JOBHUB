import {
  BriefcaseBusiness,
  CalendarClock,
  Circle,
  CircleAlert,
  CircleCheck,
  Coins,
  FileText,
  LoaderCircle,
  MapPin,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { listDistrictLevelUnitsApi } from '@/apis/location.api'
import RichTextEditor from '@/components/common/RichTextEditor'
import { AnimatedCircularProgressBar } from '@/components/ui/animated-circular-progress-bar'
import { BorderBeam } from '@/components/ui/border-beam'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/Input'
import { MagicCard } from '@/components/ui/magic-card'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import useCvCatalogOptions from '@/features/candidate-cvs/hooks/useCvCatalogOptions'
import {
  EMPLOYMENT_TYPE_LABEL,
  EXPERIENCE_LEVEL_LABEL,
  WORK_MODE_LABEL,
} from '@/features/job-discovery/utils'
import { cn } from '@/lib/utils'
import { EMPLOYMENT_TYPE, SALARY_PERIOD, SALARY_TYPE, WORK_MODE } from '@/utils/constant'

import usePositionsByField from '../hooks/usePositionsByField'
import {
  getDeadlineError,
  getReadinessItems,
  getSalaryError,
  todayDateInputValue,
} from '../job-form'
import { SALARY_PERIOD_OPTIONS, SALARY_TYPE_OPTIONS } from '../utils'
import JobStatusBadge from './JobStatusBadge'

const SKILL_MAX_COUNT = 30

function Section({ step, icon: Icon, tone, title, description, children }) {
  return (
    <MagicCard as="section" className="p-5 shadow-2xs sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        {Icon && (
          <span
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-xl border',
              tone ?? 'border-primary/20 bg-primary/10 text-primary',
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {step && (
              <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-bold text-muted-foreground tabular-nums">
                {step}
              </span>
            )}
            <h2 className="text-base font-bold tracking-tight">{title}</h2>
          </div>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </MagicCard>
  )
}

function Field({ label, htmlFor, required = false, hint, error, children }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium" htmlFor={htmlFor}>
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-destructive">
            *
          </span>
        )}
      </label>
      {children}
      <p
        className={cn('min-h-[1lh] text-xs', error ? 'text-destructive' : 'text-muted-foreground')}
        id={htmlFor ? `${htmlFor}-hint` : undefined}
        role={error ? 'alert' : undefined}
      >
        {error || hint || ''}
      </p>
    </div>
  )
}

function RemovableChip({ label, onRemove, removeLabel }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/8 py-0.5 pr-1 pl-3 text-sm font-medium text-foreground">
      {label}
      <button
        aria-label={removeLabel}
        className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onRemove}
        type="button"
      >
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </span>
  )
}

function ToggleChip({ selected, onClick, children }) {
  return (
    <button
      aria-pressed={selected}
      className={cn(
        'inline-flex h-9 items-center rounded-lg border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-primary bg-primary/10 text-primary shadow-2xs'
          : 'border-input bg-background text-foreground hover:bg-secondary',
      )}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  )
}

function useDistricts(provinceCode) {
  const [districtsByProvince, setDistrictsByProvince] = useState({})

  useEffect(() => {
    if (!provinceCode || provinceCode in districtsByProvince) {
      return undefined
    }

    let active = true
    listDistrictLevelUnitsApi(provinceCode).then(
      (data) => {
        if (active) {
          setDistrictsByProvince((current) => ({
            ...current,
            [provinceCode]: data.districtLevelUnits ?? [],
          }))
        }
      },
      () => {
        if (active) {
          setDistrictsByProvince((current) => ({ ...current, [provinceCode]: [] }))
        }
      },
    )

    return () => {
      active = false
    }
  }, [provinceCode, districtsByProvince])

  return districtsByProvince[provinceCode] ?? []
}

function formatVndHint(rawDigits) {
  if (!rawDigits) return null
  const amount = Number(rawDigits)
  if (!Number.isFinite(amount) || amount <= 0) return null
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`
}

function ReadinessPanel({
  items,
  status,
  saving,
  submitting,
  canSubmit,
  onSaveDraft,
  onSubmit,
  onDeleteDraft,
}) {
  const doneCount = items.filter((item) => item.done).length
  const percent = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0

  return (
    <MagicCard
      as="aside"
      className={cn(
        'p-5 shadow-2xs lg:sticky lg:top-24',
        canSubmit && 'border-emerald-300/90 bg-emerald-50/20',
      )}
    >
      {canSubmit && <BorderBeam colorFrom="#10b981" colorTo="var(--primary)" duration={6} />}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold tracking-tight">Điều kiện gửi duyệt</h2>
          <JobStatusBadge status={status} />
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border bg-secondary/35 p-3">
          <AnimatedCircularProgressBar
            className="size-16 shrink-0 text-sm font-extrabold"
            gaugePrimaryColor={canSubmit ? '#10b981' : 'var(--primary)'}
            gaugeSecondaryColor="var(--border)"
            max={100}
            min={0}
            value={percent}
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground tabular-nums">
              {doneCount}/{items.length} mục bắt buộc
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {canSubmit
                ? 'Đã sẵn sàng gửi Quản lý công ty duyệt.'
                : 'Hoàn thiện các mục còn thiếu để gửi duyệt.'}
            </p>
          </div>
        </div>

        <ul className="space-y-2">
          {items.map((item) => (
            <li className="flex items-start gap-2 text-sm" key={item.key}>
              {item.done ? (
                <CircleCheck
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-emerald-600"
                />
              ) : (
                <Circle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                />
              )}
              <span className={item.done ? 'font-medium text-foreground' : 'text-muted-foreground'}>
                {item.label}
                <span className="sr-only">{item.done ? ' (đã có)' : ' (còn thiếu)'}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-2 border-t pt-4">
          {canSubmit ? (
            <ShimmerButton
              aria-busy={submitting}
              className="w-full"
              disabled={saving || submitting}
              onClick={onSubmit}
              type="button"
            >
              {submitting ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
              ) : (
                <Send aria-hidden="true" className="size-4" />
              )}
              Lưu và gửi duyệt
            </ShimmerButton>
          ) : (
            <Button
              aria-busy={submitting}
              disabled={!canSubmit || saving || submitting}
              onClick={onSubmit}
              type="button"
            >
              <Send aria-hidden="true" className="size-4" />
              Lưu và gửi duyệt
            </Button>
          )}
          <Button
            aria-busy={saving}
            disabled={saving || submitting}
            onClick={onSaveDraft}
            type="button"
            variant="outline"
          >
            {saving && (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin motion-reduce:animate-none"
              />
            )}
            Lưu nháp
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Sau khi gửi duyệt, nội dung bị khóa cho đến khi Quản lý công ty xử lý.
        </p>

        {onDeleteDraft && (
          <div className="border-t pt-3">
            <Button
              className="w-full border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={saving || submitting}
              onClick={onDeleteDraft}
              size="sm"
              type="button"
              variant="outline"
            >
              <Trash2 aria-hidden="true" className="size-4" />
              Xóa bản nháp
            </Button>
          </div>
        )}
      </div>
    </MagicCard>
  )
}

function RecruiterJobForm({
  form,
  onChange,
  status,
  saving,
  submitting,
  onSaveDraft,
  onSubmit,
  onDeleteDraft = null,
}) {
  const catalogs = useCvCatalogOptions()
  const { positionsByField, loading: positionsLoading } = usePositionsByField(form.fieldCategoryIds)
  const districts = useDistricts(form.provinceCode)
  const [skillDraft, setSkillDraft] = useState('')

  const set = (patch) => onChange({ ...form, ...patch })

  const fieldNameById = useMemo(
    () => new Map(catalogs.fields.map((field) => [field.id, field.name])),
    [catalogs.fields],
  )
  const positionOptions = useMemo(
    () =>
      form.fieldCategoryIds.flatMap((fieldId) =>
        (positionsByField[fieldId] ?? []).map((position) => ({
          value: position.id,
          label: `${position.name} (${fieldNameById.get(fieldId) ?? 'lĩnh vực'})`,
          name: position.name,
        })),
      ),
    [form.fieldCategoryIds, positionsByField, fieldNameById],
  )
  const positionNameById = new Map(positionOptions.map((option) => [option.value, option.name]))

  const salaryError = getSalaryError(form)
  const deadlineError = getDeadlineError(form)
  const readiness = getReadinessItems(form)
  const canSubmit = readiness.every((item) => item.done)

  const addField = (fieldId) => {
    if (fieldId && !form.fieldCategoryIds.includes(fieldId)) {
      set({ fieldCategoryIds: [...form.fieldCategoryIds, fieldId] })
    }
  }

  const removeField = (fieldId) => {
    // Positions belong to their Field; drop the ones that would become inconsistent.
    const orphanIds = new Set((positionsByField[fieldId] ?? []).map((position) => position.id))
    set({
      fieldCategoryIds: form.fieldCategoryIds.filter((id) => id !== fieldId),
      positionCategoryIds: form.positionCategoryIds.filter((id) => !orphanIds.has(id)),
    })
  }

  const addSkill = () => {
    const skill = skillDraft.trim()
    if (!skill) {
      return
    }
    const exists = form.requiredSkills.some((item) => item.toLowerCase() === skill.toLowerCase())
    if (!exists && form.requiredSkills.length < SKILL_MAX_COUNT) {
      set({ requiredSkills: [...form.requiredSkills, skill] })
    }
    setSkillDraft('')
  }

  const toggleWorkMode = (mode) =>
    set({
      workModes: form.workModes.includes(mode)
        ? form.workModes.filter((item) => item !== mode)
        : [...form.workModes, mode],
    })

  const showMin =
    form.salaryType && ![SALARY_TYPE.NEGOTIABLE, SALARY_TYPE.UP_TO].includes(form.salaryType)
  const showMax = [SALARY_TYPE.RANGE, SALARY_TYPE.UP_TO].includes(form.salaryType)
  const showPeriod = form.salaryType && form.salaryType !== SALARY_TYPE.NEGOTIABLE

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
      <div className="min-w-0 space-y-5">
        {catalogs.error && (
          <p
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            role="alert"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Không tải được danh mục lĩnh vực, kinh nghiệm hoặc địa điểm. Hãy tải lại trang.
          </p>
        )}

        <Section
          description="Tiêu đề, lĩnh vực chuyên môn và cấp bậc kinh nghiệm."
          icon={BriefcaseBusiness}
          step="01"
          title="Thông tin chung"
          tone="border-primary/20 bg-primary/10 text-primary"
        >
          <Field htmlFor="job-title" label="Tiêu đề vị trí" required>
            <Input
              autoComplete="off"
              id="job-title"
              maxLength={200}
              name="title"
              onChange={(event) => set({ title: event.target.value })}
              placeholder="Ví dụ: Lập trình viên Backend Node.js"
              value={form.title}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field hint="Có thể chọn nhiều lĩnh vực." htmlFor="job-field" label="Lĩnh vực" required>
              <SelectDropdown
                ariaLabel="Thêm lĩnh vực"
                disabled={catalogs.loading}
                id="job-field"
                onChange={addField}
                options={catalogs.fields
                  .filter((field) => !form.fieldCategoryIds.includes(field.id))
                  .map((field) => ({ value: field.id, label: field.name }))}
                placeholder={catalogs.loading ? 'Đang tải...' : 'Thêm lĩnh vực'}
                searchable
                value=""
              />
            </Field>
            <Field htmlFor="job-experience" label="Cấp bậc kinh nghiệm" required>
              <SelectDropdown
                ariaLabel="Cấp bậc kinh nghiệm"
                disabled={catalogs.loading}
                id="job-experience"
                onChange={(value) => set({ experienceLevelId: value })}
                options={catalogs.experienceLevels.map((level) => ({
                  value: level.id,
                  label: EXPERIENCE_LEVEL_LABEL[level.code] ?? level.name ?? level.code,
                }))}
                placeholder="Chọn cấp bậc"
                value={form.experienceLevelId}
              />
            </Field>
          </div>

          {form.fieldCategoryIds.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {form.fieldCategoryIds.map((fieldId) => (
                <RemovableChip
                  key={fieldId}
                  label={fieldNameById.get(fieldId) ?? 'Lĩnh vực'}
                  onRemove={() => removeField(fieldId)}
                  removeLabel={`Bỏ lĩnh vực ${fieldNameById.get(fieldId) ?? ''}`}
                />
              ))}
            </div>
          )}

          <Field
            hint={
              form.fieldCategoryIds.length === 0
                ? 'Chọn lĩnh vực trước để thấy vị trí chuyên môn.'
                : 'Có thể chọn nhiều vị trí.'
            }
            htmlFor="job-position"
            label="Vị trí chuyên môn"
            required
          >
            <SelectDropdown
              ariaLabel="Thêm vị trí chuyên môn"
              disabled={form.fieldCategoryIds.length === 0 || positionsLoading}
              id="job-position"
              onChange={(value) =>
                value &&
                !form.positionCategoryIds.includes(value) &&
                set({ positionCategoryIds: [...form.positionCategoryIds, value] })
              }
              options={positionOptions.filter(
                (option) => !form.positionCategoryIds.includes(option.value),
              )}
              placeholder={positionsLoading ? 'Đang tải...' : 'Thêm vị trí chuyên môn'}
              searchable
              value=""
            />
          </Field>
          {form.positionCategoryIds.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {form.positionCategoryIds.map((positionId) => (
                <RemovableChip
                  key={positionId}
                  label={positionNameById.get(positionId) ?? 'Vị trí'}
                  onRemove={() =>
                    set({
                      positionCategoryIds: form.positionCategoryIds.filter(
                        (id) => id !== positionId,
                      ),
                    })
                  }
                  removeLabel={`Bỏ vị trí ${positionNameById.get(positionId) ?? ''}`}
                />
              ))}
            </div>
          )}
        </Section>

        <Section
          description="Trách nhiệm, yêu cầu và quyền lợi của vị trí."
          icon={FileText}
          step="02"
          title="Mô tả công việc"
          tone="border-indigo-200 bg-indigo-50 text-indigo-700"
        >
          <RichTextEditor
            onChange={(html) => set({ descriptionHtml: html })}
            placeholder="Mô tả công việc..."
            value={form.descriptionHtml}
          />
        </Section>

        <Section
          description="Các kỹ năng chuyên môn để ứng viên dễ tìm thấy tin tuyển dụng."
          icon={Sparkles}
          step="03"
          title="Kỹ năng yêu cầu"
          tone="border-violet-200 bg-violet-50 text-violet-700"
        >
          <Field hint="Nhấn Enter để thêm từng kỹ năng." htmlFor="job-skill" label="Kỹ năng">
            <div className="flex gap-2">
              <Input
                autoComplete="off"
                id="job-skill"
                maxLength={100}
                name="skill"
                onChange={(event) => setSkillDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    addSkill()
                  }
                }}
                placeholder="Ví dụ: Node.js"
                value={skillDraft}
              />
              <Button
                aria-label="Thêm kỹ năng"
                className="h-11"
                onClick={addSkill}
                type="button"
                variant="outline"
              >
                <Plus aria-hidden="true" className="size-4" />
                Thêm
              </Button>
            </div>
          </Field>
          {form.requiredSkills.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {form.requiredSkills.map((skill) => (
                <RemovableChip
                  key={skill}
                  label={skill}
                  onRemove={() =>
                    set({ requiredSkills: form.requiredSkills.filter((item) => item !== skill) })
                  }
                  removeLabel={`Bỏ kỹ năng ${skill}`}
                />
              ))}
            </div>
          )}
        </Section>

        <Section
          description="Loại hình hợp đồng, hình thức làm việc và khu vực tuyển dụng."
          icon={MapPin}
          step="04"
          title="Hình thức và địa điểm"
          tone="border-sky-200 bg-sky-50 text-sky-700"
        >
          <Field htmlFor="job-employment" label="Loại hình công việc" required>
            <SelectDropdown
              ariaLabel="Loại hình công việc"
              id="job-employment"
              onChange={(value) => set({ employmentType: value })}
              options={Object.values(EMPLOYMENT_TYPE).map((type) => ({
                value: type,
                label: EMPLOYMENT_TYPE_LABEL[type] ?? type,
              }))}
              placeholder="Chọn loại hình"
              value={form.employmentType}
            />
          </Field>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              Hình thức làm việc <span aria-hidden="true" className="text-destructive">*</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {Object.values(WORK_MODE).map((mode) => (
                <ToggleChip
                  key={mode}
                  onClick={() => toggleWorkMode(mode)}
                  selected={form.workModes.includes(mode)}
                >
                  {WORK_MODE_LABEL[mode] ?? mode}
                </ToggleChip>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field htmlFor="job-province" label="Tỉnh/Thành phố" required>
              <SelectDropdown
                ariaLabel="Tỉnh/Thành phố"
                disabled={catalogs.loading}
                id="job-province"
                onChange={(value) => set({ provinceCode: value, districtCode: '' })}
                options={catalogs.provinces.map((province) => ({
                  value: province.code,
                  label: province.name,
                }))}
                placeholder="Chọn tỉnh/thành phố"
                searchable
                value={form.provinceCode}
              />
            </Field>
            <Field hint="Không bắt buộc." htmlFor="job-district" label="Quận/Huyện">
              <SelectDropdown
                ariaLabel="Quận/Huyện"
                disabled={!form.provinceCode}
                id="job-district"
                onChange={(value) => set({ districtCode: value })}
                options={[
                  { value: '', label: 'Toàn tỉnh/thành phố' },
                  ...districts.map((district) => ({ value: district.code, label: district.name })),
                ]}
                placeholder="Chọn quận/huyện"
                searchable
                value={form.districtCode}
              />
            </Field>
          </div>
        </Section>

        <Section
          description="Số tiền tính bằng VNĐ."
          icon={Coins}
          step="05"
          title="Mức lương"
          tone="border-emerald-200 bg-emerald-50 text-emerald-700"
        >
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              Kiểu lương <span aria-hidden="true" className="text-destructive">*</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {SALARY_TYPE_OPTIONS.map((option) => (
                <ToggleChip
                  key={option.value}
                  onClick={() => set({ salaryType: option.value })}
                  selected={form.salaryType === option.value}
                >
                  {option.label}
                </ToggleChip>
              ))}
            </div>
          </fieldset>

          {showPeriod && (
            <div className="grid gap-4 sm:grid-cols-3">
              {showMin && (
                <Field
                  hint={formatVndHint(form.minAmount)}
                  htmlFor="job-salary-min"
                  label={form.salaryType === SALARY_TYPE.FIXED ? 'Mức lương' : 'Tối thiểu'}
                >
                  <Input
                    id="job-salary-min"
                    inputMode="numeric"
                    name="minAmount"
                    onChange={(event) => set({ minAmount: event.target.value.replace(/\D/g, '') })}
                    placeholder="15000000"
                    value={form.minAmount}
                  />
                </Field>
              )}
              {showMax && (
                <Field
                  hint={formatVndHint(form.maxAmount)}
                  htmlFor="job-salary-max"
                  label="Tối đa"
                >
                  <Input
                    id="job-salary-max"
                    inputMode="numeric"
                    name="maxAmount"
                    onChange={(event) => set({ maxAmount: event.target.value.replace(/\D/g, '') })}
                    placeholder="25000000"
                    value={form.maxAmount}
                  />
                </Field>
              )}
              <Field htmlFor="job-salary-period" label="Kỳ trả lương">
                <SelectDropdown
                  ariaLabel="Kỳ trả lương"
                  id="job-salary-period"
                  onChange={(value) => set({ salaryPeriod: value })}
                  options={SALARY_PERIOD_OPTIONS}
                  value={form.salaryPeriod}
                />
              </Field>
              {form.salaryPeriod === SALARY_PERIOD.ETC && (
                <Field htmlFor="job-salary-custom" label="Tên kỳ trả lương">
                  <Input
                    id="job-salary-custom"
                    maxLength={50}
                    name="customPeriodLabel"
                    onChange={(event) => set({ customPeriodLabel: event.target.value })}
                    placeholder="Ví dụ: dự án"
                    value={form.customPeriodLabel}
                  />
                </Field>
              )}
            </div>
          )}
          {salaryError && (
            <p className="text-sm text-destructive" role="alert">
              {salaryError}
            </p>
          )}
        </Section>

        <Section
          description="Thời hạn tối đa ứng viên có thể nộp đơn cho vị trí này."
          icon={CalendarClock}
          step="06"
          title="Hạn nhận hồ sơ"
          tone="border-amber-200 bg-amber-50 text-amber-800"
        >
          <Field
            error={deadlineError}
            hint="Hồ sơ được nhận đến hết ngày đã chọn."
            htmlFor="job-deadline"
            label="Ngày hết hạn"
            required
          >
            <Input
              aria-describedby="job-deadline-hint"
              aria-invalid={Boolean(deadlineError)}
              className="sm:max-w-60"
              id="job-deadline"
              min={todayDateInputValue()}
              name="applicationDeadline"
              onChange={(event) => set({ applicationDeadline: event.target.value })}
              type="date"
              value={form.applicationDeadline}
            />
          </Field>
        </Section>
      </div>

      <ReadinessPanel
        canSubmit={canSubmit}
        items={readiness}
        onDeleteDraft={onDeleteDraft}
        onSaveDraft={onSaveDraft}
        onSubmit={onSubmit}
        saving={saving}
        status={status}
        submitting={submitting}
      />
    </div>
  )
}

export default RecruiterJobForm
