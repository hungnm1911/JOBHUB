# Dữ liệu kiểm thử Company Manager — Phạm Trung Kiên

Đã bổ sung vào Atlas **development** `jobhub-dev.cffome0.mongodb.net/jobhub` ngày 16/12/2026 cho tài khoản `disiped406@backyr.com`. Giữ nguyên mật khẩu và dữ liệu cũ. Tài khoản `nilafev408@betshubs.com` không thuộc bộ dữ liệu này.

Sau khi thêm: **25 Job, 9 Recruiter, 31 Application, 7 thông báo** (5 chưa đọc).

| Khu vực | Dữ liệu mới | Thao tác kiểm tra |
|---|---|---|
| Job | 3 chờ duyệt, 8 đã đăng, 2 đã đóng, 2 hết hạn | Tìm `[CM Demo]`, lọc trạng thái, xem chi tiết, duyệt/từ chối tin đang chờ, đóng tin đã đăng |
| Recruiter | 4 sẵn sàng, 2 khóa cấp Company, 1 chấm dứt, 1 chờ kích hoạt | Tìm mã `CM-DEMO-`, lọc, sửa thông tin, mở khóa, xem luồng bàn giao trước khóa/chấm dứt |
| Recruitment Team | Mỗi Job mới có 1 Primary và 2 Supporting trong 4 Recruiter sẵn sàng | Đổi Primary, thêm/bớt Supporting, chọn người thay thế khi bàn giao |
| Application | 30 hồ sơ: mỗi trạng thái `APPLIED`, `SCREENING`, `CONTACTED`, `HIRED`, `REJECTED`, `WITHDRAWN` có 5 hồ sơ | Xem danh sách hồ sơ của Job, lọc trạng thái, phân công hồ sơ chưa có người phụ trách, phân công lại |
| Thông báo | 3 thông báo Job chờ duyệt, 4 thông báo Recruiter kích hoạt | Chuông, bộ lọc đã/chưa đọc, đánh dấu đã đọc và mở nguồn |

Application nằm trên 8 Job đã đăng và 2 Job đã đóng, mỗi Job 3 hồ sơ. Hai Job hết hạn chưa có hồ sơ. `APPLIED` và `WITHDRAWN` chưa có Assignee; các trạng thái còn lại có Assignee trong team. 20 hồ sơ đã phân công có Conversation và tin nhắn hệ thống tương ứng. Company Manager dùng màn xem/phân công; xử lý Pipeline/Chat tiếp tục theo quyền Recruiter hiện có.

Candidate và CV snapshot lấy từ bộ dữ liệu giả lập `@cm-demo.jobhub.example` hiện có, giữ nguyên nội dung và tham chiếu PDF. Các snapshot chia sẻ asset fixture cũ; chưa kiểm tra tải PDF trong lần bổ sung này. Không gửi email, gọi AI hoặc tải file mới. Email Recruiter mới dùng miền `.example`, nên kiểm tra giao email cần inbox thật.

Mật khẩu Recruiter mới, token kích hoạt và snapshot provenance chỉ nằm trong manifest riêng đã gitignore `.seed-manifests/company-manager-kien-20261216.json`. Không commit manifest.

Từ `backend/`:

```powershell
node ../work/company-manager-seed/extend-existing.mjs --dry-run --public-dns
node ../work/company-manager-seed/extend-existing.mjs --verify --public-dns
```

`--public-dns` dùng DNS công cộng cho tiến trình Node hiện tại khi DNS mặc định không resolve được Atlas. Có thể bỏ tùy chọn nếu mạng resolve bình thường.

`--apply` chỉ thêm một lần trong transaction và kiểm tra collision trước khi ghi. Chạy lại không khôi phục trạng thái nghiệp vụ bạn đã thay đổi khi test. Verification kiểm tra schema/count, mật khẩu CM đã ghi trong danh sách tài khoản, API Company Manager, Job/team/Application và notification; session kiểm tra được dọn khi kết thúc. Các tổng số phía trên là tại thời điểm seed, có thể thay đổi khi bạn thao tác.

Kiểm tra seed đã qua cú pháp, ESLint và API Atlas dev. Gate backend tổng thể qua lint/architecture; phần test được dừng sau khi ghi nhận 11 test lỗi AI-V01/logging, nên không coi gate tổng thể là đã qua. Log một phần: `.seed-manifests/verify-backend-kien.log`.
