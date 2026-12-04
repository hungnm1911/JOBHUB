# JOBHUB — Kế hoạch đồ án tốt nghiệp (S05 Planning Freeze)

- Trạng thái: kế hoạch S05 được lập theo yêu cầu của sinh viên ngày 2026-12-01; các quyết định còn mở được cập nhật theo thông báo owner chấp nhận ngày 2026-12-04 trong [decisions.md](decisions.md). Sinh viên thông báo supervisor đã chấp nhận S01–S04; tài liệu này không ghi thay xác nhận hoặc chữ ký của sinh viên/giảng viên.
- Loại đồ án: Build Thesis, PTIT, báo cáo tiếng Việt.
- Cấu trúc và quy chuẩn: [REPORT_TEMPLATE.md v1.1](../tmp/REPORT_TEMPLATE.md) là baseline; [REPORT_OUTLINE.md v1.1](../tmp/REPORT_OUTLINE.md) là định hướng ánh xạ đã đồng bộ 3.3/3.4. Không thay cấu trúc template. Bốn tài liệu tham chiếu REPORT_TEMPLATE.md, REPORT_OUTLINE.md, docs/plan.md và docs/decisions.md cần được lưu trữ ổn định, truy cập được trong Project BÁO CÁO LUẬN ÁN; nơi chia sẻ lâu dài chưa được chỉ định. Hai file trong tmp/ hiện bị Git ignore.
- Sinh viên đã có khung báo cáo và Google Docs đang hoàn thiện trong Project BÁO CÁO LUẬN ÁN trên ChatGPT. Kế hoạch này phục vụ đúng báo cáo đó, không tạo bản báo cáo song song hoặc xây dựng lại template/outline.
- Repository khảo sát: nhánh hungnm, commit 816d1944dc85403fb73b6265506b722f3baad35e, working tree sạch trước khi lập hai file S05. Đây là commit khảo sát, chưa phải baseline nguồn để lấy minh chứng cuối cùng.
- Baseline nguồn cho báo cáo: owner đã chấp nhận chốt sau, trước khi thu minh chứng cuối; commit/nhánh, môi trường, dữ liệu minh họa và phiên bản hai tài liệu báo cáo vẫn chưa được cung cấp. Không ghép kết quả từ nhiều commit thành một lần xác minh.
- Thẩm quyền nguồn: Product Specification quyết định nghiệp vụ; Data Contract quyết định persistence; Engineering Architecture/Source of Truth và mã nguồn cho biết thiết kế/hiện thực; Project Status và kết quả chạy thật cho biết mức xác minh. Đọc nguồn đúng phiên bản trước khi đưa một tuyên bố vào báo cáo.

## 1. Mục tiêu, phạm vi và cách đánh giá

Mục tiêu tổng quát: phân tích, thiết kế và trình bày hệ thống JOBHUB hỗ trợ ứng viên và tổ chức tuyển dụng qua quy trình tuyển dụng liên thông, với ba năng lực AI hỗ trợ ứng viên. Kết quả đánh giá dựa trên hành vi đã hiện thực và minh chứng có thể truy vết; không đặt ngưỡng định lượng chưa có căn cứ.

