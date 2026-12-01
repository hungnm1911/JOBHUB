# Thông báo Company Manager An Phúc — 30/11/2026

Tài khoản: **Nguyễn Minh Anh — anh.nguyen@anphuc.example**.
Đã bổ sung trực tiếp 10 thông báo vào MongoDB Atlas development `jobhub`,
chỉ cho CM của Công ty Cổ phần Giải pháp An Phúc (`0319287645`).

| Trường hợp | Số lượng | Dữ liệu liên quan |
| --- | ---: | --- |
| Job mới gửi chờ duyệt | 2 | Frontend Engineer và Backend Developer — Cổng quản lý ngân sách doanh nghiệp |
| Recruiter hoàn tất kích hoạt | 2 | Trần Gia Bảo, Lê Minh Nguyệt |
| Hồ sơ ứng tuyển mới | 2 | Nguyễn Hoàng Sơn, Đỗ Minh Châu |
| Hồ sơ chưa phân công | 2 | Đỗ Minh Châu, Đặng Hải Yến |
| Thay đổi đội tuyển dụng | 1 | Data Engineer — Ứng dụng quản lý bảo hành |
| Hoàn tất bàn giao | 1 | Ngô Hải Đăng |

Trạng thái ban đầu: **8 chưa đọc / 2 đã đọc**. Mở chuông trên header để xem
8 thông báo mới nhất; “Xem tất cả thông báo” mở `/company/notifications`.
Mỗi mục có nhãn, nội dung tiếng Việt và hành động đến đúng Job/Recruiter.
Hồ sơ mở tab Phân công hồ sơ, thay đổi đội mở tab Đội tuyển dụng.

Đây là backfill thông báo QA dựa trên bản ghi hiện có của An Phúc. Không chạy
lại thao tác tuyển dụng, không đổi mật khẩu, không reset tiến độ nghiệp vụ,
không gửi email, không tạo Announcement hay thông báo cho người dùng khác.
Luồng nghiệp vụ mới phát sinh sau này tự tạo thông báo qua outbox chuẩn.

Chạy trong thư mục `backend/` để dùng cấu hình development hiện tại:

```sh
node ../work/company-manager-seed/notifications.mjs --dry-run
node ../work/company-manager-seed/notifications.mjs --apply
node ../work/company-manager-seed/notifications.mjs --verify
```

Script kiểm tra đúng môi trường, DB, CM và pháp nhân An Phúc trước khi thao tác.
Event key cố định theo 10 slot: chạy lại không tạo trùng hoặc reset trạng thái
đã đọc. Script kiểm tra inbox/detail/type filters và các liên kết nguồn bằng
Express HTTP thật với Atlas; phiên xác thực QA tạm được dọn sau kiểm tra.
