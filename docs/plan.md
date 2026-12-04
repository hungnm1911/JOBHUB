# JOBHUB — Kế hoạch thực hiện báo cáo đồ án tốt nghiệp

- Phiên bản: v1.2 — bản đồng bộ ngày 2026-12-04 để Supervisor review trước khi thay thế Project Sources.
- Trạng thái: phạm vi và các quyết định Owner ngày 2026-12-04 được ghi trong [decisions.md](decisions.md); bản kế hoạch này theo dõi sản phẩm và minh chứng cần hoàn thiện, không xác nhận kết quả kiểm thử thay cho người thực hiện.
- Loại đồ án: Build Thesis, PTIT, báo cáo tiếng Việt.
- Cấu trúc và quy cách: [REPORT_TEMPLATE.md v1.2](../tmp/REPORT_TEMPLATE.md). Nội dung từng mục: [REPORT_OUTLINE.md v1.2](../tmp/REPORT_OUTLINE.md). Bốn tài liệu này phục vụ báo cáo và Google Docs hiện có trong Project BÁO CÁO LUẬN ÁN.
- Tiến độ duy nhất: [PROGRESS](https://docs.google.com/document/d/1Fa8Fe3kk5f-KMLj_XM9GV_mkUm9eMLFEC8dATHTozRk/edit) trên Google Docs, theo D20; không duy trì PROGRESS.md song song.
- Baseline minh chứng cuối: chốt commit/nhánh, môi trường, dữ liệu minh họa và phiên bản tài liệu khi nghiệm thu kết quả gắn với phiên bản sản phẩm; không ghép kết quả từ nhiều commit thành một lần xác minh. Có thể mô tả nghiệp vụ, thiết kế và hiện thực trước đó khi đã đủ nguồn.

## 1. Mục tiêu, phạm vi và cách đánh giá

Mục tiêu tổng quát: phân tích, thiết kế và trình bày hệ thống JOBHUB hỗ trợ ứng viên và tổ chức tuyển dụng qua quy trình tuyển dụng liên thông, với ba năng lực AI hỗ trợ ứng viên. Kết quả đánh giá dựa trên hành vi đã hiện thực và minh chứng có thể truy vết; không đặt ngưỡng định lượng chưa có căn cứ.

| Mục tiêu | Yêu cầu trong phạm vi | Sản phẩm cần có | Cách đánh giá và bằng chứng | Vị trí | Minh chứng cần chốt |
|---|---|---|---|---|---|
| O1 — Đánh giá/chấm điểm CV theo Job | Candidate chọn CV và Job hợp lệ; nhận điểm, nhận xét và góp ý có cấu trúc theo chính sách AI-V03/V04 | UC K-A1, AI Pipeline, Sequence xuyên Frontend–Backend–AI Kit, giao diện/kết quả | Ca Generated/Uploaded CV, kết quả HTTP/AI Kit, phản hồi lỗi, báo cáo đánh giá V04; không suy ra độ chính xác tổng quát | 2.1–2.3, 3.4.1, 3.5 | Ví dụ Generated/Uploaded và kết quả cùng baseline báo cáo |
| O2 — Tối ưu CV theo Job | Candidate xem Preview/Diff, xác nhận Commit để tạo Generated Draft mới; CV nguồn được giữ nguyên | UC K-A2, AI Pipeline, Sequence Preview–Commit, ảnh Diff/Draft | Kiểm tra không lưu ở Preview, Proposal hợp lệ/không hợp lệ, Draft mới, nguồn không đổi; ghi giới hạn Commit và chất lượng LLM | 2.1–2.3, 3.4.2, 3.5 | Ảnh và kết quả luồng Preview–Diff–Commit trên baseline báo cáo |
| O3 — Gợi ý tối đa 10 Job | Default CV hợp lệ; retrieval Job đủ điều kiện; semantic assessment, scoring/ranking, kiểm tra visibility | UC K-A3, AI Pipeline, Sequence xuyên thành phần, kết quả có điểm/lý do | Ca Generated/Uploaded Default CV; thứ tự điểm, giới hạn tối đa 10, Job đủ điều kiện, lỗi; đánh giá lý do trên tập ca có căn cứ | 2.1–2.3, 3.4.3, 3.5 | Ví dụ kết quả và căn cứ đánh giá lý do, retrieval, xếp hạng |
| O4 — Tuyển dụng hai chiều và bảo toàn dữ liệu | Direct Apply và Job Invitation là hai đầu vào khác nhau, hội tụ về Application theo contract; snapshot giữ nội dung lịch sử | UC K-R1–R4, Activity/Sequence riêng cho từng nhánh, mô hình Application/Invitation/CV | Ca thành công, trùng Candidate–Job, snapshot, Accept/Reject/Expire, cạnh tranh Send/Apply/Accept | 2.1–2.3, 3.3.2, 3.5 | Ảnh xuyên vai trò và kết quả các ca trên baseline báo cáo |
| O5 — Điều phối tuyển dụng và bảo toàn trách nhiệm | Recruitment Team, Assignee, Pipeline, Chat, Interview; xử lý thay đổi trách nhiệm/eligibility đúng quyền và trạng thái | UC K-R5–R11, Activity/Sequence/State, ma trận quyền | Ca Assign/Reassign/Unassign, Chat, lịch, forced transfer cấp Company và eligibility loss cấp Platform, race/403/409 | 2.1–2.3, 3.3.3–3.3.5, 3.5 | Kịch bản giao diện liên thông và kết quả phân quyền/chuyển giao |
| O6 — Giải thích và đánh giá giải pháp kỹ thuật | Tenant isolation, dynamic authorization, transaction/CAS, snapshot, durable notification/recovery/realtime, AI Kit integration | Architecture, ba mô hình riêng, bảng index/ràng buộc, mã minh họa, test tích hợp | Đối chiếu Product/Data với model/service/test và kết quả chạy tại baseline; chỉ kết luận trong phạm vi test thực hiện | 2.3, 3.3–3.6 | Mã, mô hình và kết quả tích hợp cùng baseline báo cáo |

Phạm vi tổng quan bao gồm tài khoản, Company/onboarding, nhân sự Recruiter, danh mục, Job lifecycle, Job Discovery, Candidate Profile/CV Library, Candidate Search PUBLIC CV, Saved Jobs theo mã hiện có, Application, Invitation, Chat/Interview, Notification, Admin Announcement/Statistics và ba năng lực AI. Phần chuyên sâu chỉ chọn các pipeline O1–O6. Owner chấp nhận giữ V19 Termination Lifecycle ngoài phạm vi kết quả hiện tại và chưa quy toàn bộ kết quả thành đóng góp cá nhân; hai nội dung này không chặn Planning, nhưng cần phạm vi và minh chứng trước khi tuyên bố kết quả. Không tự động Apply, quyết định tuyển dụng thay doanh nghiệp, huấn luyện LLM, chatbot nhiều lượt hoặc cam kết chất lượng AI chưa được chứng minh.

Lưu ý Saved Jobs: Owner đã chấp nhận Product scope V16; mã backend và trang frontend hiện có. Roadmap/status leaf có thể chưa theo kịp hiện thực. Trong báo cáo, mô tả Saved Jobs ở mức tổng quan theo hành vi và minh chứng cụ thể; Data Contract V16 riêng chưa có là khoảng trống tài liệu kỹ thuật, không phải lý do phủ nhận quyết định chấp nhận của Owner. Admin Announcement/Statistics V18 ở mức tổng quan; Rich Text V17 chỉ giải thích khi cần cho Job/CV/snapshot.

## 2. Danh mục Use Case cho 2.1 và 2.2

Các mã K là nhãn kế hoạch; gán mã UC chính thức nhất quán khi bắt đầu chương 2. “Sâu” nghĩa dự kiến có bảng đặc tả 2.2.1 và truy vết đến thiết kế/kiểm thử. Không biến service, API, worker, prompt hoặc index thành Use Case của Actor.

| Nhóm | Actor | Use Case tổng quan | Đặc tả sâu |
|---|---|---|---|
| Tài khoản/Company | Candidate, Company Manager, Recruiter, Platform Admin | K-N1 đăng ký, xác minh, đăng nhập/khôi phục; K-N2 đăng ký–nộp–xét duyệt Company; K-N3 quản lý Company/Recruiter; K-N4 quản lý trạng thái tài khoản/nhân sự | Chỉ nhánh Company Recruiter lock/terminate trong K-R11 |
| Danh mục, Job, khám phá | Platform Admin, Recruiter, Company Manager, Guest, Candidate | K-N5 quản lý/tra cứu danh mục; K-N6 tạo–trình duyệt–duyệt/đăng–kết thúc Job; K-N7 tìm/lọc/xem Job và Company công khai; K-N8 Recruiter tìm/xem CV PUBLIC; K-N13 Candidate lưu/bỏ lưu/xem Saved Jobs theo hiện trạng mã | Không mặc định |
| Candidate Profile/CV | Candidate | K-N9 quản lý profile; K-N10 Generated/Uploaded CV và preview/download; K-N11 activation, Default, visibility, archive | Quy tắc liên quan nằm trong K-A/K-R |
| AI | Candidate | K-A1 đánh giá/chấm điểm CV; K-A2 tối ưu CV theo Job và tạo Draft; K-A3 gợi ý tối đa 10 Job | Cả ba |
| Hai đầu vào Application | Candidate, Recruiter | K-R1 Direct Apply; K-R2 xem/thay Submitted CV, rút Application; K-R3 tìm CV/gửi/quản lý Invitation; K-R4 Candidate xem/Accept/Reject Invitation | K-R1, K-R3, K-R4; K-R2 có test snapshot và được nâng lên đặc tả sâu nếu cần giải thích riêng |
| Điều phối | Recruiter, Company Manager, Candidate | K-R5 quản lý Recruitment Team; K-R6 Assign/Reassign/Take over/Unassign; K-R7 xử lý Pipeline; K-R8 theo dõi Application của mình | K-R5, K-R6, K-R7 |
| Chat/Interview | Candidate, current Assignee | K-R9 trao đổi trong Conversation; K-R10 cung cấp Availability, đề xuất và phản hồi Interview Schedule | K-R9, K-R10; K-R10 có thể chia hai bảng theo Actor khởi xướng |
| Chuyển giao | Company Manager, Platform Admin, Recruiter | K-R11 chuyển giao trách nhiệm hoặc xử lý eligibility loss; Company Manager và Platform Admin là hai nhánh quyền khác nhau | K-R11, tách nhánh Company/Platform rõ trong bảng |
| Thông báo/Admin bổ trợ | User nhận thông báo, Platform Admin | K-N12 xem/mở Notification; K-N14 Admin xuất bản/xem Announcement; K-N15 Admin xem Statistics | Tổng quan; không đi sâu quy trình V18 |

K-R1 Direct Apply: Candidate khởi xướng, tạo Application nguồn DIRECT_APPLICATION ở APPLIED, chưa có Assignee, chụp Submitted CV Snapshot. K-R3/K-R4 Invitation: Recruiter gửi, Candidate Accept hợp lệ tạo Application nguồn RECRUITER_INVITATION ở CONTACTED, sender thành Assignee ban đầu, dùng Invited CV Snapshot đã khóa lúc gửi và tạo Conversation. Reject/Expire/Invalidate không tạo Application. Không gộp hai đường vào thành một luồng chuẩn giả.

K-R11 có ba tình huống phải phân biệt:

1. Company Manager lock/terminate CompanyMember Recruiter: V6 F05 buộc chuyển Primary/loại Supporting trên Job chưa kết thúc trước completion; V10 BR-28 tự Unassign Application non-terminal của outgoing Recruiter và chạy final responsibility guard. Thiếu Primary replacement hợp lệ có thể chặn lifecycle; không bắt buộc Application replacement.
2. Platform Admin lock/terminate generic User: V10 BR-46–51 cho phép User lifecycle hoàn tất dù còn Job-team responsibility; không đổi CompanyMember hoặc Job Team. Hệ thống tự Unassign Application non-terminal do User mất eligibility; Company Manager xử lý Job-team recovery sau theo quyền Company. Platform Admin không được quyền chọn Assignee/Primary.
3. Rời Recruitment Team hoặc thay Primary: nếu Recruiter thực sự rời team và đang là Assignee, Application non-terminal về Unassigned; đổi vị trí Primary/Supporting khi vẫn trong team và đủ điều kiện không tự buộc Unassign. Company lock là nhánh lifecycle riêng, không suy diễn thành automatic Unassign.

Nguồn nghiệp vụ: [Backend Product versions](product/backend/versions/), [AI Kit Product versions](product/ai-kit/versions/), riêng K-R11 đối chiếu [V6 F05](product/backend/versions/v6-recruitment-team-responsibility-transfer.md) và [V10 BR-28/46–51](product/backend/versions/v10-application-assignment-recruitment-pipeline.md). Nguồn hiện thực tổng quan: backend/src/routes, backend/src/services, frontend/src/routes và frontend/src/pages.

## 3. Danh mục sản phẩm biểu đồ/bảng

Tên là tên làm việc; đặt số hình chính thức khi dựng báo cáo. Mỗi biểu đồ phải trả lời một câu hỏi khác biệt; giảm hoặc gộp phạm vi hình khi lặp, không dùng quota của phụ trợ template.

| Tên sản phẩm | Loại/vị trí | Phạm vi và mục đích | Nguồn |
|---|---|---|---|
| JOBHUB và Actor | Use Case tổng quan, 2.1.5 | Guest/Candidate/Recruiter/Manager/Admin và toàn bộ K-N/K-A/K-R trong phạm vi | Product V1–V18, route hiện tại |
| AI hỗ trợ Candidate | Use Case chi tiết, 2.1.6 | K-A1–A3 là ba mục tiêu khác nhau | AI-V04–V06 |
| Hai đường vào Application | Use Case chi tiết, 2.1.6 | K-R1–R4, nhấn mạnh Actor khởi xướng và kết quả khác nhau | V9/V15 |
| Điều phối và cộng tác | Use Case chi tiết, 2.1.6 | K-R5–R10, quan hệ Team–Assignee–Chat–Interview | V6/V10–V12 |
| Chuyển giao theo cấp quyền | Use Case chi tiết, 2.1.6 | K-R11: Company forced transfer khác Platform eligibility loss | V6/V10 |
| Direct Apply | Activity, 2.2.2 | Candidate chọn CV, kiểm tra điều kiện, snapshot/Application hoặc từ chối | V9 |
| Invitation → Application | Activity, 2.2.2 | Recruiter gửi; Candidate Accept/Reject; hết hiệu lực; không qua Direct Apply | V14/V15 |
| Assignment và Pipeline | Activity, 2.2.2 | Team, current Assignee, các nhánh đổi trách nhiệm/xử lý hồ sơ | V6/V10 |
| Interview Scheduling | Activity, 2.2.2 | Availability → Proposal → Candidate response/hủy/hết hạn | V12 |
| Company forced transfer | Activity, 2.2.2 | Handover trước CompanyMember lock/terminate và final guard | V6/V10 |
| Mô hình lớp nghiệp vụ | Class Diagram phân tích, 2.2.4 | Khái niệm/quan hệ từ Use Case; độc lập MongoDB | Product V2/V5–V15, AI-V04–V06 |
| Kiến trúc JOBHUB | Architecture Diagram, 2.3.1 | Frontend, Backend, AI Kit package, MongoDB, realtime, lưu trữ/provider | docs/engineering/architecture.md |
| Mô hình lớp thiết kế | Class Diagram thiết kế, 2.3.2 | Định danh, kiểu, nhúng/tham chiếu; bảng ánh xạ từ lớp phân tích | Data Contract, backend/src/models |
| Mô hình lưu trữ | Database Diagram, 2.3.3 | Collection, embedded snapshot/team, reference; bảng field/index/ràng buộc | Data Contract, Mongoose model |
| Direct Apply + CV snapshot | Sequence, 2.3.4 | Candidate–FE–BE–DB/lưu tệp; ownership/uniqueness/snapshot | V9, application.service.js |
| Invitation Accept + handoff | Sequence, 2.3.4 | Invitation, Application, Conversation, Notification trong một kết quả | V15/V11/V13 |
| Đổi Assignee + Conversation | Sequence, 2.3.4 | Quyền current Assignee, SYSTEM Message, lịch sử và người cũ mất quyền | V10/V11 |
| Interview Scheduling xuyên thành phần | Sequence, 2.3.4 | Candidate–Frontend–Backend–Application/Availability/InterviewSchedule; đề xuất từ current Assignee, phản hồi, giao dịch/chuyển trạng thái và ngoại lệ chính | V12 |
| Forced transfer cấp Company | Sequence, 2.3.4 | Company Manager, Job Team, Application Unassign, final guard, lifecycle | V6/V10 |
| Eligibility loss cấp Platform | Sequence, 2.3.4 | Platform Admin/User lifecycle, automatic Unassign, Job Team giữ nguyên, recovery sau | V10 BR-46–51 |
| Đánh giá CV xuyên thành phần | Sequence, 2.3.4 | Candidate–Frontend–Backend authorization/normalization–AI Kit–kết quả; không persist Evaluation Result | AI-V04/V03 |
| Tối ưu CV xuyên thành phần | Sequence, 2.3.4 | Preview–AI Kit–Proposal/Diff–Commit–Generated Draft; CV nguồn bất biến | AI-V06 |
| Gợi ý Job xuyên thành phần | Sequence, 2.3.4 | Candidate–Frontend–Backend Default CV/retrieval–AI Kit assessment/scoring–visibility–tối đa 10 | AI-V05 |
| Application | State, 2.3.5 | Recruitment Status; Assignment State là chiều khác, không là status mới | V9/V10/V15 |
| Job Invitation | State, 2.3.5 | Pending/Accept/Reject/Revoke/Expire/Invalidate | V15 |
| Interview Proposal | State, 2.3.5 | Proposed và các kết cục canonical; không thêm COMPLETED | V12 |
| Quyền theo vai trò và điều kiện | Ma trận, 2.3.6 | Actor × thao tác; tenant/owner/team/Assignee/status/eligibility | V6/V9–V15 |
| Ba pipeline AI tương ứng K-A1/K-A2/K-A3 | AI Pipeline Diagram, 3.4 | Input–chuẩn hóa–AI/retrieval/scoring–hậu xử lý–kết quả; retrieval khác ranking | AI-V04–V06 |
| Hạ tầng thực tế | Sơ đồ hạ tầng đơn giản, 3.6.1 | Thành phần/môi trường đã kiểm chứng, không mặc định UML Deployment | project-status/backend/platform-and-operations.md |

Bảng đặc tả Use Case ở 2.2.1 lấy các UC “sâu” trong mục 2; bảng Actor, FR/NFR, UC ở 2.1; bảng trích xuất lớp/thuộc tính/quan hệ ở 2.2.3; bảng ánh xạ phân tích → thiết kế ở 2.3.2; bảng collection/trường/index và ràng buộc ở 2.3.3. Class Diagram phân tích, Class Diagram thiết kế và Database Diagram là ba sản phẩm độc lập, không dùng một hình cho cả ba.

## 4. Phạm vi mô hình thực thể

| Mức | Phạm vi bao quát | Phần trình bày sâu |
|---|---|---|
| Phân tích 2.2.3–2.2.4 | Account/User, Candidate, Recruiter, Manager, Company, CompanyMember, catalog nghề nghiệp, Job, Candidate Profile/CV, Saved Job, Application, Invitation, Conversation/Message, Availability/Interview, Notification, Admin Announcement/Statistics ở mức khái niệm | Candidate–CV–Job–Application, hai nguồn Application, Submitted/Invited CV snapshot, Recruitment Team/Assignee, Conversation/Interview thuộc Application, thông báo theo sự kiện. Evaluation/Optimization/Recommendation Result là kết quả runtime khi cần giải thích, không mặc định entity bền vững |
| Thiết kế 2.3.2 | User, Company, CompanyMember, Category, ExperienceLevel, Job, CandidateCV, SavedJob, Application, JobInvitation, Conversation, Message, CandidateAvailability, InterviewSchedule, NotificationEvent, Notification, Announcement/AnnouncementRecipient; AuthSession/AuthToken ở mức nền | User + membership thay cho Actor thành collection riêng; Team là dữ liệu của Job; Assignee và SubmittedCvSnapshot trong Application; InvitedCvSnapshot trong Invitation; NotificationEvent khác Notification inbox; ánh xạ lớp phân tích sang thành phần thiết kế |
| CSDL 2.3.3 | Danh sách collection tương ứng model hiện có, kể cả nền và Admin ở bảng tổng quan | Field/index/ràng buộc của jobs, candidate_cvs, applications, job_invitations, conversations/messages, availabilities/schedules, notification_events/notifications; snapshot nhúng; Job.embeddingText/Atlas Vector Search index. Saved Jobs/Announcement ở mức mô tả collection ngắn, không thiết kế sâu. Không tạo collection cho Match Result, Proposal hoặc Recommendation |

Mô hình phân tích không được suy trực tiếp từ danh sách Mongoose model; mô hình thiết kế không giả định mỗi khái niệm tương ứng một collection. Nguồn persistence: [V9](data/backend/versions/v9-candidate-direct-apply-application-data-model.md), [V10](data/backend/versions/v10-application-assignment-recruitment-pipeline-data-model.md), [V12](data/backend/versions/v12-interview-schedule-data-model.md), [V13](data/backend/versions/v13-notification-realtime-distribution-data-model.md), [V15](data/backend/versions/v15-job-invitation-recruiter-sourcing-data-model.md), [AI-V05](data/ai-kit/versions/v05-candidate-job-recommendation.md), [AI-V06](data/ai-kit/versions/v06-job-targeted-cv-optimization.md). Với SavedJob, đối chiếu model/hiện thực và ghi rõ chưa có Data Contract V16 riêng.

## 5. Sản phẩm và nguồn cho Chương 1, 3.1–3.4

Nội dung 3.3.1–3.3.5 và 3.4.1–3.4.3 nằm tại [REPORT_OUTLINE.md v1.2](../tmp/REPORT_OUTLINE.md). Bảng dưới chỉ ghi sản phẩm và nguồn cần chuẩn bị.

| Vị trí | Việc chuẩn bị và sản phẩm đầu ra | Nguồn/điều kiện nghiệm thu của mục |
|---|---|---|
| Chương 1, 1.1 và 1.5 | Chọn khái niệm Job, CV, Application, Recruitment Team, tuyển dụng hai chiều và đặc điểm hệ thống thực sự cần cho O1–O6; kết luận chương chỉ tổng hợp cơ sở đã trình bày | Thuật ngữ từ Product Specification; đối chiếu mục tiêu và phạm vi S02. Không lặp đặc tả Use Case ở Chương 2 |
| Chương 1, 1.2 | Xác định đúng mô hình kiến trúc đang áp dụng ở mức nguyên lý, thành phần, cách phối hợp, ưu/nhược điểm và lý do chọn; sơ đồ lý thuyết khi làm rõ lập luận | Tài liệu kiến trúc chính thức của công nghệ và docs/engineering/architecture.md; phân biệt với Architecture Diagram JOBHUB thực tế ở 2.3.1 |
| Chương 1, 1.3 | Xác minh các công nghệ Frontend, Backend, MongoDB/Mongoose, Socket.IO, lưu trữ/dịch vụ ngoài và triển khai thật; giải thích vai trò, cơ chế cần thiết, ưu/nhược điểm và lý do lựa chọn | package manifests, README, architecture, cấu hình đã lược bí mật và tài liệu chính thức của công nghệ; không liệt kê toàn bộ dependency |
| Chương 1, 1.4 | Chuẩn bị lý thuyết LLM, prompt, embedding, semantic/vector search, phương pháp đánh giá/tính điểm và provider thực dùng cho ba AI Use Case | AI Product/Data, mã AI Kit, tài liệu chính thức/bài báo phù hợp. Không mô tả huấn luyện mô hình nếu chỉ tích hợp; không lặp pipeline hiện thực 3.4 |
| 3.1.1–3.1.3 | Bảng môi trường/công cụ và phiên bản đã xác minh; cây mã nguồn rút gọn frontend/backend/ai-kit; cấu hình chạy local cần thiết ở mức không tiết lộ secret | package manifests, README và cấu trúc repo tại commit nêu trong mục. Có thể chuẩn bị mô tả trước baseline cuối, cập nhật phiên bản/đường dẫn khi chốt |
| 3.2.1 | Nguồn, cách chọn/chuẩn hóa và seeding dữ liệu mẫu; cơ chế khởi tạo CSDL/index/ràng buộc; bảng nguồn–loại–quy mô–mục đích khi cần và có số liệu đối chiếu được | scripts/seeds/migrations, model và kết quả kiểm tra thực tế. Chỉ nêu số lượng đã đối chiếu; số lượng chưa xác định được ghi nhận nội bộ khi cần theo dõi, hoặc lược khỏi báo cáo nếu không cần |
| 3.2.2–3.2.3 | Cách tích hợp lưu trữ tệp/email/dịch vụ ngoài và lớp tích hợp AI Kit/provider; đầu vào cấu hình an toàn, trách nhiệm, kết quả kết nối đã xác minh | backend/src/config, backend/src/services/ai-kit.service.js, file/storage owners, architecture, README; không đưa token, tài khoản, mật khẩu, nội dung env vào tài liệu |
| 3.3.1–3.3.5 | Mã cốt lõi, ảnh giao diện và kết quả cho các luồng tuyển dụng đã chọn | Product/Data V6/V9–V15, mã nguồn tương ứng, ca E4–E9 ở §6; phân biệt Company forced transfer với Platform eligibility loss |
| 3.4.1–3.4.3 | AI Pipeline, Sequence xuyên thành phần, ví dụ input/output, phương pháp tính điểm và giao diện cho ba AI Use Case | AI-V04–V06, mã AI Kit/Backend/Frontend, ca E1–E3 ở §6; đánh giá chất lượng tại 3.5.4 |
| Tài liệu tham khảo | Lập danh mục nguồn thực sự được trích dẫn ở Chương 1–3: giáo trình/bài báo, tài liệu chính thức công nghệ/provider, nguồn học thuật về phương pháp nếu dùng; lưu tác giả/tổ chức, tên, phiên bản hoặc năm, URL/DOI và mục đã dùng | Kiểm tra từng trích dẫn khớp nguồn và nội dung; đánh số khi đưa vào Google Docs, không tạo nguồn giả hoặc chép danh mục thư viện như tài liệu tham khảo |

Các mục lý thuyết, thuật ngữ, tổ chức mã nguồn và phương pháp có đủ nguồn có thể được viết/review trong Google Docs trước khi hoàn tất toàn bộ UML, kiểm thử hay baseline cuối. Đánh dấu dữ kiện biến động (phiên bản, số lượng dữ liệu, kết quả chạy, cấu hình triển khai) để xác minh lại trước khi nghiệm thu mục.

## 6. Kịch bản kiểm chứng đại diện

Mỗi ca phải có Actor, UC, mục tiêu, dữ liệu đã ẩn danh, môi trường/commit, mong đợi, thực tế, trạng thái và minh chứng. Tệp test có sẵn là nguồn để chọn ca; không có nghĩa test đã chạy trong S05.

| Ca | UC/mục tiêu | Kết quả cần quan sát | Nguồn test/minh chứng hiện có |
|---|---|---|---|
| E1 đánh giá CV | K-A1/O1 | Điểm, tiêu chí, góp ý và lỗi hợp lệ cho Generated/Uploaded CV | backend/test/candidate/ai-v04-slice-2-candidate-cv-evaluation.test.js; ai-kit/test/cv-evaluation.test.js; docs/evaluation/ai-kit/ai-v04-final-acceptance-evaluation.md |
| E2 tối ưu CV | K-A2/O2 | Preview không lưu; Diff; Commit tạo Draft; CV nguồn giữ nguyên; Proposal cũ/không hợp lệ bị từ chối | backend/test/candidate/ai-v06-r4-preview-commit-roundtrip.test.js; frontend/test/candidate-cv-optimization-workspace.test.js; AI-V06 status/evaluation |
| E3 gợi ý Job | K-A3/O3 | Default CV, Job hợp lệ, điểm/lý do, xếp hạng và tối đa 10; lỗi khi thiếu Default/AI thất bại | backend/test/candidate/ai-v05-slice-05-http.test.js; ai-kit/test/recommendation-scoring.test.js; AI-V05 status |
| E4 Direct Apply | K-R1/O4 | Application DIRECT_APPLICATION/APPLIED, chưa có Assignee, Submitted CV Snapshot; trùng Candidate–Job hoặc CV không hợp lệ bị từ chối | backend/test/application/v9-direct-apply-generated.test.js; v9-direct-apply-uploaded.test.js |
| E5 Invitation | K-R3–R4/O4 | Gửi/Accept tạo Application RECRUITER_INVITATION/CONTACTED với sender Assignee và Conversation; Reject/Expire không tạo Application; Send/Apply/Accept race chỉ có kết quả hợp lệ | backend/test/application/v15-slice08-atomic-accept-availability-handoff.test.js; v15-slice09-acceptance-concurrency-closure.test.js |
| E6 điều phối/Chat/lịch | K-R5–R10/O5 | Assign/đổi Assignee, quyền Conversation thay đổi, Candidate gửi Availability, Assignee đề xuất và Candidate phản hồi | backend/test/application/v10-assignment-concurrency-acceptance.test.js; v11-acceptance.test.js; v12-slice08-assignment-interview-compatibility.test.js |
| E7 Company handover | K-R11/O5 | Trước CompanyMember lock/terminate: Job chưa kết thúc có replacement Primary hợp lệ hoặc operation bị chặn; Application non-terminal về Unassigned, final guard; partial progress/retry được ghi đúng | backend/test/job/v6-forced-transfer-lock.test.js; v6-forced-transfer-terminate.test.js; backend/test/application/v10-lock-terminate-application-handoff.test.js |
| E8 Platform eligibility loss | K-R11/O5 | Platform User lock/terminate không mutate Job Team/membership, không cấp Admin quyền transfer; Application non-terminal auto-Unassign; Company xử lý Job-team sau | backend/test/application/v10-platform-admin-user-lifecycle-automatic-unassign.test.js; v10-slice07-handoff-lifecycle-boundary.test.js |
| E9 Notification/recovery | K-N12 và các K-R/O6 | Durable Notification tồn tại khi offline; recovery chống trùng; realtime là phân phối sau commit, không là nguồn lưu | backend/test/notification/v13-slice12-offline-reconnect-resync.test.js; V13 status |
| E10 nghiệp vụ nền | K-N13–N15/phạm vi tổng quan | Saved Jobs/Announcement/Statistics mô tả đúng hiện trạng, không nhận là trọng tâm hoặc tính năng đã xác minh production | backend/test/candidate/v16-saved-jobs.test.js; backend/test/admin/v18-statistics.test.js; V18 status; route/page thực tế |

Ảnh cần thu: hai đầu vào Application, trước/sau Assign và handover, Chat/Interview hai phía, ba kết quả AI, Notification và màn nền tiêu biểu. Ảnh phải từ ứng dụng thật trên baseline đã chốt, không dùng mockup như bằng chứng sản phẩm. Bảng test 3.5.2–3.5.3 có cả thành công/từ chối/race quan trọng; bảng 3.5.5 truy vết mục tiêu đến kết quả và giới hạn.

## 7. Nguồn và minh chứng cần hoàn thiện

| Nhóm | Nguồn hoặc việc cần chuẩn bị | Điều kiện dùng trong báo cáo |
|---|---|---|
| Nguồn sẵn có | Product/Data/Engineering contracts, mã Frontend/Backend/AI Kit, test chuyên biệt, báo cáo đánh giá AI và bằng chứng triển khai đã lưu | Dùng đúng phiên bản; đối chiếu hiện thực và quyết định Owner khi nguồn trạng thái cũ lệch nhau |
| Baseline báo cáo | Commit/nhánh, môi trường, dữ liệu ẩn danh và phiên bản tài liệu | Điều kiện nghiệm thu số liệu, ảnh giao diện và kết quả kiểm thử gắn với phiên bản sản phẩm; không chặn mô tả nghiệp vụ, thiết kế và hiện thực đã đủ nguồn |
| Minh chứng kết quả | Ảnh xuyên Actor, log/kết quả test, ví dụ AI input/output, bảng truy vết mục tiêu và nguồn trích dẫn | Chỉ kết luận trong phạm vi minh chứng thu được; ghi rõ trường hợp không thực hiện hoặc giới hạn phép đánh giá |
| Kiểm chứng bổ sung theo tuyên bố | AI-V05: retrieval/semantic quality, live rerun sau sửa F03 và timeout, Atlas token usage, Backend full gate; AI-V06: luồng trình duyệt/provider; tích hợp production và các gate tương ứng nếu báo cáo cần khẳng định các kết quả đó | Owner đã chấp nhận phạm vi chức năng; việc đo hay chạy bổ sung phụ thuộc vào tuyên bố cụ thể trong báo cáo, không mặc định bắt buộc khảo sát lại |
| Tài liệu nguồn và bàn giao | V16 chưa có Data Contract riêng; REPORT_TEMPLATE/REPORT_OUTLINE trong tmp/ bị Git ignore | Với V16, trình bày hành vi đã xác nhận và không tự dựng Data Contract. Bàn giao đủ bốn tài liệu cho Supervisor trước khi thay Project Sources |

Khoảng trang ở phụ trợ A của template là định hướng, không phải quy định PTIT hoặc quota hình. Chương 2 cần đủ chỗ cho ba mô hình và các tương tác trọng tâm; chương 3 ưu tiên 3.3, 3.4, 3.5. Khi có quy định trang chính thức, đối chiếu trước khi nghiệm thu và dàn trang cuối.

## 8. Điều phối viết và nghiệm thu

1. Chọn mục theo sản phẩm và nguồn đã có; dùng template cho cấu trúc, outline cho nội dung, plan cho minh chứng. Mục độc lập có đủ nguồn có thể được viết trước khi hoàn thành mọi UML hoặc khóa baseline kết quả cuối.
2. Hoàn thiện Use Case, ba mô hình, các biểu đồ và phần hiện thực theo danh mục ở §2–§5; giữ truy vết mục tiêu → yêu cầu → Use Case → thiết kế → hiện thực → kiểm thử. Cả ba AI Use Case có Sequence xuyên thành phần; Interview Scheduling có Sequence riêng; Company forced transfer tách khỏi Platform eligibility loss.
3. Thu thập nguồn trích dẫn và minh chứng tương ứng khi viết; chốt baseline khi nghiệm thu số liệu và kết quả kiểm thử hoặc triển khai gắn với phiên bản sản phẩm. Kết quả chưa có chứng cứ được để mở trong kế hoạch, không đưa vào báo cáo như kết quả đã đạt.
4. Supervisor, Codex và Writer phối hợp theo nhu cầu từng mục; không đặt review trung gian hay khảo sát lại thành điều kiện mặc định. Ghi tiến độ và kết quả review trực tiếp trong [PROGRESS](https://docs.google.com/document/d/1Fa8Fe3kk5f-KMLj_XM9GV_mkUm9eMLFEC8dATHTozRk/edit); đối chiếu quy định PTIT khi có tài liệu chính thức. Trước khi thay Project Sources, bàn giao bốn file và diff cho Supervisor review.