| Mục tiêu | Yêu cầu trong phạm vi | Sản phẩm cần có | Cách đánh giá và bằng chứng | Vị trí | Trạng thái minh chứng |
|---|---|---|---|---|---|
| O1 — Đánh giá/chấm điểm CV theo Job | Candidate chọn CV và Job hợp lệ; nhận điểm, nhận xét và góp ý có cấu trúc theo chính sách AI-V03/V04 | UC K-A1, AI Pipeline, Sequence xuyên Frontend–Backend–AI Kit, giao diện/kết quả | Ca Generated/Uploaded CV, kết quả HTTP/AI Kit, phản hồi lỗi, báo cáo đánh giá V04; không suy ra độ chính xác tổng quát | 2.1–2.3, 3.4.1, 3.5 | partial: có test/báo cáo; cần minh chứng trên baseline cuối |
| O2 — Tối ưu CV theo Job | Candidate xem Preview/Diff, xác nhận Commit để tạo Generated Draft mới; CV nguồn được giữ nguyên | UC K-A2, AI Pipeline, Sequence Preview–Commit, ảnh Diff/Draft | Kiểm tra không lưu ở Preview, Proposal hợp lệ/không hợp lệ, Draft mới, nguồn không đổi; ghi giới hạn Commit và chất lượng LLM | 2.1–2.3, 3.4.2, 3.5 | partial: có test/acceptance; thiếu full browser E2E/live provider cho luồng sửa đổi |
| O3 — Gợi ý tối đa 10 Job | Default CV hợp lệ; retrieval Job đủ điều kiện; semantic assessment, scoring/ranking, kiểm tra visibility | UC K-A3, AI Pipeline, Sequence xuyên thành phần, kết quả có điểm/lý do | Ca Generated/Uploaded Default CV; thứ tự điểm, giới hạn tối đa 10, Job đủ điều kiện, lỗi; đánh giá lý do trên tập ca có căn cứ | 2.1–2.3, 3.4.3, 3.5 | partial: owner chấp nhận Final Acceptance V05 với giới hạn kiểm chứng trong status leaf; còn thiếu minh chứng trên baseline báo cáo cuối |
| O4 — Tuyển dụng hai chiều và bảo toàn dữ liệu | Direct Apply và Job Invitation là hai đầu vào khác nhau, hội tụ về Application theo contract; snapshot giữ nội dung lịch sử | UC K-R1–R4, Activity/Sequence riêng cho từng nhánh, mô hình Application/Invitation/CV | Ca thành công, trùng Candidate–Job, snapshot, Accept/Reject/Expire, cạnh tranh Send/Apply/Accept | 2.1–2.3, 3.3.2, 3.5 | partial: backend V9/V15 đã xác minh; cần ảnh xuyên vai trò/baseline cuối |
| O5 — Điều phối tuyển dụng và bảo toàn trách nhiệm | Recruitment Team, Assignee, Pipeline, Chat, Interview; xử lý thay đổi trách nhiệm/eligibility đúng quyền và trạng thái | UC K-R5–R11, Activity/Sequence/State, ma trận quyền | Ca Assign/Reassign/Unassign, Chat, lịch, forced transfer cấp Company và eligibility loss cấp Platform, race/403/409 | 2.1–2.3, 3.3.3–3.3.5, 3.5 | partial: V6/V10–V13 đã xác minh; cần kịch bản giao diện liên thông |
| O6 — Giải thích và đánh giá giải pháp kỹ thuật | Tenant isolation, dynamic authorization, transaction/CAS, snapshot, durable notification/recovery/realtime, AI Kit integration | Architecture, ba mô hình riêng, bảng index/ràng buộc, mã minh họa, test tích hợp | Đối chiếu Product/Data với model/service/test và kết quả chạy tại baseline; chỉ kết luận trong phạm vi test thực hiện | 2.3, 3.3–3.6 | partial: có nguồn và test; bằng chứng cuối chưa thu thập |

Phạm vi tổng quan bao gồm tài khoản, Company/onboarding, nhân sự Recruiter, danh mục, Job lifecycle, Job Discovery, Candidate Profile/CV Library, Candidate Search PUBLIC CV, Saved Jobs theo mã hiện có, Application, Invitation, Chat/Interview, Notification, Admin Announcement/Statistics và ba năng lực AI. Phần chuyên sâu chỉ chọn các pipeline O1–O6. Owner chấp nhận giữ V19 Termination Lifecycle ngoài phạm vi kết quả hiện tại và chưa quy toàn bộ kết quả thành đóng góp cá nhân; hai nội dung này không chặn Planning, nhưng cần phạm vi và minh chứng trước khi tuyên bố kết quả. Không tự động Apply, quyết định tuyển dụng thay doanh nghiệp, huấn luyện LLM, chatbot nhiều lượt hoặc cam kết chất lượng AI chưa được chứng minh.

Lưu ý Saved Jobs: backend có route/service/model/test và frontend có trang; owner đã chấp nhận Product scope V16 nhưng Data Contract V16 chưa có, Backend roadmap vẫn ghi PLANNED và Project Status chưa có leaf V16. Chỉ mô tả hiện trạng mã nguồn ở phân tích tổng quan, không ghi V16 đã hoàn tất hoặc có đủ Product/Data authority. Admin Announcement/Statistics V18 có Product Specification và status hoàn thành; đưa vào tổng quan, không thành phần chuyên sâu. Rich Text V17 chỉ giải thích khi cần cho Job/CV/snapshot, không tạo một UC trọng tâm.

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

