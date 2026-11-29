# JOBHUB AI Kit

`@jobhub/ai-kit` là package Node.js ES Modules riêng của JOBHUB, được backend dùng qua `file:../ai-kit`. AI Kit chạy **trong cùng backend process**: không có HTTP server, port, database connection hay service deploy riêng. Backend production đang dùng [`backend/Dockerfile`](../backend/Dockerfile) với build context ở root để đóng gói cả `ai-kit/` và `backend/` lên Render.

README này mô tả cách cài, API package và giới hạn kỹ thuật. [AI Kit roadmap](../docs/product/ai-kit/roadmap.md), [Product Specifications](../docs/product/ai-kit/versions/) và [Data Contracts](../docs/data/ai-kit/versions/) quy định phạm vi nghiệp vụ/dữ liệu; [Project Status](../docs/project-status/index.md#ai-kit) ghi nhận triển khai, acceptance và verification từng phiên bản. Các capability liên quan Job/CV vẫn tuân theo Backend Product/Data authority.

## Cách AI Kit hoạt động

Phase AI Kit giải quyết ba nhu cầu của Candidate: **đo mức phù hợp của CV với Job**, **hiểu và cải thiện CV**, và **khám phá Job phù hợp từ CV mặc định**. Các use case dùng chung dữ liệu Job/CV đã chuẩn hóa nhưng phục vụ những quyết định khác nhau. Candidate quyết định chọn Job/CV, xem đề xuất, lưu Draft và ứng tuyển; điểm AI không phải xác suất được tuyển dụng.

```mermaid
flowchart LR
    Candidate[Candidate yêu cầu] --> Backend[Backend kiểm tra quyền và đọc Job/CV]
    Backend --> Normalize[AI-V01/V02 chuẩn hóa Job/CV]
    Normalize --> Match[AI-V03 chấm điểm một cặp Job–CV]
    Normalize --> Evaluate[AI-V04 đánh giá và dùng chính sách điểm V03]
    Evaluate --> Preview[AI-V06 tạo Proposal và Preview Diff]
    Preview --> Decision{Candidate xác nhận lưu?}
    Decision -->|Có| Draft[Backend tạo Generated CV Draft mới]
    Backend --> Default[Chuẩn hóa Default CV]
    Default --> Retrieval[AI-V05 truy hồi Job bằng Atlas Vector Search]
    Retrieval --> Rank[Batch assessment và xếp điểm theo V03]
    Rank --> Recommendations[Tối đa 10 Job và lý do]
```

Backend là nơi xác thực Candidate, kiểm tra quyền với Job/CV, quản lý MongoDB và ghi Draft. AI Kit cung cấp chuẩn hóa, đánh giá ngữ nghĩa, phép tính điểm và nội dung đề xuất qua `createAiKit`. Generated CV dùng dữ liệu Builder; Uploaded PDF CV được trích text layer và chuẩn hóa ngữ nghĩa. Profile chỉ tiếp tục vào các use case khi đáp ứng trạng thái `READY`; lỗi AI/provider không được đổi thành điểm 0 giả.

### Chấm điểm CV theo Job (AI-V03)

Candidate chọn một Job đang được phép xem và một CV thuộc quyền của mình; Backend chuẩn bị `JobMatchProfile` và `CVMatchProfile`, rồi gọi `matchJobCv` qua `POST /api/candidate/jobs/:jobId/match`. LLM đối chiếu **yêu cầu kỹ năng** với bằng chứng trong CV, kể cả kỹ năng tương đương về ngữ nghĩa. Mã hệ thống chấm bốn nhóm metadata còn lại và tính Match Score; LLM không tự đặt trọng số hay điểm tổng.

| Tiêu chí | Trọng số trong Match Score |
| --- | ---: |
| Kỹ năng | 40% |
| Nhóm nghề nghiệp (Career Category) | 25% |
| Mức kinh nghiệm (Experience Level) | 25% |
| Loại hình việc làm (Employment Type) | 5% |
| Hình thức làm việc (Work Mode) | 5% |

Mỗi điểm thành phần nằm trong 0–100. Khi cả hai nhóm kỹ năng đều có yêu cầu, Required đóng góp 80% điểm kỹ năng, Preferred/Unspecified đóng góp 20%. Kết quả gồm điểm tổng, năm điểm thành phần, trọng số và mức đóng góp; không lưu Match Result vào database. **Thiếu bằng chứng** khác với **có bằng chứng không phù hợp**; thiếu dữ liệu có thể cho một thành phần 0 nhưng lỗi inference phải trả lỗi. Xem [Product AI-V03](../docs/product/ai-kit/versions/v03-job-cv-matching-scoring.md) và [owner tính điểm](src/matching/weighted-match-scoring.js).

### Đánh giá CV và gợi ý cải thiện (AI-V04)

Use case này bổ sung phần giải thích cho cùng chính sách chấm điểm. Candidate chọn Job/CV và gọi `POST /api/candidate/jobs/:jobId/evaluate-cv`. Backend kiểm tra quyền và chuẩn hóa dữ liệu; một lần LLM inference trả đánh giá kỹ năng có cấu trúc, nhận xét tổng quan, nhận xét cho năm tiêu chí và góp ý theo các phần CV. AI Kit kiểm tra kết quả và dùng phép tính V03 để tính điểm chính thức. Vì vậy **nhận xét do AI tạo, điểm do quy tắc hệ thống tính**.

Ứng viên có thể thấy vì sao CV hiện tại phù hợp hoặc còn thiếu bằng chứng, rồi tự quyết định sửa nội dung nào trước khi ứng tuyển. Góp ý cũng có thể nhắc đến kinh nghiệm, dự án, học vấn hoặc chứng chỉ dù chúng không phải tiêu chí điểm độc lập. Kết quả đánh giá không tự lưu, sửa CV, tạo bản CV mới hay Apply; một gợi ý viết lại chỉ là tư vấn và không được trình bày kinh nghiệm giả định như sự thật. Xem [Product AI-V04](../docs/product/ai-kit/versions/v04-cv-evaluation-improvement.md) và [evaluation owner](src/evaluation/cv-evaluation.js).

### Tối ưu CV theo Job (AI-V06)

Sau khi đánh giá, Candidate có thể yêu cầu tạo bản CV hướng đến Job đó. Luồng hiện tại gồm hai HTTP action: `POST /api/candidate/jobs/:jobId/optimize-cv/preview` và `POST /api/candidate/jobs/:jobId/optimize-cv/commit`.

1. **Preview:** Backend đọc lại Job/CV được phép dùng, bảo đảm kết quả AI-V04 thuộc đúng cặp Job–CV và tạo Generated baseline. Với Uploaded PDF, việc chuyển nội dung sang baseline là best-effort. AI Kit dùng Job, bằng chứng CV và góp ý V04 để đề xuất thay đổi trong bảy phần nghề nghiệp: tóm tắt, kỹ năng, kinh nghiệm, dự án, học vấn, chứng chỉ và ngôn ngữ. Backend ghép đề xuất với baseline, trả bản trước/sau và một Proposal có chữ ký; bước này **chưa ghi CV**.
2. **Diff và quyết định:** Frontend cho Candidate so sánh baseline với nội dung đề xuất. Candidate có thể bỏ qua; hệ thống không tự chấp nhận nội dung AI.
3. **Commit:** Backend xác minh chữ ký Proposal, thời hạn 60 phút, danh tính, quyền truy cập và revision của CV nguồn. Nếu CV nguồn đã đổi, yêu cầu bị từ chối để Candidate Preview lại. Commit không gọi AI lần nữa; Backend tạo một `GENERATED/DRAFT` mới đúng từ nội dung đã xem, giữ CV nguồn nguyên vẹn. Candidate tiếp tục xem, chỉnh sửa và tự quyết định Activate hoặc dùng Draft.

AI không được bịa kỹ năng, chức danh, thời gian, bằng cấp hoặc thành tích để khớp Job. Proposal không được lưu phía server; Commit trong MVP chưa có idempotency, nên khi kết quả lưu không rõ vì lỗi mạng, Candidate cần kiểm tra CV Library trước khi thử lại. Tối ưu không bảo đảm điểm CV tăng. Xem [Product AI-V06](../docs/product/ai-kit/versions/v06-job-targeted-cv-optimization.md), [AI optimization owner](src/optimization/cv-optimization.js) và [Backend Preview/Commit owner](../backend/src/services/candidate-cv-optimization.service.js).

### Tìm việc phù hợp (AI-V05)

Candidate đặt một CV `ACTIVE` làm Default và yêu cầu gợi ý tại `POST /api/candidate/job-recommendations`. Backend chỉ dùng CV mặc định của chính Candidate; nếu không có CV hợp lệ, hệ thống trả lỗi để Candidate chọn CV thay vì tự chọn một CV khác.

1. Chuẩn hóa Default CV bằng AI-V01 hoặc AI-V02 và tạo văn bản truy vấn nghề nghiệp.
2. Atlas Vector Search dùng `embeddingText` của Job để truy hồi Job có liên quan ngữ nghĩa. Mã hiện tại lấy tối đa 50 kết quả truy hồi và chọn tối đa 12 Job cho lần đánh giá; Backend lọc theo Job/Company đang đủ điều kiện hiển thị.
3. AI Kit đánh giá kỹ năng và tạo lý do cho tập Job trong **một batch**. Sau đó hệ thống áp dụng đúng năm tiêu chí/trọng số V03 cho từng Job, sắp xếp theo Match Score giảm dần và trả tối đa 10 Job cùng điểm và lý do.

Vector similarity chỉ chọn ứng viên cho bước đánh giá, **không phải Match Score** hay thứ tự cuối. AI-V05 không lọc hoặc cộng điểm theo Location/Salary, không có ngưỡng điểm tối thiểu và không tự Apply. Nếu batch AI trả kết quả thiếu/sai cấu trúc, request thất bại thay vì trả danh sách chấm điểm giả. [Product AI-V05](../docs/product/ai-kit/versions/v05-candidate-job-recommendation.md), [Backend retrieval owner](../backend/src/services/candidate-job-recommendation-retrieval.service.js) và [ranking owner](../backend/src/services/candidate-job-recommendation.service.js) mô tả chi tiết; Final Acceptance vẫn `PENDING`.

## Trạng thái capability

| Phiên bản | Năng lực đang có | Trạng thái ghi nhận |
| --- | --- | --- |
| AI-V01 | Chuẩn hóa Job và Generated CV; backend consumer nội bộ | Đã triển khai, xác minh offline; Final Acceptance chờ recheck |
| AI-V02 | Chuẩn hóa Uploaded PDF CV, đọc PDF Buffer và semantic extraction | Final Acceptance `ACCEPTED`; backend consumer nội bộ |
| AI-V03 | Match Result, semantic assessment và weighted scoring; Candidate HTTP entry | Đã triển khai/xác minh offline, Final Acceptance `ACCEPTED` |
| AI-V04 | Đánh giá CV theo Job, feedback và gợi ý cải thiện | Product/Functional Acceptance `ACCEPTED`; full Backend gate cho phase này chưa chạy |
| AI-V05 | Job embedding text, CV query, retrieval, batch semantic assessment, ranking và Candidate recommendation API | Slice đã triển khai; Final Acceptance `PENDING` |
| AI-V06 | Tối ưu CV theo Job; backend/frontend Preview → Diff → Commit tạo Generated Draft | Product Owner chấp nhận phase; một số full gate/live fallback/E2E còn chưa xác minh |

Bảng tóm tắt [status leaf](../docs/project-status/index.md#ai-kit), không thay thế chi tiết acceptance. AI-V05 roadmap vẫn ghi implementation `NOT STARTED` dù status leaf và mã đã có các slice; dùng status leaf để theo dõi bằng chứng triển khai và báo cáo độ lệch này trước khi tuyên bố version hoàn tất.

## Cài đặt và chạy local

Cần Node.js 22.x và npm. Cài AI Kit trước Backend vì `npm ci` trong backend tạo sibling symlink tới package nhưng không cài dependency của nó:

```bash
cd ai-kit
npm ci
cd ../backend
npm ci
```

Không có lệnh `start` cho AI Kit. Từ `backend/`, chạy `npm run dev` hoặc `npm start` sau khi cấu hình [`backend/.env`](../backend/.env.example). Docker development và Render production đều dùng build context repository root. `backend/Dockerfile` cài dependency của AI Kit rồi Backend trong cả hai stage.

## Public API và ownership

Package root chỉ export factory:

```js
import { createAiKit } from '@jobhub/ai-kit'
```

`createAiKit({ llm, logger })` nhận logger do Backend sở hữu và provider config tùy chọn; instance trả về có các method hiện hành:

| Nhóm | Method |
| --- | --- |
| Normalization | `normalizeJob`, `normalizeGeneratedCv`, `normalizeUploadedCv` |
| Matching/evaluation | `matchJobCv`, `evaluateCv` |
| Recommendation | `buildJobEmbeddingText`, `buildCvQueryText`, `assessRecommendationBatch`, `scoreRecommendationAssessment` |
| Optimization | `optimizeCv` |

[`src/create-ai-kit.js`](src/create-ai-kit.js) là owner của factory và composition. Backend tích hợp qua [`backend/src/services/ai-kit.service.js`](../backend/src/services/ai-kit.service.js); authorization, MongoDB, persistence, HTTP, worker, config và logger thuộc Backend. Candidate HTTP endpoints có trong [Backend README](../backend/README.md#candidate-saved-jobs-và-ai). Không import sâu từ `src/` vào backend production và không đọc `process.env` trong AI Kit source.

```text
src/
├── normalization/    # Job, Generated CV và Uploaded CV
├── matching/         # Match orchestration, semantic + deterministic scoring
├── evaluation/       # CV evaluation
├── recommendation/   # Embedding/query text, batch assessment, scoring
├── optimization/     # CV optimization
├── llm/              # Codex, Gemini, Groq adapters và fallback
└── document/         # PDF.js text extraction
```

## Provider và PDF

Backend sở hữu `CCPRO_API_KEY`, `CCPRO_BASE_URL`, `CCPRO_MODEL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL` trong [`backend/.env.example`](../backend/.env.example). AI Kit nhận cấu hình đã chuẩn hóa bằng injection, không có `.env` riêng. Chỉ cấp credential cho provider cần dùng; không đưa credential vào repository hoặc log.

Adapter Codex dùng Responses API; Gemini/Groq có adapter riêng. AI-V06 có fallback theo thứ tự Codex → Gemini → Groq cho kết quả hợp lệ; không suy ra rằng một lần smoke của một provider đã chứng minh toàn chuỗi. Provider calls có thể tiêu tốn quota và chịu giới hạn mạng/model. [AI Kit foundation status](../docs/project-status/ai-kit/foundation.md) ghi hợp đồng retry/fallback, logging và giới hạn runtime.

PDF.js (`pdfjs-dist` khóa phiên bản `5.6.205`) đọc text layer từ file/Buffer PDF; ảnh scan không có OCR nên có thể không trích được chữ. Luồng Uploaded CV có semantic extraction nhưng kết quả chất lượng phụ thuộc PDF và provider. Mỗi lần extraction sở hữu và dọn loading task của chính nó.

## Kiểm tra

Chạy offline từ `ai-kit/`:

```bash
npm run lint
npm test
npm run verify:agent
```

`verify:agent` là gate ESLint + Vitest, không gọi provider thật. Khi thay đổi Backend integration, chạy thêm `cd ../backend && npm run verify:agent`. Live smoke là thao tác tường minh, có thể dùng quota:

```bash
npm run smoke:codex
npm run smoke:uploaded-cv:codex
npm run smoke:gemini
npm run smoke:groq
```

Các script smoke đi qua backend tooling và đọc cấu hình từ Backend. Không có một kết quả smoke đơn lẻ nào xác nhận mọi provider, fallback, browser flow hoặc production deployment.

## Tài liệu liên quan

- [AI Kit Product Roadmap](../docs/product/ai-kit/roadmap.md), [Product Specifications](../docs/product/ai-kit/versions/) và [Data Contracts](../docs/data/ai-kit/versions/).
- [AI Kit status](../docs/project-status/index.md#ai-kit) và [foundation](../docs/project-status/ai-kit/foundation.md).
- [Architecture](../docs/engineering/architecture.md), [AI Kit Conventions](../docs/engineering/ai-kit-conventions.md) và [AI Kit Sources of Truth](../docs/engineering/ai-kit-source-of-truth.md).
- [Backend README](../backend/README.md) và [agent contract](AGENTS.md).
