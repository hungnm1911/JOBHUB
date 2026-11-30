# JOBHUB Frontend

Ứng dụng React/Vite cho Guest, Candidate, Recruiter, Company Manager và Platform Admin. Production chạy tại **<https://jobhub-vn.vercel.app/>**: Vercel cài Yarn và build trực tiếp từ `frontend/`, không dùng Docker. API và Socket.IO nằm trên backend Render tại <https://jobhub-server-production.onrender.com>.

README này hướng dẫn chạy và định vị mã. [Backend Product Specifications](../docs/product/backend/versions/) quy định nghiệp vụ của các màn hình; [Frontend Project Status](../docs/project-status/index.md#frontend) ghi nhận phần đã làm và giới hạn xác minh. Route, API và dữ liệu hiện hành phải được đối chiếu với mã frontend/backend khi tích hợp.

## Chức năng hiện có

| Khu vực | Màn hình và luồng chính |
| --- | --- |
| Guest/Candidate | Trang chủ, tìm/chi tiết Job và Company, đăng ký/đăng nhập, xác minh email, khôi phục mật khẩu, Candidate Profile và CV Library |
| Candidate tuyển dụng | Lưu Job, Apply, Application detail, Invitation, chat, Notification, AI Match/Evaluate/Job Recommendation và tối ưu CV bằng Preview → Diff → Commit |
| Recruiter | Trang chủ ưu tiên Job nội bộ của Company, Job editor/team, pipeline/Application, chat, tìm CV `PUBLIC`, Notification và đổi mật khẩu |
| Company Manager | Onboarding và hồ sơ Company, Job, Recruiter và bàn giao, Notification |
| Platform Admin | Bàn điều hành, duyệt Company, quản lý tài khoản/Company/Category, announcement, inbox và thống kê snapshot với Recharts |

Recruiter không có quyền truy cập Job Discovery công khai; `/jobs`, `/jobs/:jobId` và `/companies/:companyId` là bề mặt Guest/Candidate. Chat hỗ trợ Admin–Company đã được loại bỏ ngày 2026-11-29; chat gắn với Application vẫn có. V17 Rich Text được tích hợp theo từng bề mặt, nhưng trạng thái toàn phiên bản chưa hoàn tất. Với mỗi chức năng, xem [status leaf phù hợp](../docs/project-status/index.md) trước khi kết luận Final Acceptance hoặc kiểm tra production đã hoàn chỉnh.

Các hành động AI trên Job detail/Candidate AI Center được giải thích theo góc nhìn ứng viên và luồng xử lý trong [AI Kit README](../ai-kit/README.md#cách-ai-kit-hoạt-động).

## Công nghệ và tổ chức mã

React 19, React Router 7, Redux Toolkit, Vite 8, Tailwind CSS 4, shadcn/ui/Radix, React Hook Form, Zod, Axios, Socket.IO Client, Sonner và Recharts. Dùng Yarn Classic 1.x với [`yarn.lock`](yarn.lock).

```text
src/
├── apis/           # Resource API modules và Axios client duy nhất
├── components/     # Layout, common components và UI primitives
├── features/       # Luồng nghiệp vụ, hook và component thuộc feature
├── pages/          # Route pages
├── routes/         # Browser router, route groups và guards
├── socket/         # Socket.IO client và subscriptions
├── store/          # Redux store và slices
├── styles/         # Theme và global styles
├── utils/          # Constants, gồm VITE_* reader duy nhất
└── validation/     # Zod schemas và React Hook Form integration
```

[`src/routes/index.jsx`](src/routes/index.jsx) sở hữu browser router. `ProtectedRoute`, `GuestRoute` và `RoleRoute` điều hướng sau khi auth bootstrap resolve; backend vẫn quyết định quyền truy cập thực tế. Axios client quản lý Bearer token, refresh single-flight, retry và lỗi chuẩn hóa. Socket.IO kết nối theo phiên xác thực; Notification, Message và Conversation state được đồng bộ lại bằng HTTP khi cần. Toaster, store và cấu hình môi trường có một owner chung theo [Frontend Engineering Conventions](../docs/engineering/frontend-conventions.md) và [Frontend Sources of Truth](../docs/engineering/frontend-source-of-truth.md).

## Chạy local

Cần Node.js 22.x, Yarn Classic 1.x và backend đang chạy với MongoDB replica set/Atlas, Cloudinary, SMTP theo [Backend README](../backend/README.md). Từ root repository:

```bash
cd frontend
yarn install --frozen-lockfile
cp .env.example .env
yarn dev
```

Mở <http://localhost:5173/>. File `.env.example` trỏ API và Socket.IO đến backend local ở port `8000`. Backend cần `CORS_ALLOWED_ORIGINS=http://localhost:5173`. Nếu trước đó đang chạy Docker Compose, dừng các service chiếm port trước khi chạy trực tiếp trên host.

Có thể chạy development stack qua Docker từ root bằng `docker compose up -d --build`; [README root](../README.md#docker-cho-development) mô tả volume, đồng bộ dependency và các biến origin. AI Kit vẫn là package trong backend process, không có container/service riêng.

## Biến môi trường

| Biến | Local trong `.env.example` | Production Vercel |
| --- | --- | --- |
| `VITE_APP_ENV` | `development` | `production` |
| `VITE_API_BASE_URL` | `http://localhost:8000/api` | `https://jobhub-server-production.onrender.com/api` |
| `VITE_SOCKET_URL` | `http://localhost:8000` | `https://jobhub-server-production.onrender.com` |

[`src/utils/constant.js`](src/utils/constant.js) là nơi đọc `VITE_*`. Giá trị được đóng vào JavaScript lúc **build**, nên thay URL cần redeploy. Mọi `VITE_*` đều công khai trong browser bundle: không đưa JWT, MongoDB, SMTP, Cloudinary hoặc AI provider secret vào đây. Production origin trên backend phải là `https://jobhub-vn.vercel.app` trong `CORS_ALLOWED_ORIGINS` và `FRONTEND_BASE_URL`.

## Route chính

| Nhóm | Ví dụ route |
| --- | --- |
| Public/Guest | `/`, `/jobs`, `/jobs/:jobId`, `/companies/:companyId`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` |
| Candidate | `/candidate/profile`, `/candidate/cvs`, `/candidate/applications`, `/candidate/saved-jobs`, `/candidate/invitations`, `/candidate/messages`, `/candidate/notifications`, `/candidate/ai-jobs` |
| Recruiter | `/recruiter/jobs`, `/recruiter/participating`, `/recruiter/my-applications`, `/recruiter/messages`, `/recruiter/candidates`, `/recruiter/notifications` |
| Company Manager | `/onboarding/company`, `/company/jobs`, `/company/recruiters`, `/company/profile`, `/company/notifications` |
| Platform Admin | `/admin`, `/admin/company-registrations`, `/admin/accounts`, `/admin/companies`, `/admin/categories`, `/admin/announcements`, `/admin/notifications`, `/admin/statistics` |

Danh sách và guards đầy đủ ở [`src/routes/`](src/routes/). Resource API modules nằm trong [`src/apis/`](src/apis/); backend route/controller là nguồn hiện hành cho method, request và response. Candidate Saved Jobs đã có UI/API, nhưng [Backend roadmap](../docs/product/backend/roadmap.md) vẫn ghi V16 `PLANNED`; không coi đây là tuyên bố nghiệm thu phiên bản.

## Xác thực, dữ liệu và realtime

Auth bootstrap khôi phục phiên từ storage trước khi các guard quyết định route. Login lưu session client, các protected request gắn access token theo khai báo, refresh dùng một luồng chung khi token hết hạn và logout xóa trạng thái client. Các link xác minh email, xác nhận Company, kích hoạt Recruiter và reset password đi qua route riêng. Auth client không thay thế backend authorization; chi tiết owner nằm trong [`src/features/authentication/`](src/features/authentication/) và [V1 frontend status](../docs/project-status/frontend/v01-authentication-foundation.md).

Các resource API module gọi backend qua Axios client thống nhất, nhận lỗi được chuẩn hóa để page/feature hiển thị trạng thái loading, empty và error. URL API production phải kết thúc bằng `/api`; URL Socket.IO dùng origin backend không có `/api`. `X-Request-Id` từ backend giúp đối chiếu lỗi browser với server log. Khi Socket.IO reconnect hoặc cần dữ liệu authoritative, các feature đọc lại HTTP; realtime event chỉ báo thay đổi, không thay thế bản ghi bền vững.

Form nghiệp vụ dùng React Hook Form/Zod và validation owner trong [`src/validation/`](src/validation/). Client validation và route guards chỉ hỗ trợ trải nghiệm; quyền và invariant do backend kiểm tra. UI dùng theme trong [`src/styles/`](src/styles/), component dùng chung trong [`src/components/`](src/components/) và Sonner Toaster ở application root. Màn Admin Statistics lazy-load chart; bảng số liệu vẫn trình bày các breakdown hiện tại. Không có API time series hay bộ lọc thời gian cho chart này.

## Lệnh phát triển và xác minh

Chạy trong `frontend/`:

```bash
yarn dev
yarn lint
yarn build
yarn verify:agent
```

[`package.json`](package.json) còn có các suite tập trung như `test:auth`, `test:recruiter-home`, `test:company-manager`, `test:rich-text`, `test:candidate-cvs`, `test:cv-optimization-proposal`, `test:admin-retirement` và `test:admin-ui`. `verify:agent` chạy tất cả suite được liệt kê trong script, ESLint và Vite production build. Trên Node 24, test harness hiện có có thể cần `NODE_OPTIONS=--no-experimental-global-navigator yarn verify:agent` theo [Admin status](../docs/project-status/frontend/v18-admin-control-desk.md). Gate không thay thế browser/E2E, accessibility hoặc kiểm tra backend production.

## Vercel production

Frontend đã deploy tại <https://jobhub-vn.vercel.app/> bằng Vercel **không qua Docker**. Thiết lập Vercel: Root Directory `frontend`, Production Branch `main`, Node.js 22.x và ba `VITE_*` production như bảng trên. [`vercel.json`](vercel.json) dùng `yarn install --frozen-lockfile`, `yarn build`, output `dist`, SPA rewrite về `index.html` (trừ asset path) và `ignoreCommand` để bỏ qua build ở nhánh khác `main`. Không có GitHub Actions chạy gate trước deploy trong repository.

Nếu đổi backend origin, cập nhật cả `VITE_API_BASE_URL` và `VITE_SOCKET_URL`, rồi redeploy Vercel. Backend Render cần cho phép Vercel origin trong CORS và Socket.IO. `yarn preview` chỉ xem bundle local; Vercel phục vụ `dist/` production. Lần kiểm tra HTTP ngày 2026-11-29: trang `/` trả `200 text/html`, entry bundle chứa hai Render origin, API response cho phép Vercel origin qua CORS. Chưa có bằng chứng trong lần kiểm tra này cho auth, Socket.IO, email, upload hoặc luồng nghiệp vụ production.

Khi dùng Docker development, `node_modules` nằm trong named volume. Sau khi đổi `package.json`/`yarn.lock` ngoài container, từ root chạy `yarn deps:sync:frontend` và `yarn restart:frontend`; rebuild image đơn lẻ không cập nhật volume cũ. Nếu trình duyệt đã cache lỗi `React.lazy` do module mới chưa cài, tải lại trang sau khi đồng bộ.

## Tài liệu và giới hạn

- [Project Status](../docs/project-status/index.md): trạng thái, phần hoãn và verification từng khu vực frontend.
- [Backend Product Roadmap](../docs/product/backend/roadmap.md), [Product Specifications](../docs/product/backend/versions/) và [Data Contracts](../docs/data/backend/versions/): yêu cầu nghiệp vụ và dữ liệu.
- [Frontend Design Contract](../docs/engineering/frontend-design-contract.md), [Architecture](../docs/engineering/architecture.md) và [Frontend Conventions](../docs/engineering/frontend-conventions.md): thiết kế, layer và ownership.
- [Backend README](../backend/README.md): API, realtime, hạ tầng và deploy server.

Frontend gate hiện kiểm tra các Node test tập trung, lint và build; không có browser test harness tổng quát hoặc deterministic architecture verifier. Các trạng thái acceptance của Company Manager, V17, AI và V18 được ghi riêng trong status leaf, không suy từ production deploy hoặc từ việc có trang trong router.


Admin chỉ hiển thị thao tác chấm dứt: icon UserX đỏ ở danh sách và nút đỏ/chữ
trắng ở chi tiết, chung hộp xác nhận tên/email và hậu quả. Candidate/Recruiter
được xử lý trực tiếp; Manager qua doanh nghiệp. Giữ dữ liệu và lịch sử, không có
khôi phục. Company API dùng POST `/platform-admin/companies/:companyId/terminate`;
`/lock` cũ không còn. Trạng thái LOCKED cũ vẫn được đọc; không xóa enum dữ liệu.