Mô hình phân tích không được suy trực tiếp từ danh sách Mongoose model; mô hình thiết kế không giả định mỗi khái niệm tương ứng một collection. Data Contract quyết định persistence: [V9](data/backend/versions/v9-candidate-direct-apply-application-data-model.md), [V10](data/backend/versions/v10-application-assignment-recruitment-pipeline-data-model.md), [V12](data/backend/versions/v12-interview-schedule-data-model.md), [V13](data/backend/versions/v13-notification-realtime-distribution-data-model.md), [V15](data/backend/versions/v15-job-invitation-recruiter-sourcing-data-model.md), [AI-V05](data/ai-kit/versions/v05-candidate-job-recommendation.md), [AI-V06](data/ai-kit/versions/v06-job-targeted-cv-optimization.md). SavedJob là mã hiện có, không tự biến V16 PLANNED thành Product/Data Contract đã duyệt.

## 5. Nội dung 3.3 và 3.4

| Mục lặp trong template | Nội dung |
|---|---|
| 3.3.1 Nền tảng quy trình tuyển dụng | Company, Job duyệt/đăng, CV Library, Discovery/Candidate Search; Admin Announcement/Statistics và Saved Jobs chỉ ghi nhận ở tổng quan, không đi sâu |
| 3.3.2 Hai nhánh tạo Application | Direct Apply và Invitation tách luồng rồi chỉ ra hội tụ; snapshot, uniqueness, quyền và transaction/CAS |
| 3.3.3 Team, phân công và Pipeline | Primary/Supporting/current Assignee; Assign/Reassign/Unassign, xử lý status; dynamic authorization và tenant isolation |
| 3.3.4 Conversation, lịch và Notification | Chat theo quyền hiện hành; Availability/Proposal/response; durable event, recovery, realtime như hệ quả nghiệp vụ |
| 3.3.5 Chuyển giao trách nhiệm | Tách Company forced transfer trước CompanyMember lifecycle khỏi Platform User eligibility loss; Job-team recovery và Application automatic Unassign; không lẫn V19 |
| 3.4.1 Đánh giá CV theo Job | Input, chuẩn hóa, semantic assessment, chính sách điểm V03, output/feedback, lỗi và giao diện |
| 3.4.2 Tối ưu CV theo Job | V04 feedback context, Preview/Proposal/Diff/Commit, Generated Draft mới, bảo toàn nguồn và giới hạn |
| 3.4.3 Gợi ý tối đa 10 Job | Default CV, vector retrieval, batch assessment, weighted scoring/ranking, visibility và giới hạn kết quả |

Ở 3.3/3.4 chỉ trích mã cốt lõi và ảnh thật. 3.5.4 mới nhận xét chất lượng AI; 3.6 chỉ mô tả triển khai đã xác minh. Không thêm chương hoặc mục cấp cao.

Tên và thứ tự 3.3.1–3.3.5, 3.4.1–3.4.3 ở trên đã được owner chấp nhận ngày 2026-12-04 và đồng bộ vào REPORT_OUTLINE.md; đây là ánh xạ nội dung, không thay cấu trúc template.

### Kế hoạch nội dung còn lại theo template

