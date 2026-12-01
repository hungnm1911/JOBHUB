# JOBHUB Frontend

Ứng dụng React/Vite cho Guest, Candidate, Recruiter, Company Manager và Platform Admin. Production chạy tại **<https://jobhub-vn.vercel.app/>**: Vercel cài Yarn và build trực tiếp từ `frontend/`, không dùng Docker. API và Socket.IO nằm trên backend Render tại <https://jobhub-server-production.onrender.com>.

README này là bản đồ **những luồng đã nối vào frontend** tại commit `d9c041b` (2026-12-01), đồng thời hướng dẫn chạy và định vị mã. “Đã tích hợp” nghĩa là có bề mặt truy cập được trong router và luồng UI/API tương ứng; không tự động có nghĩa phiên bản đã Final Acceptance hoặc bản production đang chạy đúng commit này. [Product Specifications](../docs/product/backend/versions/) và [AI Kit Product Specifications](../docs/product/ai-kit/versions/) quyết định nghiệp vụ; [Project Status](../docs/project-status/index.md) ghi nhận tiến độ và bằng chứng xác minh. Backend route/controller là hợp đồng HTTP hiện hành.

## Mục lục

- [Tiến độ tích hợp](#tiến-độ-tích-hợp)
- [Chức năng đã tích hợp theo vai trò](#chức-năng-đã-tích-hợp-theo-vai-trò)
- [Công nghệ và tổ chức mã](#công-nghệ-và-tổ-chức-mã)
- [Chạy local](#chạy-local)
- [Biến môi trường](#biến-môi-trường)
- [Route chính](#route-chính)
- [Xác thực, dữ liệu và realtime](#xác-thực-dữ-liệu-và-realtime)
- [Lệnh phát triển và xác minh](#lệnh-phát-triển-và-xác-minh)
- [Vercel production](#vercel-production)
- [Tài liệu và giới hạn](#tài-liệu-và-giới-hạn)

## Tiến độ tích hợp

Bảng này chỉ liệt kê **bề mặt frontend đã nối UI/API**. Trạng thái nghiệm thu của từng phiên bản và bằng chứng xác minh được giữ ở các status leaf liên kết, không suy từ việc có page hay endpoint.

| Năng lực đã tích hợp | Bề mặt frontend | Tiến độ tham chiếu |
| --- | --- | --- |
| [V1](../docs/product/backend/versions/v01-account-authentication.md), [V2](../docs/product/backend/versions/v02-company-onboarding-platform-administration.md) | Đăng ký, xác thực, khôi phục phiên; Company onboarding, xác nhận phê duyệt và Admin review. | Hai [V1 FE](../docs/project-status/frontend/v01-authentication-foundation.md) và [V2 FE](../docs/project-status/frontend/v02-company-onboarding.md) ghi `IMPLEMENTED AND VERIFIED` cho phạm vi của chúng. |
| [V3](../docs/product/backend/versions/v3-company-recruitment-staff-management.md), [V5](../docs/product/backend/versions/v5-job-approval-lifecycle.md), [V6](../docs/product/backend/versions/v6-recruitment-team-responsibility-transfer.md), [V10](../docs/product/backend/versions/v10-application-assignment-recruitment-pipeline.md) | Company Manager quản lý Job/Recruiter và bàn giao; Recruiter tạo/sửa Job, quản lý team, phân công và pipeline Application. | [Company Manager workspace](../docs/project-status/frontend/company-manager-workspace.md) ghi gate 2026-11-30; [Recruiter home](../docs/project-status/frontend/recruiter-home.md) ghi gate 2026-11-29. |
| [V7](../docs/product/backend/versions/v7-candidate-profile-cv-library.md), [V8](../docs/product/backend/versions/v8-job-discovery.md), [V9](../docs/product/backend/versions/v9-candidate-direct-apply-application.md), [V16](../docs/product/backend/versions/v16-saved-jobs.md) | Candidate Profile/CV Library; Guest/Candidate tìm Job/Company; lưu Job, Apply và quản lý Application. | [V8 FE](../docs/project-status/frontend/v03-job-discovery.md) được accepted trong phạm vi focused; V7 vẫn `IN PROGRESS`, V16 vẫn `PLANNED` trên [Backend roadmap](../docs/product/backend/roadmap.md) dù UI/API đã có. |
| [V11](../docs/product/backend/versions/v11-application-conversation-chat.md), [V12](../docs/product/backend/versions/v12-interview-schedule.md), [V13](../docs/product/backend/versions/v13-notification-realtime-distribution.md) | Chat theo Application, lịch phỏng vấn và inbox/thông báo realtime. | UI/API đã nối; không có status leaf frontend riêng cho mọi luồng. Xem [Backend status](../docs/project-status/index.md#backend) và [Company Manager workspace](../docs/project-status/frontend/company-manager-workspace.md). |
| [V14](../docs/product/backend/versions/v14-candidate-search-public-cv.md), [V15](../docs/product/backend/versions/v15-job-invitation-recruiter-sourcing.md) | Recruiter tìm CV `PUBLIC`, gửi/quản lý lời mời; Candidate xem và phản hồi; preview CV snapshot và liên kết Application sau Accept. | Commit `b4e5064` (2026-12-01), [V15 status](../docs/project-status/backend/v15-job-invitation-recruiter-sourcing.md), [Recruiter API contract](../docs/engineering/recruiter-api-contract.md). |
| [V17](../docs/product/backend/versions/v17-rich-text-content-integration.md) | Editor/Viewer trên các bề mặt Company, Job và Generated CV đang dùng. | [V17 FE](../docs/project-status/frontend/v17-rich-text-content-integration.md): tích hợp theo bề mặt, chưa nghiệm thu toàn phiên bản; leaf này chưa phản ánh form Job hiện có. |
| [V18](../docs/product/backend/versions/v18-admin-communication-statistics.md) | Bàn điều hành Admin, announcements, inbox, statistics và thao tác chấm dứt tài khoản/Company. | [V18 FE](../docs/project-status/frontend/v18-admin-control-desk.md); support chat Admin–Company đã loại bỏ. |
| [AI-V04](../docs/product/ai-kit/versions/v04-cv-evaluation-improvement.md), [AI-V05](../docs/product/ai-kit/versions/v05-candidate-job-recommendation.md), [AI-V06](../docs/product/ai-kit/versions/v06-job-targeted-cv-optimization.md) | Đánh giá CV theo Job, gợi ý Job theo CV mặc định, tối ưu CV qua Preview → Diff → Commit tạo draft. | [AI-V04](../docs/project-status/ai-kit/v04-cv-evaluation-improvement.md), [AI-V05](../docs/project-status/ai-kit/v05-candidate-job-recommendation.md), [AI-V06](../docs/project-status/ai-kit/v06-job-targeted-cv-optimization.md). |

Không có màn frontend gọi riêng API Match Result của AI-V03: điểm phù hợp đang được hiển thị trong kết quả đánh giá CV/gợi ý Job. Các file page Evaluate/Optimize cũ tồn tại trong source nhưng **không được khai báo route**; luồng đang dùng bắt đầu từ Job detail. Recruiter không dùng Job Discovery công khai; `/jobs`, `/jobs/:jobId` và `/companies/:companyId` dành cho Guest/Candidate. Trang `/` chọn homepage riêng theo vai trò. Chat Admin–Company đã loại bỏ; chat gắn với Application vẫn có.

## Chức năng đã tích hợp theo vai trò

### Guest và Candidate

- Trang chủ Guest/Candidate hiển thị Job mới/Featured; tìm kiếm điều hướng sang `/jobs` với từ khóa, lĩnh vực/vị trí và địa điểm. Danh sách có lọc, sắp xếp, phân trang; Job detail và Company detail đọc dữ liệu Discovery. Hành động Apply trên Job card/detail phản ánh Application hoặc lời mời đang chờ và chỉ mở khi Job còn nhận hồ sơ theo dữ liệu API.
- Đăng ký Candidate/Company Manager, xác minh email, đăng nhập/đăng xuất, quên/đặt lại mật khẩu. Candidate quản lý Profile và CV generated/uploaded: tạo draft, upload/replace PDF, sửa nội dung/metadata, preview/download, active/default/visibility/archive theo các hành động hiện có.
- Từ Job card/detail, Candidate lưu/bỏ lưu Job hoặc Apply bằng CV; sau đăng nhập có thể tiếp tục ý định Apply. Danh sách Application và detail hỗ trợ các hành động theo trạng thái, chat Application và lịch phỏng vấn. `/candidate/saved-jobs` hiển thị danh sách đã lưu.
- `/candidate/invitations` có tìm kiếm/lọc/sắp xếp, xem CV snapshot đã được mời, Accept/Reject; Accept dẫn sang Application tương ứng. Candidate có inbox, unread count và thông báo realtime.
- Job detail mở hộp đánh giá CV theo Job; sau kết quả đánh giá có thể yêu cầu bản tối ưu, xem diff và xác nhận tạo draft. `/candidate/ai-jobs` gợi ý Job theo CV mặc định. [AI Kit README](../ai-kit/README.md#cách-ai-kit-hoạt-động) giải thích luồng phía server.

### Recruiter

- Trang `/` ưu tiên Job nội bộ Company, Application gần đây và thông báo; `/recruiter/jobs` và `/recruiter/participating` quản lý phạm vi Job liên quan. Có màn tạo/sửa Job, chi tiết Job, Recruitment Team, Application list/detail, phân công, pipeline, chat và lịch phỏng vấn theo quyền hiện hành.
- `/recruiter/candidates` tìm CV công khai và preview CV để gửi Job Invitation. `/recruiter/invitations` hiển thị lời mời do chính Recruiter gửi, có tìm kiếm/lọc/sắp xếp/phân trang và xem CV snapshot; chi tiết Job có tab lời mời cho Primary Recruiter, gồm Revoke khi hợp lệ. Lời mời đã Accept liên kết đến Application theo quyền hiện tại của người xem.
- Có inbox Notification và màn đổi mật khẩu. Navigation Recruiter không dẫn vào Discovery Job/Company công khai.

### Company Manager

- Sau đăng ký, `/onboarding/company` lưu hồ sơ nháp, upload logo/banner, xem lại và gửi xét duyệt; link xác nhận phê duyệt có route riêng. Khi đã active, `/` hiển thị Job chờ duyệt, Job đang published, Recruiter mới và Company của mình.
- `/company/jobs` có danh sách/detail, quyết định duyệt/từ chối/đóng Job, xem team và phân công Application. `/company/recruiters` có tạo/sửa Recruiter, gửi email kích hoạt/đặt lại mật khẩu, khóa/mở khóa/chấm dứt và màn bàn giao trách nhiệm khi cần. `/company/profile` sửa hồ sơ đang hoạt động.
- `/company/notifications` và chuông header đọc inbox, unread count, đánh dấu đã đọc; dữ liệu được đọc lại qua HTTP khi có sự kiện realtime hoặc quay lại tab.

### Platform Admin

- `/admin` là bàn điều hành; các màn còn lại gồm hồ sơ Company chờ xét duyệt và quyết định snapshot, tài khoản/detail, Company/detail, danh mục Field/Position, announcement, inbox và statistics. Danh sách dùng truy vấn server cho tìm/lọc/sắp xếp/phân trang theo API tương ứng.
- Announcement có soạn, preview/xác nhận publish và theo dõi tiến độ phân phối. Statistics hiển thị bốn tổng và sáu breakdown trạng thái hiện tại; chart dùng Recharts. Admin có thao tác chấm dứt Candidate/Recruiter hoặc Company với xác nhận danh tính; Manager được xử lý qua Company. Không có thao tác khóa/mở khóa Admin trong UI hiện tại.

### Tích hợp dùng chung

Rich Text Editor/Viewer đã được nối vào Company onboarding/profile và các bề mặt hiển thị Company, mô tả Job trong form Recruiter và các màn đọc Job, cùng các trường nội dung Generated CV. Viewer xử lý HTML an toàn và có fallback plain text cho dữ liệu cũ. Route `/rich-text-preview` chỉ được thêm trong môi trường development; nó là công cụ kiểm tra editor/viewer, không phải màn nghiệp vụ production. Chi tiết phạm vi và xác minh nằm ở [V17 FE status](../docs/project-status/frontend/v17-rich-text-content-integration.md).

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

Các bảng dưới đây mô tả route **đang được khai báo** trong [`src/routes/`](src/routes/). Đoạn bắt đầu bằng `:` là tham số URL. Guard ở frontend điều hướng theo phiên và vai trò; backend quyết định quyền đọc/ghi. Resource API modules nằm trong [`src/apis/`](src/apis/); backend route/controller là nguồn hiện hành cho method, request và response.

### Public và Guest

| Route | Chức năng |
| --- | --- |
| `/` | Trang chủ Guest/Candidate với Job mới, Featured và lối vào tìm kiếm; khi đăng nhập Recruiter hoặc Company Manager thì hiện trang chủ nội bộ tương ứng. Admin có phiên đã khôi phục được điều hướng về `/admin`. |
| `/jobs` | Tìm Job công khai với bộ lọc, sắp xếp và phân trang cho Guest/Candidate. |
| `/jobs/:jobId` | Đọc chi tiết Job; Candidate có các hành động Apply, lưu Job và đánh giá CV theo Job. |
| `/companies/:companyId` | Đọc hồ sơ Company và danh sách Job công khai của Company. |
| `/login` | Đăng nhập; tiếp tục đích điều hướng hợp lệ sau khi có phiên. |
| `/register` | Chọn loại tài khoản để đăng ký. |
| `/register/candidate` | Đăng ký tài khoản Candidate. |
| `/register/company` | Đăng ký Company Manager và bắt đầu onboarding. |
| `/forgot-password` | Gửi yêu cầu đặt lại mật khẩu. |
| `/reset-password` | Đặt mật khẩu mới từ liên kết khôi phục. |
| `/verify-email` | Xử lý liên kết xác minh email. |
| `/activate-recruiter` | Recruiter thiết lập mật khẩu từ liên kết kích hoạt. |
| `/confirm-company-approval` | Company Manager xác nhận phê duyệt qua liên kết được gửi. |

`/jobs`, `/jobs/:jobId` và `/companies/:companyId` chỉ dành cho Guest/Candidate trong điều hướng hiện tại; Recruiter và Company Manager dùng trang chủ nội bộ tại `/`.

### Candidate

| Route | Chức năng |
| --- | --- |
| `/candidate/profile` | Xem và cập nhật hồ sơ ứng viên. |
| `/candidate/cvs` | Quản lý thư viện CV generated/uploaded: xem trước, tải xuống, sửa, đặt mặc định, đổi visibility, thay PDF hoặc archive theo trạng thái. |
| `/candidate/cvs/create` | Tạo CV generated dạng draft và nhập nội dung CV. |
| `/candidate/applications` | Xem danh sách Application của mình. |
| `/candidate/applications/:applicationId` | Xem Application, CV đã nộp, Availability, lịch phỏng vấn và các hành động được phép như thay CV hoặc rút đơn. |
| `/candidate/invitations` | Xem/lọc lời mời, preview CV snapshot đã được mời và Accept/Reject. |
| `/candidate/saved-jobs` | Xem Job đã lưu và bỏ lưu. |
| `/candidate/messages` | Đọc và gửi tin nhắn trong Conversation thuộc Application. |
| `/candidate/notifications` | Xem inbox Notification và trạng thái đã đọc. |
| `/candidate/ai-jobs` | Nhận gợi ý Job dựa trên CV mặc định. |

### Recruiter

| Route | Chức năng |
| --- | --- |
| `/recruiter/jobs` | Xem Job trong phạm vi Recruiter và điều hướng đến tạo/chi tiết Job. |
| `/recruiter/jobs/new` | Tạo Job draft và gửi duyệt khi đủ điều kiện. |
| `/recruiter/jobs/:jobId` | Xem Job nội bộ, team, Application và lời mời theo quyền hiện tại. |
| `/recruiter/jobs/:jobId/edit` | Sửa Job đang được phép chỉnh. |
| `/recruiter/jobs/:jobId/applications/:applicationId` | Xem hồ sơ Application theo Job và thao tác phân công trong phạm vi Primary Recruiter. |
| `/recruiter/participating` | Xem Job mình tham gia; `?tab=invitations` mở danh sách Invitation do chính mình gửi. |
| `/recruiter/my-applications` | Xem danh sách Application được giao cho mình. |
| `/recruiter/my-applications/:applicationId` | Xử lý Application được giao: pipeline, lịch phỏng vấn và chat theo quyền. |
| `/recruiter/invitations` | Theo dõi tất cả Invitation do chính mình gửi, lọc/sắp xếp, preview CV snapshot và mở Application sau Accept khi có quyền. |
| `/recruiter/messages` | Xem các Conversation thuộc Application mình được phép tham gia. |
| `/recruiter/candidates` | Tìm CV `PUBLIC` và bắt đầu gửi Job Invitation từ CV phù hợp. |
| `/recruiter/candidates/:cvId` | Xem chi tiết/preview CV công khai trong phạm vi Candidate Search. |
| `/recruiter/notifications` | Xem inbox Notification của Recruiter. |
| `/recruiter/change-password` | Đổi mật khẩu Recruiter. |

### Company Manager

| Route | Chức năng |
| --- | --- |
| `/onboarding/company` | Hoàn thiện hồ sơ Company, upload ảnh, lưu nháp, xem lại và gửi xét duyệt trước khi kích hoạt. |
| `/company/jobs` | Xem và lọc Job của Company, gồm các Job đang chờ quyết định. |
| `/company/jobs/:jobId` | Xem Job, duyệt/từ chối/đóng khi hợp lệ, xem team và phân công Application. |
| `/company/recruiters` | Xem và tìm Recruiter thuộc Company. |
| `/company/recruiters/new` | Tạo Recruiter và gửi email kích hoạt. |
| `/company/recruiters/:recruiterId` | Xem/sửa thông tin Recruiter, gửi lại email kích hoạt hoặc đặt lại mật khẩu, mở khóa khi hợp lệ. |
| `/company/recruiters/:recruiterId/handover` | Chọn người thay thế và xác nhận bàn giao trước khi khóa/chấm dứt Recruiter nếu cần; `?intent=lock` hoặc `?intent=terminate` chọn hành động. |
| `/company/profile` | Xem và cập nhật hồ sơ Company đang hoạt động. |
| `/company/notifications` | Xem inbox Notification của Company Manager. |

### Platform Admin

| Route | Chức năng |
| --- | --- |
| `/admin` | Tổng quan đăng ký Company và lối vào các hồ sơ cần xét duyệt. |
| `/admin/company-registrations` | Xem/tìm/lọc danh sách hồ sơ Company; `?stage=` chọn giai đoạn xét duyệt. |
| `/admin/company-registrations/:companyId` | Xem snapshot hồ sơ đăng ký và quyết định duyệt hoặc từ chối. |
| `/admin/accounts` | Xem/tìm/lọc tài khoản, gồm thao tác chấm dứt cho đối tượng hợp lệ. |
| `/admin/accounts/:userId` | Xem chi tiết tài khoản và xác nhận chấm dứt khi hợp lệ. |
| `/admin/companies` | Xem/tìm/lọc Company và thao tác chấm dứt khi hợp lệ. |
| `/admin/companies/:companyId` | Xem chi tiết Company, Recruiter liên quan và xác nhận chấm dứt khi hợp lệ. |
| `/admin/categories` | Xem danh mục Field/Position và tạo mục mới. |
| `/admin/announcements` | Soạn, xem trước, publish announcement và theo dõi tiến độ phân phối. |
| `/admin/notifications` | Xem inbox Notification của Admin. |
| `/admin/statistics` | Xem tổng số và breakdown trạng thái hiện tại của Users, Companies, Jobs và Applications. |

### Route điều hướng và development

| Route | Chức năng |
| --- | --- |
| `/candidate` | Chuyển về `/`. |
| `/candidate/ai-center` | Chuyển về `/candidate/ai-jobs`. |
| `/candidate/ai-center/evaluate` | Chuyển về `/jobs`; đánh giá CV hiện mở từ Job detail, không có workspace riêng tại URL này. |
| `/candidate/ai-center/optimize` | Chuyển về `/jobs`; tối ưu CV hiện mở từ kết quả đánh giá trên Job detail. |
| `/recruiter` | Chuyển về `/recruiter/jobs`. |
| `/rich-text-preview` | Chỉ có trong development; kiểm tra Editor/Viewer Rich Text, không phải màn nghiệp vụ production. |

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
