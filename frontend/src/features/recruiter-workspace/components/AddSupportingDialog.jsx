import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { addSupportingRecruiterApi, listSupportingOptionsApi } from '@/apis/recruiter-job.api'
import { ErrorState, ListSkeleton, Pager } from '@/components/common/ListStates'

import { useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { toRecruiterErrorMessage } from '../utils'
import ConfirmDialog from './ConfirmDialog'
import { Avatar, SearchInput } from './Panel'

const loadOptions = ({ jobId, query }) => listSupportingOptionsApi(jobId, query)

function AddSupportingDialog({ jobId, onClose, onAdded }) {
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const q = useDebouncedValue(keyword.trim())
  const params = useMemo(
    () => ({ jobId, query: { page, limit: 10, ...(q ? { q } : {}) } }),
    [jobId, page, q],
  )
  const { data, loading, refreshing, error, reload } = useResource(
    loadOptions,
    params,
  )

  const confirm = async () => {
    setBusy(true)
    try {
      await addSupportingRecruiterApi(jobId, selected)
      toast.success('Đã thêm người hỗ trợ.')
      onAdded()
    } catch (addError) {
      toast.error(toRecruiterErrorMessage(addError))
      setSelected('')
      reload()
    } finally {
      setBusy(false)
    }
  }

  let list
  if (loading) list = <ListSkeleton label="Đang tải danh sách" rows={3} />
  else if (error)
    list = <ErrorState className="py-6" error={error} onRetry={reload} />
  else if (data.recruiters.length === 0) {
    list = (
      <p className="py-4 text-sm text-muted-foreground">
        Không còn nhà tuyển dụng nào phù hợp.
      </p>
    )
  } else {
    list = (
      <>
        <ul className="max-h-64 space-y-1.5 overflow-y-auto py-0.5">
          {data.recruiters.map((member) => (
            <li key={member.companyMemberId}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors hover:bg-secondary/50 has-checked:border-primary has-checked:bg-primary/5">
                <input
                  checked={selected === member.companyMemberId}
                  className="size-4 accent-primary"
                  name="supporting"
                  onChange={() => setSelected(member.companyMemberId)}
                  type="radio"
                />
                <Avatar className="size-8" person={member} />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium break-words">{member.fullName}</span>
                  <span className="block text-xs break-words text-muted-foreground">
                    {member.jobTitle}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <Pager
          onPageChange={setPage}
          pagination={data.pagination}
          unit="người"
        />
      </>
    )
  }

  return (
    <ConfirmDialog
      busy={busy}
      confirmDisabled={
        loading ||
        refreshing ||
        Boolean(error) ||
        !(data?.recruiters ?? []).some(
          (member) => member.companyMemberId === selected,
        )
      }
      confirmLabel="Thêm vào đội"
      description="Chọn một nhà tuyển dụng đang hoạt động trong công ty."
      onCancel={onClose}
      onConfirm={confirm}
      open
      title="Thêm người hỗ trợ"
    >
      <SearchInput
        label="Tìm theo tên hoặc chức danh"
        onChange={(value) => {
          setKeyword(value)
          setPage(1)
          setSelected('')
        }}
        value={keyword}
      />
      {list}
    </ConfirmDialog>
  )
}

export default AddSupportingDialog