| Vị trí | Việc chuẩn bị và sản phẩm đầu ra | Nguồn/điều kiện nghiệm thu của mục |
|---|---|---|
| Chương 1, 1.1 và 1.5 | Chọn khái niệm Job, CV, Application, Recruitment Team, tuyển dụng hai chiều và đặc điểm hệ thống thực sự cần cho O1–O6; kết luận chương chỉ tổng hợp cơ sở đã trình bày | Thuật ngữ từ Product Specification; đối chiếu mục tiêu và phạm vi S02. Không lặp đặc tả Use Case ở Chương 2 |
| Chương 1, 1.2 | Xác định đúng mô hình kiến trúc đang áp dụng ở mức nguyên lý, thành phần, cách phối hợp, ưu/nhược điểm và lý do chọn; sơ đồ lý thuyết khi làm rõ lập luận | Tài liệu kiến trúc chính thức của công nghệ và docs/engineering/architecture.md; phân biệt với Architecture Diagram JOBHUB thực tế ở 2.3.1 |
| Chương 1, 1.3 | Xác minh các công nghệ Frontend, Backend, MongoDB/Mongoose, Socket.IO, lưu trữ/dịch vụ ngoài và triển khai thật; giải thích vai trò, cơ chế cần thiết, ưu/nhược điểm và lý do lựa chọn | package manifests, README, architecture, cấu hình đã lược bí mật và tài liệu chính thức của công nghệ; không liệt kê toàn bộ dependency |
| Chương 1, 1.4 | Chuẩn bị lý thuyết LLM, prompt, embedding, semantic/vector search, phương pháp đánh giá/tính điểm và provider thực dùng cho ba AI Use Case | AI Product/Data, mã AI Kit, tài liệu chính thức/bài báo phù hợp. Không mô tả huấn luyện mô hình nếu chỉ tích hợp; không lặp pipeline hiện thực 3.4 |
| 3.1.1–3.1.3 | Bảng môi trường/công cụ và phiên bản đã xác minh; cây mã nguồn rút gọn frontend/backend/ai-kit; cấu hình chạy local cần thiết ở mức không tiết lộ secret | package manifests, README và cấu trúc repo tại commit nêu trong mục. Có thể chuẩn bị mô tả trước baseline cuối, cập nhật phiên bản/đường dẫn khi chốt |
| 3.2.1 | Nguồn, cách chọn/chuẩn hóa và seeding dữ liệu mẫu; cơ chế khởi tạo CSDL/index/ràng buộc; bảng nguồn–loại–quy mô thực tế–mục đích nếu xác minh được | scripts/seeds/migrations, model và kết quả kiểm tra thực tế. Để trống số lượng/chưa xác minh thay vì suy ra từ kế hoạch hoặc dữ liệu production chưa kiểm tra |
| 3.2.2–3.2.3 | Cách tích hợp lưu trữ tệp/email/dịch vụ ngoài và lớp tích hợp AI Kit/provider; đầu vào cấu hình an toàn, trách nhiệm, kết quả kết nối đã xác minh | backend/src/config, backend/src/services/ai-kit.service.js, file/storage owners, architecture, README; không đưa token, tài khoản, mật khẩu, nội dung env vào tài liệu |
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

## 7. Minh chứng có sẵn, khoảng trống và giới hạn

| Trạng thái | Nội dung | Việc cần làm/nguồn |
|---|---|---|
| Có | Product/Data/Architecture, mã FE/BE/AI Kit, test chuyên biệt, status leaf V6/V9–V15 và V18, báo cáo AI-V04/V06, endpoint deployment đã được ghi nhận | Dùng như nguồn khảo sát; xác nhận lại trên baseline cuối trước khi tuyên bố test/triển khai đạt |
| Cần thu | Commit/nhánh baseline cuối, môi trường/dữ liệu ẩn danh, ảnh GUI xuyên Actor, kết quả gate/test trên commit đó, ví dụ AI input/output, bảng truy vết và nguồn trích dẫn | Trước khi chốt các tuyên bố kết quả và nghiệm thu các mục liên quan; không chặn viết mục độc lập đã đủ nguồn |
| Chưa xác minh đầy đủ | V05 retrieval/semantic quality và live rerun sau sửa F03 (Final Acceptance được owner chấp nhận với giới hạn này); V04 Backend full gate; V06 amended flow full gates/live provider/browser E2E; full production authenticated flows/Socket/upload/SMTP/AI; frontend gate chung tại status được đọc | Chỉ ghi kết quả theo phạm vi đã có; bổ sung kiểm chứng nếu cần chứng minh tuyên bố, hoặc ghi giới hạn. Không thêm implementation để làm đẹp báo cáo |
| Cần xử lý về nguồn | Product scope V16 đã được chấp nhận nhưng Data Contract V16 chưa có; template/outline ở tmp bị ignore | Dẫn roadmap cho authority, status leaf/code cho hiện trạng; không tuyên bố V16 hoàn tất. Bảo đảm bốn tài liệu tham chiếu được lưu ổn định trong workspace báo cáo, chưa có nơi chia sẻ lâu dài được chỉ định |
| Owner chấp nhận hoãn/giới hạn | V19 Termination Lifecycle; phạm vi đóng góp cá nhân; giới hạn trang chính thức PTIT nếu có | Không chặn Planning; chỉ đưa kết quả/đóng góp khi có phạm vi, xác nhận và chứng cứ; đối chiếu quy định trang khi được cung cấp |

Khoảng trang ở phụ trợ A của template là định hướng, không phải quy định PTIT hoặc quota hình. Chương 2 cần đủ chỗ cho ba mô hình và các tương tác trọng tâm; chương 3 ưu tiên 3.3, 3.4, 3.5. Khi có quy định trang chính thức, đối chiếu trước khi nghiệm thu và dàn trang cuối.

## 8. Workflow viết và nghiệm thu theo từng mục

