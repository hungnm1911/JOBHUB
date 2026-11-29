<div align="center">

# JOBHUB

### Nền tảng tuyển dụng full-stack cho ứng viên và doanh nghiệp

Backend nghiệp vụ bằng Express/MongoDB, frontend bằng React/Vite và phân phối realtime qua Socket.IO.

`React 19` · `Vite 8` · `Express 5` · `MongoDB` · `Socket.IO` · `Tailwind CSS 4`

[Backend](backend/README.md) · [Frontend](frontend/README.md) · [AI Kit](ai-kit/README.md) · [Backend Product Roadmap](docs/product/backend/roadmap.md) · [AI Kit Roadmap](docs/product/ai-kit/roadmap.md) · [Project Status](docs/project-status/index.md) · [Architecture](docs/engineering/architecture.md)

</div>

---

JOBHUB hỗ trợ toàn bộ chuỗi tuyển dụng từ quản lý tài khoản và Company, đăng Job, tìm kiếm việc/CV, ứng tuyển, phân công Application, pipeline, chat, lịch phỏng vấn, thông báo đến Job Invitation.

Ứng dụng đang chạy tại [jobhub-vn.vercel.app](https://jobhub-vn.vercel.app/) (frontend Vercel, build trực tiếp từ `frontend/`) và [jobhub-server-production.onrender.com](https://jobhub-server-production.onrender.com/api/) (backend Render, build bằng `backend/Dockerfile`). Frontend hiện có các workspace Candidate, Recruiter, Company Manager và Platform Admin; AI Kit chạy cùng tiến trình backend.

> [!IMPORTANT]
> README này là cổng vào kỹ thuật của repository. Backend và các Frontend surface dùng [Backend Product Specifications](docs/product/backend/versions/) cùng [Backend Data Contracts](docs/data/backend/versions/); AI Kit dùng [AI Kit roadmap](docs/product/ai-kit/roadmap.md), [Product Specifications](docs/product/ai-kit/versions/) và [Data Contracts](docs/data/ai-kit/versions/). [Engineering docs](docs/engineering/) quyết định kiến trúc/owner, còn [Project Status](docs/project-status/index.md) ghi nhận trạng thái triển khai cùng bằng chứng xác minh.

## Mục lục

- [Tổng quan](#tổng-quan)
- [AI Kit trong đồ án](#ai-kit-trong-đồ-án)
- [Trạng thái sản phẩm](#trạng-thái-sản-phẩm)
- [Chức năng chính](#chức-năng-chính)
- [Kiến trúc hệ thống](#kiến-trúc-hệ-thống)
- [Công nghệ](#công-nghệ)
- [Cấu trúc repository](#cấu-trúc-repository)
- [Yêu cầu hệ thống](#yêu-cầu-hệ-thống)
- [Quick start](#quick-start)
- [Cấu hình môi trường](#cấu-hình-môi-trường)
- [Các lệnh thường dùng](#các-lệnh-thường-dùng)
- [API và realtime](#api-và-realtime)
- [Kiểm thử và xác minh](#kiểm-thử-và-xác-minh)
- [Quy tắc phát triển](#quy-tắc-phát-triển)
- [Triển khai production](#triển-khai-production)
- [Tài liệu nguồn chuẩn](#tài-liệu-nguồn-chuẩn)
- [Giấy phép](#giấy-phép)

## Tổng quan

| Ứng dụng | Vai trò | Trạng thái hiện tại | Tài liệu |
| --- | --- | --- | --- |
| Backend | REST API, nghiệp vụ, MongoDB, worker và Socket.IO | V1–V6, V9–V15 và V18 hoàn tất verification; V7/V17 đang triển khai, V8 có baseline và phần mở rộng được nghiệm thu theo phạm vi riêng | [Backend README](backend/README.md) |
| Frontend | Website và workspace theo vai trò | Có luồng xác thực, tìm Job, Candidate CV/Application/AI, Recruiter, Company Manager và Admin; mức nghiệm thu từng phần khác nhau | [Frontend README](frontend/README.md) |
| AI Kit | Package riêng `@jobhub/ai-kit` trong backend process | AI-V01–V06 đã có phần triển khai; acceptance và verification khác nhau theo phiên bản | [AI Kit README](ai-kit/README.md) · [AI Kit status](docs/project-status/index.md#ai-kit) |

### Điểm nổi bật

- Business workflows có transaction và concurrency guards trên MongoDB replica set.
- Phân quyền theo Candidate, Recruiter, Company Manager và Platform Admin.
- CV generated/uploaded, snapshot CV khi apply và lưu trữ Cloudinary có kiểm soát.
- Chat, Notification và Conversation state được fan-out realtime sau durable commit.
- Background worker phục hồi Notification và vật chất hóa Job Invitation hết hạn.
- Request tracing xuyên HTTP bằng `X-Request-Id` và structured logging ở production.
- Kiến trúc frontend có canonical owner cho router, Redux, Axios, Socket.IO, validation và theme.
- Cổng verification riêng cho backend, AI Kit và frontend.

## AI Kit trong đồ án

AI Kit là phase hỗ trợ ứng viên **hiểu CV của mình phù hợp với công việc nào, cần cải thiện gì và có thể chuẩn bị một bản CV riêng cho Job đã chọn**. Ứng viên chủ động yêu cầu từng thao tác; kết quả AI là thông tin tham khảo để họ quyết định chỉnh sửa hoặc ứng tuyển. AI Kit không tự nộp hồ sơ hay quyết định tuyển dụng.

| Use case | Ứng viên thực hiện | Kết quả nhận được |
| --- | --- | --- |
| [Chấm điểm CV theo Job](ai-kit/README.md#chấm-điểm-cv-theo-job-ai-v03) | Chọn một Job và CV của mình | Điểm phù hợp 0–100, điểm của năm nhóm tiêu chí và mức đóng góp của từng nhóm |
| [Đánh giá CV và gợi ý cải thiện](ai-kit/README.md#đánh-giá-cv-và-gợi-ý-cải-thiện-ai-v04) | Yêu cầu đánh giá CV với Job đã chọn | Điểm, nhận xét tổng quan, nhận xét từng tiêu chí và góp ý theo nội dung CV |
| [Tối ưu CV cho một Job](ai-kit/README.md#tối-ưu-cv-theo-job-ai-v06) | Xem đề xuất, so sánh bản trước/sau rồi xác nhận lưu | Một **Generated CV Draft mới** để tiếp tục xem và chỉnh sửa; CV nguồn giữ nguyên |
| [Tìm việc phù hợp](ai-kit/README.md#tìm-việc-phù-hợp-ai-v05) | Đặt CV mặc định và yêu cầu gợi ý | Tối đa 10 Job đang đủ điều kiện hiển thị, xếp theo điểm phù hợp, kèm lý do |

Về kỹ thuật, AI-V01/V02 chuẩn hóa Job, Generated CV hoặc Uploaded PDF CV thành dữ liệu có cấu trúc. AI-V03 dùng LLM đối chiếu kỹ năng với bằng chứng trong CV, rồi dùng quy tắc xác định để tính điểm theo năm tiêu chí; AI-V04 thêm phản hồi; AI-V05 dùng tìm kiếm ngữ nghĩa để chọn Job ứng viên trước khi chấm điểm; AI-V06 tạo đề xuất nội dung CV để ứng viên xem trước. Backend giữ quyền truy cập, nguồn dữ liệu và việc lưu Draft; AI Kit là package chạy cùng backend process. Xem [luồng kỹ thuật và giới hạn từng use case](ai-kit/README.md#cách-ai-kit-hoạt-động).

Trạng thái từng phiên bản khác nhau: AI-V03 đã được chấp nhận, AI-V04 được chấp nhận về Product/Functional nhưng còn thiếu full Backend gate của phase, AI-V05 đang chờ Final Acceptance, và AI-V06 đã được chấp nhận cho luồng Preview → Diff → Commit với giới hạn kiểm chứng đã ghi nhận. [AI Kit Project Status](docs/project-status/index.md#ai-kit) là nguồn theo dõi bằng chứng mới nhất.

## Trạng thái sản phẩm

Theo [Backend Product Roadmap](docs/product/backend/roadmap.md):

| Phiên bản | Phạm vi | Trạng thái |
| --- | --- | --- |
| V1 | Tài khoản và vòng đời xác thực | `COMPLETED AND VERIFIED` |
| V2 | Company onboarding và quản trị cấp nền tảng | `COMPLETED AND VERIFIED` |
| V3 | Quản lý nhân sự tuyển dụng của Company | `COMPLETED AND VERIFIED` |
| V4 | Danh mục chuẩn của nền tảng | `COMPLETED AND VERIFIED` |
| V4.1 | Migration Location sang danh mục hành chính Việt Nam hai cấp | `COMPLETED / ACCEPTED` |
| V4.2 | Structured Salary, Metadata Catalog và Candidate Skill Keyword Search | `COMPLETED / ACCEPTED` |
| V5 | Job và vòng đời phê duyệt Job | `COMPLETED AND VERIFIED` |
| V6 | Recruitment Team và chuyển giao trách nhiệm | `COMPLETED AND VERIFIED` |
| V7 | Candidate Profile và thư viện CV | `IN PROGRESS` |
| V8 | Job Discovery | Baseline `COMPLETED AND VERIFIED`; Featured `ACCEPTED` trong phạm vi tập trung; Recruiter Discovery đã loại bỏ |
| V9 | Candidate chủ động Apply và tạo Application | `COMPLETED AND VERIFIED` |
| V10 | Phân công Application và Recruitment Pipeline | `COMPLETED AND VERIFIED` |
| V11 | Conversation và Chat thuộc Application | `COMPLETED AND VERIFIED` |
| V12 | Interview Schedule | `COMPLETED AND VERIFIED` |
| V13 | Notification và phân phối realtime | `COMPLETED AND VERIFIED` |
| V14 | Candidate Search trên CV `PUBLIC` | `COMPLETED AND VERIFIED` |
| V15 | Job Invitation và nhánh Recruiter săn ứng viên | `COMPLETED AND VERIFIED` |
| V16 | Saved Jobs | `PLANNED` |
| V17 | Rich Text Content Integration | `READY FOR IMPLEMENTATION` trên roadmap; các slice backend/frontend đang triển khai |
| V18 | Admin announcements và platform statistics | `COMPLETED AND VERIFIED` |

> [!NOTE]
> Bảng theo [Backend roadmap](docs/product/backend/roadmap.md). V16 vẫn ghi `PLANNED` ở roadmap dù mã đã có API/UI Saved Jobs; xem [Product Specification V16](docs/product/backend/versions/v16-saved-jobs.md), route backend và [frontend status](docs/project-status/frontend/v03-job-discovery.md) trước khi coi phiên bản đã nghiệm thu. Trạng thái chi tiết và giới hạn xác minh thuộc các [status leaf](docs/project-status/index.md), không suy từ sự hiện diện của route.

Ý nghĩa trạng thái:

- `IN PROGRESS`: đã bắt đầu triển khai nhưng toàn bộ phạm vi chưa hoàn tất xác minh.
- `COMPLETED AND VERIFIED`: phạm vi được phê duyệt đã triển khai và vượt qua verification bắt buộc.
- `COMPLETED / ACCEPTED`: đã qua thêm Final Acceptance Review.
- `PLANNED`: nhãn trên roadmap chưa xác nhận phiên bản đã được phê duyệt/hoàn tất; không suy diễn nghiệm thu từ route hoặc tiêu đề phiên bản.

## Chức năng chính

### Tài khoản và tổ chức

- Đăng ký Candidate và Company Manager.
- Xác minh email, đăng nhập, refresh session, đăng xuất và đặt lại mật khẩu.
- Company onboarding, submit/approval/confirmation và khóa Company.
- Quản lý Recruiter: tạo, kích hoạt, khóa, mở khóa, chấm dứt và chuyển giao trách nhiệm.
- Platform Admin quản lý account lifecycle, Company registration và danh mục.

### Job và tuyển dụng

- Job draft, submit, approve, reject, publish, close và expire.
- Recruitment Team với Primary/Supporting Recruiter.
- Location hai cấp, Structured Salary, Category và Experience Level.
- Job Discovery công khai với filter/sort.
- Candidate Search trên CV `PUBLIC`.

### Candidate và CV

- Candidate Profile.
- Generated CV và Uploaded PDF CV.
- Preview/download, visibility, default CV, archive và thay tệp.
- Harvard-style PDF generation với font Unicode đi kèm.

### Application pipeline

- Direct Apply hoặc tạo Application từ Job Invitation.
- Snapshot CV độc lập tại thời điểm nộp.
- Assign, reassign, take over, unassign và automatic unassign.
- Recruitment Pipeline, workspace và workload projection.
- Candidate withdraw và submitted-CV replacement.

### Tương tác và realtime

- Conversation/Message gắn với Application.
- Candidate Availability và Interview Proposal lifecycle.
- Notification bền vững, unread/open state và recovery.
- Socket.IO fan-out cho Notification, Message và Conversation state.
- Job Invitation send/read/reject/accept/revoke/expiration/invalidation.
- Candidate lưu/bỏ lưu Job; AI matching, đánh giá CV, gợi ý Job và Preview → Diff → Commit bản CV tối ưu.
- Platform Admin phát announcement, xem inbox và snapshot thống kê; chat hỗ trợ Admin–Company đã được loại bỏ.

Danh sách endpoint và boundary chi tiết nằm trong [Backend README](backend/README.md#danh-mục-endpoint).

## Kiến trúc hệ thống

```mermaid
flowchart LR
    Browser[React / Vite Frontend]
    API[Express REST API]
    Socket[Socket.IO]
    Services[Business Services]
    Workers[Background Workers]
    Mongo[(MongoDB Replica Set)]
    Cloudinary[(Cloudinary)]
    SMTP[SMTP]
    Location[Province Open API v1]
    AI[AI Kit trong backend process]

    Browser -->|HTTPS / JSON| API
    Browser <-->|Authenticated realtime| Socket
    API --> Services
    Socket <--> Services
    Workers --> Services
    Services --> Mongo
    Services --> Cloudinary
    Services --> SMTP
    Services --> Location
    Services --> AI
```

### Backend dependency direction

```text
route -> middleware -> controller -> service -> model/database
                                      |
                                      +-> approved infrastructure client/utility

entry point -> worker -> service -> model/database
service sau durable commit -> sockets facade -> authenticated user room
```

### Frontend dependency direction

```text
main -> providers -> App -> authentication bootstrap -> router
router -> route groups -> guards/layouts/pages
pages -> features + common components + UI primitives
features -> API modules / socket facade / store hooks / validation
```

Nguyên tắc cốt lõi là mỗi trách nhiệm có một canonical owner. Repository không dùng repository layer ở backend và không cho phép router/store/Axios/Socket.IO client song song ở frontend.

## Công nghệ

| Lớp | Công nghệ chính |
| --- | --- |
| Frontend runtime | React 19, React Router 7, Redux Toolkit |
| Frontend tooling | Vite 8, ESLint 10 |
| Styling/UI | Tailwind CSS 4, shadcn/ui, Radix, Lucide, Sonner, Recharts |
| Form/validation | React Hook Form, Zod |
| HTTP/realtime client | Axios, Socket.IO Client |
| Backend runtime | Node.js ES Modules, Express 5 |
| Persistence | MongoDB, Mongoose 9 |
| Realtime server | Socket.IO 4 |
| File/PDF | Cloudinary, Multer, `file-type`, `pdf-lib`, Fontkit |
| Authentication | JWT, session-bound refresh credential, bcryptjs |
| Email | Nodemailer/SMTP |
| Backend testing | Vitest, Supertest, MongoDB Memory Server |
| AI Kit | Node.js ES Modules, Codex/Gemini/Groq adapters, PDF.js, Vitest |

## Cấu trúc repository

```text
JOBHUB/
├── ai-kit/                          # Local package @jobhub/ai-kit; không có process riêng
├── backend/
│   ├── index.js                     # Process entry point
│   ├── scripts/                     # Migration và architecture verification
│   ├── src/
│   │   ├── config/                  # Env, MongoDB, Cloudinary, SMTP
│   │   ├── constants/               # Shared vocabularies/mappings
│   │   ├── controllers/             # HTTP boundary
│   │   ├── database/                # Versioned migrations và seed scaffold
│   │   ├── middlewares/             # Auth, authorization, validation, errors
│   │   ├── models/                  # Mongoose schemas/invariants
│   │   ├── routes/                  # Root và feature routers
│   │   ├── services/                # Business workflows
│   │   ├── sockets/                 # Realtime distribution
│   │   ├── utils/                   # Generic helpers/logger
│   │   └── workers/                 # Recovery/expiration schedulers
│   ├── test/                        # Unit, integration và acceptance tests
│   └── README.md
├── frontend/
│   ├── src/
│   │   ├── apis/                    # Axios client và resource APIs
│   │   ├── components/              # Common, layouts và UI primitives
│   │   ├── features/                # Feature-owned client behavior
│   │   ├── pages/                   # URL-mapped screens
│   │   ├── routes/                  # Router, route groups và guards
│   │   ├── socket/                  # Lazy Socket.IO client
│   │   ├── store/                   # Redux composition/hooks
│   │   ├── styles/                  # Tailwind/theme tokens
│   │   ├── utils/                   # Constants/shared helpers
│   │   └── validation/              # Zod/RHF provider và schemas
│   ├── test/                        # Focused feature/route/interaction Node tests
│   └── README.md
├── docs/
│   ├── product/                     # Roadmap và version specifications
│   ├── data/                        # Versioned data contracts
│   ├── engineering/                 # Architecture, conventions, owners
│   └── project-status/              # Implementation/verification snapshots
├── .agents/skills/                  # Repository-local agent workflows
├── AGENTS.md                        # Repository agent contract
└── README.md                        # Tài liệu tổng quan này
```

## Yêu cầu hệ thống

- Backend/AI Kit production dùng Node.js 22 (dependency `file-type@22` yêu cầu `>=22`); frontend Vite 8 hỗ trợ `^20.19.0` hoặc `>=22.12.0`.
- npm cho backend và `ai-kit` vì `backend/package-lock.json` và `ai-kit/package-lock.json` là lockfile được dùng trong hướng dẫn.
- Yarn Classic 1.x cho frontend vì `frontend/yarn.lock` là lockfile v1.
- MongoDB replica set hoặc MongoDB Atlas; nhiều workflow backend sử dụng multi-document transaction.
- Tài khoản Cloudinary.
- SMTP credential để gửi email.
- Truy cập Province Open API v1 cho Location catalog.
- Trình duyệt hiện đại cho frontend.

## Quick start

### Docker cho development

`compose.yaml` chạy Vite tại `http://localhost:5173` và backend/nodemon tại
`http://localhost:8000`. Mã nguồn được mount vào container để sửa code và reload
trên WSL Ubuntu, macOS hoặc Windows; dependency Node nằm trong Docker volume,
không dùng `node_modules` của hệ điều hành host. AI Kit vẫn là package local của
backend, không có service riêng.

1. Cài Docker Desktop. Trên Windows dùng WSL, bật **Settings → Resources → WSL
   Integration → Ubuntu**. Trên macOS/Windows terminal dùng Docker Desktop thông
   thường. Kiểm tra `docker compose version`.
2. Tạo `backend/.env` từ `backend/.env.example` nếu chưa có và điền cấu hình thật.
   Compose đặt `NODE_ENV=development`, `PORT=8000`, URL callback và CORS cho hai
   cổng mặc định. Không cần cài Node/Yarn trên host hay tạo `frontend/.env` hoặc
   root `.env`.
3. Từ thư mục gốc, chạy:

   ```bash
   docker compose up -d --build
   ```

Mở `http://localhost:5173` và kiểm tra API ở `http://localhost:8000/api/`.
Những lần chạy sau chỉ cần `docker compose up -d`. `docker compose down` dừng
stack. Khi dependency thay đổi, đồng bộ volume bằng các script bên dưới rồi
restart service tương ứng.

### Cài thêm thư viện trong Docker

Từ thư mục gốc, dùng các script sau nếu máy host có Yarn Classic 1.x. Backend
và AI Kit dùng npm; frontend dùng Yarn. AI Kit không có service riêng nên lệnh
của nó chạy trong container backend với thư mục làm việc `/app/ai-kit`.

```bash
yarn deps:add:backend <package>
yarn restart:backend

yarn deps:add:ai-kit <package>
yarn restart:backend

yarn deps:add:frontend <package>
yarn restart:frontend
```

Thêm `--save-dev` cho npm hoặc `--dev` cho Yarn khi cài dependency phát triển.
Nếu chỉ thay đổi manifest/lockfile bên ngoài container, chạy
`yarn deps:sync:backend`, `yarn deps:sync:ai-kit`, hoặc
`yarn deps:sync:frontend` rồi restart service tương ứng. AI Kit cần đồng bộ
trước backend khi cả hai cùng thay đổi. Các script này thao tác trên volume
`node_modules` hiện có; không cần xóa toàn bộ Docker volumes.

`docker compose up --build` không cập nhật dependency trong các named volume
đã tồn tại. Nếu backend báo thiếu native binding của `@napi-rs/canvas` hoặc
`DOMMatrix is not defined`, đồng bộ lại từ lockfile hiện tại rồi restart:

```bash
docker compose exec -T -w /app/ai-kit backend npm ci
docker compose exec -T backend npm ci
docker compose restart backend
```

Chạy backend gate trong container development:

```bash
docker compose exec -T backend npm run verify:agent
```

Stage `development` cài `libcurl4` và đặt
`MONGOMS_DISTRO=ubuntu-22.04` để MongoMemoryServer dùng binary có bản ARM64,
tránh URL Debian ARM64 trả 403. Sau khi Dockerfile thay đổi, chạy
`docker compose up -d --build backend`. Khi binary chưa có trong cache,
MongoMemoryServer cần mạng để tải; các test tạo replica set cục bộ riêng.

Backend dev dùng DNS `1.1.1.1` và `8.8.8.8` để tra SRV của Atlas, tránh DNS
router/WSL đã trả `ENODATA` trên máy phát triển này. Có thể đổi bằng
`DEV_DNS_PRIMARY`/`DEV_DNS_SECONDARY` nếu mạng chặn các DNS đó. Khi đổi cổng
hoặc truy cập từ máy khác, đặt đồng bộ `DEV_BACKEND_ORIGIN`,
`DEV_FRONTEND_ORIGIN`, `DEV_BACKEND_PORT` và `DEV_FRONTEND_PORT` trước khi chạy.
Nếu editor trên Windows không kích hoạt reload qua WSL/Docker, chạy với
`DEV_POLLING=true docker compose up --build`; polling tăng mức dùng CPU.

### Production hiện tại: frontend Vercel, backend Render

`compose.prod.yaml` dùng để kiểm tra production image trên máy cá nhân. Image
frontend Nginx là phương án host độc lập; môi trường đang dùng Vercel
build Vite trực tiếp từ `frontend/` và Render build image backend từ
`backend/Dockerfile`. Hai domain độc lập; frontend gọi trực tiếp backend qua
HTTPS cho API và Socket.IO, không phụ thuộc Docker network hay Nginx proxy.

Để kiểm tra cấu hình production trên máy cá nhân:

```bash
docker compose -f compose.prod.yaml up --build -d
```

Compose mặc định dùng `http://localhost:8080` cho frontend và
`http://localhost:8000` cho backend; không cần env ở root. Compose đọc
`backend/.env` chỉ để chạy local; khi triển khai trên cloud, đặt secret bằng
Environment/Secret Manager.
Đổi public origin không cần sửa source, nhưng Vite đóng `VITE_*` vào JavaScript
lúc **build**, nên đổi backend URL cần build/deploy lại frontend.
Compose production dùng DNS `1.1.1.1`/`8.8.8.8` khi chạy local; có thể đổi bằng
`PROD_DNS_PRIMARY`/`PROD_DNS_SECONDARY` theo mạng triển khai.

Thiết lập deployment khi chọn domain (origin HTTPS không có dấu `/` cuối):

| Nền tảng | Thiết lập |
| --- | --- |
| Vercel frontend | <https://jobhub-vn.vercel.app/>. Root Directory `frontend`; Node.js 22.x; `frontend/vercel.json` dùng Vite, Yarn lockfile, `dist`, SPA rewrite và chỉ build nhánh `main`. Đặt `VITE_APP_ENV=production`, `VITE_API_BASE_URL=https://jobhub-server-production.onrender.com/api`, `VITE_SOCKET_URL=https://jobhub-server-production.onrender.com` tại thời điểm build. Chi tiết: [Frontend README](frontend/README.md#vercel-production). |
| Render backend | <https://jobhub-server-production.onrender.com/api/>. Docker Web Service dùng `backend/Dockerfile` với build context `.` ở repository root để có cả `ai-kit/`; chạy `CMD` của production stage. Đặt `NODE_ENV=production`, `APP_BASE_URL=https://jobhub-server-production.onrender.com`, `FRONTEND_BASE_URL=https://jobhub-vn.vercel.app`, `CORS_ALLOWED_ORIGINS=https://jobhub-vn.vercel.app` và secret/biến bắt buộc theo [`backend/.env.example`](backend/.env.example). Dùng `PORT` của Render; health check `/api/`. |

`VITE_*` được đóng vào bundle khi Vercel build: thay URL backend cần redeploy frontend. Hai URL công khai đã trả HTTP 200 ở lần kiểm tra ngày 2026-11-29 (`/api/` trả JSON, `/` trả HTML); bundle Vercel chứa Render API/Socket origins và response API cho phép Vercel origin qua CORS. Lần kiểm tra này chưa xác nhận đăng nhập, Socket.IO, email, upload hay toàn bộ luồng nghiệp vụ production.

Compose không tạo MongoDB local hoặc tự chạy migration. Với database mới, đọc
hướng dẫn migration bên dưới trước khi khởi động backend. Image backend cần
process luôn chạy cho Socket.IO và worker hiện có. Kiểm tra giới hạn plan Render
đang dùng với kết nối lâu và tác vụ nền. Cấu hình SMTP và sender đã xác minh qua
environment của Render; thử gửi email thật trước khi coi email production hoạt
động. Kiểm tra riêng các thao tác dữ liệu, upload và AI provider vì HTTP 200 của
`/api/` chỉ xác nhận server đã qua startup checks, chưa xác minh các luồng đó.

### 1. Clone repository

```bash
git clone <repository-url>
cd JOBHUB
```

### 2. Cài đặt và cấu hình backend local (không Docker)

Nếu đang chạy Compose, dừng hai service trước để giải phóng cổng `8000` và
`5173`: `docker compose stop backend frontend`. Những lần chạy local sau
không cần khởi động Docker. Backend vẫn cần kết nối MongoDB replica set hoặc
Atlas đã cấu hình trong `backend/.env`.

Backend phụ thuộc local package `@jobhub/ai-kit` qua `file:../ai-kit`. `npm ci` trong `backend/` chỉ tạo symlink tới thư mục `ai-kit/` cùng cấp, không cài dependency của AI Kit, nên phải cài `ai-kit/` trước:

```bash
cd ai-kit
npm ci
cd ../backend
npm ci
# Chỉ tạo .env nếu chưa có; giữ cấu hình/secret hiện tại.
test -f .env || cp .env.example .env
```

Trong Windows PowerShell, thay dòng `test -f ...` bằng:

```powershell
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
}
```

`ai-kit/` không có process riêng; chỉ backend được khởi động.
Dependency backend và AI Kit được cài bằng `npm ci` theo npm lockfile; có thể
dùng Yarn để chạy script sau đó. Nếu `ai-kit/node_modules` trống hoặc trước
đây đã cài backend bằng Yarn Classic, chạy lại hai lệnh `npm ci` theo đúng
thứ tự trên để khôi phục dependency và symlink `@jobhub/ai-kit`.

Điền đầy đủ cấu hình trong `backend/.env`. MongoDB local phải chạy ở chế độ replica set, ví dụ URI:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/jobhub?replicaSet=rs0
```

Với database hoàn toàn mới, áp strict Structured Salary guard trước lần startup đầu tiên:

```bash
node scripts/run-migration.js v42-legacy-salary-cutover --preflight
node scripts/run-migration.js v42-legacy-salary-cutover
```

Khởi tạo Experience Level dataset nếu database chưa có:

```bash
node scripts/run-migration.js v4-experience-level-dataset
```

Chạy backend:

```bash
yarn dev
```

Backend mặc định phục vụ REST API và Socket.IO tại `http://localhost:8000`.
Sau lần cài đặt đầu tiên, chỉ cần `cd backend && yarn dev` từ repository root.

> [!WARNING]
> Không chạy các migration lịch sử khác một cách máy móc trên database có dữ liệu. Đọc status/data contract tương ứng, backup và chạy preflight khi được hỗ trợ.

### 3. Cài đặt và chạy frontend

Mở terminal thứ hai từ repository root:

```bash
cd frontend
yarn install --frozen-lockfile
test -f .env || cp .env.example .env
yarn dev
```

Frontend mặc định chạy tại `http://localhost:5173` và cấu hình mẫu gọi backend tại port `8000`.
Trong Windows PowerShell, tạo `.env` bằng ví dụ `Test-Path` ở phần backend
thay cho dòng `test -f ...`.

Đảm bảo `backend/.env` cho phép origin frontend:

```dotenv
CORS_ALLOWED_ORIGINS=http://localhost:5173
```

### 4. Kiểm tra nhanh

| Thành phần | URL |
| --- | --- |
| Frontend | `http://localhost:5173/` |
| Backend API base | `http://localhost:8000/api` |
| Backend smoke endpoint | `http://localhost:8000/api/` |
| Socket.IO | `http://localhost:8000` |

```bash
curl http://localhost:8000/api/
```

Kết quả mẫu:

```json
{
  "success": true,
  "message": "Hello World",
  "timestamp": 1775472000000
}
```

## Cấu hình môi trường

### Backend

`backend/.env.example` bao gồm các nhóm cấu hình:

- Runtime và MongoDB.
- Cloudinary và upload limit.
- JWT, session và bcrypt.
- Platform Admin provisioning inputs.
- SMTP và application URL.
- CORS origins.
- Notification recovery và Job Invitation expiration workers.
- Logging.

Danh sách biến, default và lưu ý vận hành đầy đủ: [Backend README — Biến môi trường](backend/README.md#biến-môi-trường).

### Frontend

```dotenv
VITE_API_BASE_URL=http://localhost:8000/api
VITE_SOCKET_URL=http://localhost:8000
```

Mọi biến `VITE_*` là public và được đóng gói vào browser bundle. Không đặt secret vào frontend environment variables.

Chi tiết: [Frontend README — Biến môi trường](frontend/README.md#biến-môi-trường).

### Bảo vệ secret

- Không commit `backend/.env` hoặc `frontend/.env`.
- Không đưa JWT secret, database URI, SMTP password hoặc Cloudinary secret vào `VITE_*`.
- Dùng secret manager của nền tảng khi triển khai.
- Không ghi credential/token/CV content nhạy cảm vào log hoặc tài liệu.

## Các lệnh thường dùng

### Từ root repository

Root `package.json` chuyển tiếp lệnh tới script hiện có của từng ứng dụng. Không cần cài dependency tại root; vẫn cài dependency riêng theo hướng dẫn Quick start ở trên.

| Lệnh tại root | Mục đích |
| --- | --- |
| `yarn client dev` | Chạy frontend bằng Vite |
| `yarn server dev` | Chạy backend bằng Nodemon |
| `yarn server start` | Chạy backend production entry point |
| `yarn build` | Build frontend |
| `yarn client preview` | Preview frontend bundle |
| `yarn logs:backend` / `yarn logs:frontend` | Theo dõi Docker Compose logs |
| `yarn deps:sync:backend` / `yarn deps:sync:ai-kit` / `yarn deps:sync:frontend` | Đồng bộ named volume dependency của Docker development |
| `yarn restart:backend` / `yarn restart:frontend` | Khởi động lại service Docker development |

Dùng `yarn client <script>`, `yarn server <script>` hoặc `yarn ai-kit <script>` để chạy riêng từng phần, ví dụ `yarn server test:watch`, `yarn client verify:agent`, `yarn ai-kit test`. Các tham số phía sau được chuyển tiếp, ví dụ `yarn client dev --host 0.0.0.0` hoặc `yarn server test --reporter=verbose`.

### Backend

Chạy trong `backend/`:

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy API bằng Nodemon |
| `npm start` | Chạy production entry point |
| `npm run lint` | ESLint |
| `npm run lint:fix` | Tự sửa lỗi lint được hỗ trợ |
| `npm test` | Chạy toàn bộ Vitest suite |
| `npm run test:watch` | Vitest watch mode |
| `npm run verify:architecture` | Kiểm tra ràng buộc kiến trúc |
| `npm run verify:agent` | Lint + architecture + toàn bộ test |

### AI Kit

Chạy trong `ai-kit/`:

| Lệnh | Mục đích |
| --- | --- |
| `npm run lint` | ESLint |
| `npm test` | Chạy offline Vitest suite |
| `npm run test:watch` | Vitest watch mode |
| `npm run verify:agent` | Cổng offline chính thức: lint + toàn bộ test |
| `npm run smoke:codex` | Live smoke Codex, chạy tường minh và có thể tiêu thụ quota |
| `npm run smoke:uploaded-cv:codex` | Live smoke Uploaded CV qua Codex |
| `npm run smoke:gemini` | Live smoke Gemini, chạy tường minh và có thể tiêu thụ quota |
| `npm run smoke:groq` | Live smoke Groq, chạy tường minh và có thể tiêu thụ quota |

### Frontend

Chạy trong `frontend/`:

| Lệnh | Mục đích |
| --- | --- |
| `yarn dev` | Chạy Vite development server |
| `yarn build` | Tạo production bundle |
| `yarn preview` | Preview bundle ở local |
| `yarn lint` | ESLint |
| `yarn test:auth` | Focused authentication tests |
| `yarn verify:agent` | Các suite Node tập trung, lint và production build |

## API và realtime

### HTTP

- REST API dùng prefix `/api`.
- Protected request dùng `Authorization: Bearer <access-token>`.
- Mỗi response có `X-Request-Id` để liên kết browser log với backend log.
- Lỗi chuẩn hóa theo dạng:

```json
{
  "error": {
    "message": "Mô tả lỗi",
    "details": {}
  }
}
```

Frontend có một Axios client dùng chung, chỉ gắn token cho request khai báo `requiresAuthentication: true`, refresh single-flight khi protected request nhận `401`, và retry tối đa một lần.

### Realtime

Socket.IO dùng cùng backend origin và xác thực bằng access token trong handshake. Các event hiện có:

| Event | Dữ liệu chính |
| --- | --- |
| `notification` | Notification vừa được materialize |
| `message` | Message mới trong Application Conversation |
| `conversationState` | Mode hiện tại của Conversation |

Realtime là best-effort, không đảm bảo exactly-once và không thay thế dữ liệu bền vững. Client phải resync qua HTTP sau reconnect hoặc khi cần trạng thái authoritative.

Xem chi tiết:

- [Backend endpoint catalog](backend/README.md#danh-mục-endpoint)
- [Backend realtime contract](backend/README.md#realtime-với-socketio)
- [Frontend architecture, HTTP và realtime](frontend/README.md#công-nghệ-và-tổ-chức-mã)

## Kiểm thử và xác minh

Backend, AI Kit và frontend có cổng verification độc lập. Một cổng pass không xác minh area còn lại.

### Backend gate

```bash
cd backend
npm run verify:agent
```

Bao gồm ESLint, deterministic architecture checks và toàn bộ Vitest suite.

### AI Kit gate

```bash
cd ai-kit
npm run verify:agent
```

Bao gồm ESLint và offline Vitest suite. Live provider smoke không thuộc gate này và chỉ chạy khi được yêu cầu tường minh.

### Frontend gate

```bash
cd frontend
yarn verify:agent
```

Bao gồm các Node test tập trung khai báo trong `frontend/package.json`, ESLint và Vite production build.

### Giới hạn của verification

- Backend gate không tự chứng minh MongoDB Atlas, Cloudinary, SMTP hoặc Province Open API thật đang hoạt động.
- AI Kit gate không gọi provider thật và không chứng minh Gemini/Groq live hoặc fallback composition đang hoạt động.
- Frontend gate chưa có browser/end-to-end harness và không chứng minh rendering, accessibility hoặc backend integration.
- Smoke test production phải được thực hiện riêng và chỉ được báo cáo khi đã chạy thực tế.

## Quy tắc phát triển

- Đọc implementation liên quan và tìm canonical owner trước khi tạo abstraction mới.
- Giữ một source of truth; không tạo client, config, constant, helper hoặc workflow song song.
- Thực hiện thay đổi nhỏ nhất nhưng đầy đủ và tránh refactor ngoài phạm vi.
- Không thêm/xóa production dependency khi chưa được phê duyệt rõ ràng.
- Không suy diễn business behavior từ roadmap title hoặc mã nguồn cũ khi đã có Product Specification.
- Backend giữ dependency direction `route -> middleware -> controller -> service -> model`.
- Frontend giữ một router, Redux store, Axios client, Socket.IO client, Toaster và `VITE_*` reader.
- Route guard và client validation chỉ hỗ trợ UX; backend vẫn là authority cho auth, authorization và business invariant.
- Sau thay đổi material, chạy focused checks và cổng verification của đúng ứng dụng.
- Không tuyên bố test/build/lint pass nếu lệnh tương ứng chưa thực sự chạy thành công.

Agent/contributor workflow đầy đủ nằm trong [AGENTS.md](AGENTS.md), [backend/AGENTS.md](backend/AGENTS.md), [ai-kit/AGENTS.md](ai-kit/AGENTS.md) và [frontend/AGENTS.md](frontend/AGENTS.md).

## Triển khai production

### Backend

- Deployment/build context phải chứa cả `ai-kit/` và `backend/` cùng cấp; chỉ copy riêng `backend/` là không đủ. Cài bằng `npm ci` trong `ai-kit/` rồi trong `backend/`, và chỉ khởi động backend (`npm start` trong `backend/`).
- Đặt `NODE_ENV=production`.
- Hoàn tất migration/cutover bắt buộc trước khi deploy code phụ thuộc vào chúng.
- Chạy sau HTTPS reverse proxy và process/container supervisor hỗ trợ `SIGTERM`.
- Cho phép outbound đến MongoDB, Cloudinary, SMTP và Province Open API v1.
- Thu thập JSON logs và bảo toàn `X-Request-Id` qua proxy.
- Worker chạy trong mỗi process; chúng chịu được nhiều process nhưng không phải distributed exactly-once scheduler.

### Frontend

- Cung cấp đúng `VITE_API_BASE_URL` và `VITE_SOCKET_URL` tại thời điểm build.
- Chạy `yarn build` và phục vụ `frontend/dist/` bằng static hosting/CDN hoặc web server production.
- Cấu hình SPA fallback về `index.html` cho browser routes.
- Không dùng `yarn preview` làm production server.
- Thêm frontend production origin vào backend `CORS_ALLOWED_ORIGINS`.
- Trên Vercel chỉ nhánh `main` được deploy (`ignoreCommand` trong `frontend/vercel.json`); không có GitHub Actions.
- Bật HTTPS và hỗ trợ WebSocket/Socket.IO upgrade qua reverse proxy.

Checklist chi tiết nằm trong [Backend README](backend/README.md#triển-khai-production) và [Frontend README](frontend/README.md#vercel-production).

## Tài liệu nguồn chuẩn

| Câu hỏi | Tài liệu |
| --- | --- |
| Backend đang đi đến đâu? | [Backend Product Roadmap](docs/product/backend/roadmap.md) |
| Yêu cầu nghiệp vụ Backend/Frontend cụ thể là gì? | [Backend Product Specifications](docs/product/backend/versions/) |
| Dữ liệu Backend phải được lưu như thế nào? | [Backend Data Contracts](docs/data/backend/versions/) |
| AI Kit quản lý version/scope ở đâu? | [AI Kit Product Roadmap](docs/product/ai-kit/roadmap.md) |
| Yêu cầu và dữ liệu AI Kit ở đâu? | [AI Kit Product Specifications](docs/product/ai-kit/versions/) · [AI Kit Data Contracts](docs/data/ai-kit/versions/) |
| Phần nào đã triển khai/xác minh? | [Project Status](docs/project-status/index.md) |
| Kiến trúc toàn hệ thống ra sao? | [Architecture](docs/engineering/architecture.md) |
| Canonical backend owners ở đâu? | [Backend Source of Truth](docs/engineering/source-of-truth.md) |
| Canonical frontend owners ở đâu? | [Frontend Sources of Truth](docs/engineering/frontend-source-of-truth.md) |
| Quy ước backend? | [Backend Engineering Conventions](docs/engineering/backend-conventions.md) |
| Quy ước frontend? | [Frontend Engineering Conventions](docs/engineering/frontend-conventions.md) |
| Baseline thiết kế frontend và Company Preview pilot? | [JOBHUB Design Contract v1](docs/engineering/frontend-design-contract.md) |
| Cách cài đặt, cấu hình và kiểm tra AI Kit? | [AI Kit README](ai-kit/README.md) |
| Quy ước AI Kit? | [AI Kit Engineering Conventions](docs/engineering/ai-kit-conventions.md) |
| Canonical AI Kit owners ở đâu? | [AI Kit Sources of Truth](docs/engineering/ai-kit-source-of-truth.md) |
| Cách chạy backend? | [Backend README](backend/README.md) |
| Cách chạy frontend? | [Frontend README](frontend/README.md) |

Thứ tự authority:

1. Product Specification cho business behavior.
2. Data Contract cho persistence.
3. Engineering docs cho architecture và ownership.
4. Backend implementation cho API path/payload/response hiện tại mà frontend tiêu thụ.
5. Project Status cho implementation/verification snapshot.

Nếu các nguồn mâu thuẫn, dừng trước khi thay đổi hành vi và báo cáo để có quyết định của con người.

## Giấy phép

Backend package khai báo giấy phép MIT trong `backend/package.json`. Repository hiện chưa có file `LICENSE` ở root; cần bổ sung file giấy phép chính thức trước khi phân phối toàn bộ dự án dưới điều khoản đó.
