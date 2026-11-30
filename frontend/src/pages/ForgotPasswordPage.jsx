import { ArrowLeft, KeyRound, MailCheck, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import ForgotPasswordForm from '@/features/authentication/components/ForgotPasswordForm'

function ForgotPasswordPage() {
  const [requestedEmail, setRequestedEmail] = useState(null)

  return (
    <main className="grid min-h-svh w-full lg:grid-cols-2">
      <aside className="flex flex-col justify-between bg-hero p-8 text-hero-foreground sm:p-12 lg:p-16">
        <Link
          className="inline-flex w-fit items-center gap-1.5 text-lg font-extrabold tracking-tight text-hero-foreground outline-none focus-visible:ring-2 focus-visible:ring-hero-foreground"
          to="/"
        >
          JOBHUB
          <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
        </Link>

        <div className="my-auto max-w-lg py-12">
          <span className="flex w-fit items-center gap-2 rounded-full bg-hero-foreground/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
            <ShieldCheck aria-hidden="true" className="size-4" />
            Khôi phục tài khoản
          </span>
          <h2 className="mt-6 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Khôi phục quyền truy cập nhanh chóng và an toàn
          </h2>
          <p className="mt-4 text-pretty text-base leading-7 text-hero-muted">
            Liên kết đặt lại mật khẩu có thời hạn và chỉ dùng được một lần. Một
            yêu cầu mới sẽ thay thế yêu cầu cũ chưa hoàn tất.
          </p>
        </div>

        <p className="text-xs text-hero-muted">
          © {new Date().getFullYear()} JOBHUB
        </p>
      </aside>

      <div className="flex flex-col justify-center bg-background p-8 sm:p-12 lg:p-16">
        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          {requestedEmail ? (
            <div aria-live="polite" className="space-y-4">
              <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <MailCheck aria-hidden="true" className="size-5" />
              </span>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Kiểm tra email của bạn
              </h1>
              <p className="text-sm text-muted-foreground">
                Nếu{' '}
                <span className="font-semibold text-foreground">{requestedEmail}</span>{' '}
                thuộc một tài khoản có thể khôi phục, hướng dẫn đặt lại mật khẩu
                đã được gửi tới email này.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild>
                  <Link to="/login">Quay lại đăng nhập</Link>
                </Button>
                <Button onClick={() => setRequestedEmail(null)} type="button" variant="outline">
                  Gửi lại với email khác
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <KeyRound aria-hidden="true" className="size-6 text-primary" />
                <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                  Quên mật khẩu?
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Nhập email đã đăng ký và JOBHUB sẽ gửi hướng dẫn đặt lại mật khẩu.
                </p>
              </div>

              <ForgotPasswordForm onRequested={setRequestedEmail} />

              <Link
                className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                to="/login"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Quay lại đăng nhập
              </Link>
            </>
          )}

          <div className="flex gap-3 rounded-xl bg-secondary/60 p-4 text-sm">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <p className="text-muted-foreground">
              <span className="font-semibold text-foreground">
                Bảo vệ quyền riêng tư người dùng
              </span>
              <br />
              JOBHUB không tiết lộ một email có thuộc tài khoản nào hay không.
              Kết quả hiển thị luôn giống nhau với mọi email hợp lệ.
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}

export default ForgotPasswordPage
