import { Link } from 'react-router-dom'

import { AnimatedCircularProgressBar } from '@/components/ui/animated-circular-progress-bar'

function ProfileCompletionCard({ completion }) {
  const { percent, nextSuggestion } = completion

  return (
    <section className="rounded-xl border bg-card p-5">
      <div className="flex items-center gap-4">
        <AnimatedCircularProgressBar
          className="size-20 shrink-0 text-sm font-bold"
          gaugePrimaryColor="var(--primary)"
          gaugeSecondaryColor="var(--secondary)"
          max={100}
          min={0}
          value={percent}
        />

        <div className="min-w-0">
          <h2 className="text-base font-semibold">Hoàn thiện hồ sơ</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {percent >= 100
              ? 'Hồ sơ đã đủ các thông tin cơ bản.'
              : percent >= 70
                ? 'Sắp đạt mức tối đa!'
                : 'Bổ sung thông tin để tăng cơ hội được liên hệ.'}
          </p>
        </div>
      </div>

      {nextSuggestion && (
        <div className="mt-4 rounded-lg bg-muted/50 px-3 py-3">
          <p className="text-sm">
            {nextSuggestion.label}
            <span className="ml-1 text-muted-foreground">(+{nextSuggestion.weight}%)</span>
          </p>
          <Link
            className="mt-1 inline-flex text-sm font-medium text-primary hover:underline"
            to="/candidate/profile"
          >
            Cập nhật ngay
          </Link>
        </div>
      )}
    </section>
  )
}

export default ProfileCompletionCard
