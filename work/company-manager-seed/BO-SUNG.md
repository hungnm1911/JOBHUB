# An Phúc — dữ liệu bổ sung ngày 30/11/2026

Đã ghi trực tiếp vào Atlas development `jobhub`, đúng công ty **Công ty Cổ phần Giải pháp An Phúc**, Manager **Nguyễn Minh Anh** (`anh.nguyen@anphuc.example`). Đăng nhập CM bằng thông tin đang sử dụng.

## Thành viên mới

| Nhân viên | Email | Mã | Chức danh |
|---|---|---|---|
| Nguyễn Hồng Phương | phuong.hong.nguyen@anphuc.example | AP2041 | Chuyên viên tuyển dụng khối sản phẩm |
| Trần Gia Bảo | bao.gia.tran@anphuc.example | AP2042 | Chuyên viên tuyển dụng công nghệ |
| Lê Minh Nguyệt | nguyet.minh.le@anphuc.example | AP2043 | Đối tác nhân sự khối vận hành |

Ba tài khoản mới đã sẵn sàng làm Primary/Supporting và nhận hồ sơ. Mật khẩu của riêng ba tài khoản này ở `.seed-manifests/company-manager-anphuc-extra.json` (gitignore, mode 0600); không đưa manifest lên Git.

## Các nhóm Job

Mỗi nhóm có ba vị trí Frontend, Backend và Data Engineer, cùng mô tả nhiệm vụ, yêu cầu, quyền lợi, mức lương và kỹ năng phù hợp:

| Sản phẩm | Trạng thái ban đầu | Cách thử với CM |
|---|---|---|
| Cổng quản lý ngân sách doanh nghiệp | PENDING_APPROVAL | Kiểm tra nội dung; duyệt hoặc từ chối từng Job |
| Chương trình khách hàng thân thiết | PUBLISHED | Thêm/gỡ hỗ trợ, thay Primary, phân công hồ sơ |
| Nền tảng kết nối nhà cung cấp | CLOSED | Xem lịch sử; phân công hồ sơ chưa kết thúc |
| Hệ thống điều phối kho vận | EXPIRED | Kiểm tra nhãn hết hạn và phân công hồ sơ |

57 Applications bổ sung sử dụng các Candidate có tên thực tế và snapshot CV/PDF hiện hữu đúng owner. Ba Job đang tuyển có đủ các trạng thái ứng tuyển và nhánh assigned/unassigned; Job đã đóng/hết hạn có thêm hồ sơ cần phân công và hồ sơ kết thúc. Có 54 Conversation, 162 Message, 21 Availability và 21 InterviewSchedule tương ứng với lịch sử mới; quyền đọc/xử lý của CM vẫn theo Backend hiện hành.

Sau seed: **60 Job, 39 Recruiter, 318 Application** thuộc An Phúc. Xem IDs của thành viên/Job tại [SCENARIOS-EXTRA.json](SCENARIOS-EXTRA.json). Đây là trạng thái ban đầu; các thao tác thử sau đó có thể thay đổi số lượng/trạng thái.

## Thông báo

Theo lựa chọn của người dùng, đợt bổ sung này **chưa seed thông báo**. Thông báo nền tảng theo V18 F01 phát cho tất cả User ACTIVE ngoài người gửi, không có targeting riêng cho An Phúc. Script không cung cấp chế độ broadcast và không thêm Notification/Announcement giả cho CM. Tại thời điểm xác minh, CM có 0 thông báo.

Chuông CM mở dropdown, đọc tối đa tám thông báo hiện hữu; “Xem tất cả thông báo” mở `/company/notifications`. Khi có thông báo thật, có thể đánh dấu đã đọc trong dropdown và xem số chưa đọc đồng bộ. Mục Thông báo riêng trên menu header đã được bỏ; footer vẫn có đường vào hộp thư.

## Chạy lại và xác minh

Từ `backend/`:

```sh
node ../work/company-manager-seed/enrich.mjs --dry-run
node ../work/company-manager-seed/enrich.mjs --verify
```

`--apply` chỉ bổ sung namespace chưa được áp dụng, không reset dữ liệu cũ hoặc tiến độ kiểm thử. Script kiểm tra đúng Company/Manager, model invariants và collision trước khi ghi transaction. Xác minh thực đọc chi tiết 12 Job, danh sách Application của 9 Job đã đăng/kết thúc, danh sách Recruiter và các API notification list/filter/count. Session kiểm tra tạm được xóa sau khi chạy. Không đổi mật khẩu/tài khoản cũ, không gọi AI, SMTP hay upload file mới.

Phần thông báo CM được bổ sung theo yêu cầu tiếp theo: [THONG-BAO.md](THONG-BAO.md).