1. Tiếp tục trên khung báo cáo và Google Docs hiện có trong Project BÁO CÁO LUẬN ÁN. Với mỗi mục, mở đúng mục của template/outline, xác định mục tiêu, nguồn, đầu ra và tiêu chí nghiệm thu; không tạo báo cáo song song.
2. Chọn mục đủ nguồn để viết và review trước: khái niệm/lý thuyết có nguồn ở Chương 1, tổ chức mã nguồn và phương pháp ở 3.1, phần mô tả tích hợp ở 3.2 đã xác minh. Ghi rõ dữ kiện còn chờ thay vì điền số liệu, phiên bản hoặc kết quả chưa kiểm tra. Không cần hoàn thành mọi UML, mọi test hay khóa baseline cuối để bắt đầu các mục độc lập này.
3. Với từng nhóm nghiệp vụ Chương 2, gán mã UC chính thức và hoàn thiện phần yêu cầu/kịch bản liên quan từ Product Specification; cập nhật truy vết O → FR/NFR → UC. Trích xuất lớp trước Class Diagram phân tích của nhóm; tiếp tục sang Class Diagram thiết kế và Database Diagram với bảng chuyển đổi/nguồn Data Contract. Nghiệm thu từng sản phẩm theo sự nhất quán của nó, không đợi toàn bộ hình của Chương 2 mới review mục đã xong.
4. Với từng pipeline 3.3/3.4, hoàn thiện các Activity/Sequence/State/AI Pipeline cần cho chính mục đó, đối chiếu hiện thực và giải thích ngoại lệ. Cả ba AI Use Case có Sequence xuyên thành phần; Interview Scheduling có Sequence riêng; Company forced transfer và Platform eligibility loss được tách rõ. Trình bày giao diện/kết quả chỉ trong phạm vi đã có minh chứng.
5. Thu thập minh chứng và thực hiện kiểm chứng cần thiết khi chốt các mục có tuyên bố kết quả, đặc biệt 3.2.1, 3.3–3.6. Trước minh chứng cuối, sinh viên xác định commit/nhánh, môi trường, dữ liệu và nơi lưu ổn định bốn tài liệu tham chiếu; ghi lệnh/thời điểm/pass/fail/giới hạn thực. Không coi test lịch sử trên commit khác là gate của baseline cuối.
6. Chuẩn bị tài liệu tham khảo song song với từng mục: lưu nguồn và trang/đoạn hoặc phần tài liệu hỗ trợ luận điểm; chỉ đưa nguồn thật đã dùng vào danh mục và kiểm tra trích dẫn trong Google Docs.
7. Nghiệm thu từng mục bằng đối chiếu template, outline, Product/Data/Architecture/Status, mã nguồn và minh chứng phù hợp; kiểm tra thuật ngữ, mã UC/hình/bảng, nguồn trích dẫn và giới hạn. Mục thiếu chứng cứ để kết luận giữ trạng thái chưa nghiệm thu, không ngăn các mục độc lập tiếp tục.
8. Danh mục 3.3.x/3.4.x đã được owner chấp nhận và đồng bộ vào outline ngày 2026-12-04. Cuối cùng rà truy vết xuyên báo cáo, dung lượng/quy định PTIT nếu có, V19 và đóng góp cá nhân khi có phạm vi cùng minh chứng.

DoD của một mục báo cáo: đúng vị trí và sản phẩm template; mỗi tuyên bố có nguồn phù hợp; biểu đồ/bảng nhất quán với nghiệp vụ và hiện thực; số liệu/kết quả có bằng chứng trên phiên bản được nêu; các giới hạn chưa xác minh được ghi thật. Mục thuần lý thuyết hoặc phương pháp không cần bằng chứng kiểm thử sản phẩm.

DoD của handoff Planning: hai baseline được dẫn đúng; bốn finding F01–F04 và S05 Amendment đã phản ánh; mục tiêu–artifact–evidence–vị trí có thể truy vết; danh mục UC tổng quan và sâu, biểu đồ, ba mô hình, Chương 1, 3.1–3.4, tài liệu tham khảo, ca minh chứng và gaps đủ để phiên mới bắt đầu; commit khảo sát và yêu cầu khóa baseline cuối cho minh chứng được ghi; không có số đo bịa hoặc xác nhận thay sinh viên/giảng viên. DoD này chỉ áp dụng cho kế hoạch, không khẳng định báo cáo hoặc sản phẩm đã được kiểm thử trong S05.
