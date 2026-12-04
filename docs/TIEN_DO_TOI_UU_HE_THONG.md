# KẾ HOẠCH & TIẾN ĐỘ TỔNG THỂ DỰ ÁN ADVISION AI (CẬP NHẬT ĐỒ ÁN TỐT NGHIỆP)

**Dự án:** AdVision - Hệ Thống Cố Vấn Thẩm Định Thị Giác Hình Ảnh Quảng Cáo  
**Sinh viên thực hiện:** Trần Thái Cương (MSSV: 2255010026)  
**Kiến trúc:** Compound AI System & Multi-Agent Architecture (SOA v2)  
**Cập nhật lần cuối:** 21/11/2026

---

## 1. ĐỊNH HƯỚNG CHIẾN LƯỢC: CHỨNG MINH KHỐI LƯỢNG ĐỒ ÁN

> [!IMPORTANT]
> **Giải quyết bài toán "Xây dựng" vs "Gọi API bên thứ ba":**  
> Hội đồng bảo vệ thường e ngại việc sinh viên "chỉ gọi API đơn giản". Để chứng minh tính khoa học và khối lượng kỹ thuật vượt trội, AdVision không đóng vai trò một wrapper đơn thuần, mà là một **Hệ thống AI phức hợp (Compound AI System)** kết hợp giữa:
> 1. **Local Computer Vision & Rule-based Tools (Phần tự xây dựng cục bộ 100%):** OCR bóc tách chữ, thuật toán đo tương phản WCAG 2.1, phân tích bảng màu chủ đạo (Color Palette Extraction), Saliency Map vùng nhìn.
> 2. **Kiến trúc Agentic AI có điều phối (Planner & RAG):** Độc lập truy xuất 22 quy chuẩn thiết kế, phân loại ngành hàng, chia nhỏ chuỗi tư duy (Multi-step Reasoning).
> 3. **Lớp trừu tượng API đa nhà cung cấp (Universal API Adapter):** Tự động chuyển đổi Gemini / OpenAI / Claude, ép chuẩn JSON Schema, cơ chế Retry/Backoff, Cache hash ảnh và giám sát token.
>
> 💡 **ĐỊNH HƯỚNG THIẾT KẾ CONVERSATIONAL AI CHUẨN MỰC (CLAUDE.AI & CHATGPT STYLE):**
> Hệ thống kiên định không chạy đua theo hướng nhồi nhét nhiều nút chức năng rườm rà trên thanh công cụ hay giao diện chat. Trải nghiệm người dùng được xây dựng tối giản, tinh tế như Claude.ai và ChatGPT:
> - Mọi luồng nghiệp vụ (từ tiếp nhận brief, thẩm định chuyên sâu, chấm điểm định lượng, so sánh A/B đến xuất báo cáo) đều được diễn ra hoàn toàn tự nhiên qua hội thoại ngôn ngữ đa lượt (Multi-turn Natural Conversation).
> - Tuyệt đối không spam hàng loạt nút bấm cứng trên màn hình. Chỉ khi người dùng thực sự giao tiếp và yêu cầu (ví dụ: *"cho mình xin báo cáo thẩm định", "tổng hợp kết quả gửi sếp", "xuất file pdf"*), AI Agent mới tổng hợp toàn bộ tri thức và đính kèm thẻ báo cáo chuyên nghiệp cùng nút in/lưu PDF sạch đẹp.

---

## 2. HIỆN TRẠNG HỆ THỐNG ĐÃ HOÀN THÀNH (BASELINE)

| Phân hệ | Đã hoàn thành | Chi tiết kỹ thuật |
| :--- | :---: | :--- |
| **Kiến trúc SOA v2** | ✅ 100% | Tách biệt `client/` (Frontend SPA), `server/` (Gateway & Router), `data/` (Rules & Users). |
| **Giao diện Claude.ai** | ✅ 100% | Bảng màu ấm (#FAF9F5, #181816, #DA7756), Collapsible Sidebar, Nút con mắt cố định góc trái, Theme Switcher (Hệ thống/Sáng/Tối). |
| **Xác thực Google** | ✅ 100% | Google OAuth 2.0, chuyển hướng Desktop Account Chooser, Token Client Mobile, phân định Guest vs User. |
| **Cơ sở dữ liệu máy khách** | ✅ 100% | IndexedDB (`AdVision_ClientDB`), lưu tối đa 10 phiên chat và ảnh Base64, tự động dọn dẹp, bảo mật đa người dùng độc lập. |
| **Trải nghiệm Deep Linking** | ✅ 100% | URL định danh `?c=sess-xxxx`, nút Back/Forward trình duyệt, Smart Auto-Naming tự đặt tên phiên chat theo ảnh/câu hỏi. |
| **Kịch bản Art Director** | ✅ 100% | 6 vòng hội thoại (Onboarding -> Briefing -> First Impression -> Deep-dive -> Actionable -> Prompt Studio). |

---

## 3. LỘ TRÌNH CHI TIẾT 6 PHẦN NÂNG CẤP (AGENTIC & LOCAL TOOLS)

```mermaid
flowchart TD
    UserImg["Hình ảnh quảng cáo đầu vào"] --> LocalTools["Phần 3: Local Tools (Code cục bộ)
    - OCR đọc chữ
    - Độ tương phản WCAG
    - Tỷ lệ diện tích chữ (<20%)
    - Bảng màu chủ đạo"]
    
    LocalTools --> AgentPlanner["Phần 4: Agent Planner & RAG
    - Phân tích ngành hàng
    - Truy xuất 22 quy chuẩn thiết kế
    - Lập kế hoạch đánh giá"]
    
    AgentPlanner --> MultiStepPrompt["Phần 2: Multi-step Prompts & Rubric
    - Prompt phân tích thị giác
    - Prompt chấm điểm theo Rubric
    - Prompt đề xuất & Prompt Studio"]
    
    MultiStepPrompt --> APIWrapper["Phần 1: Universal API Layer
    - Lớp bọc đa nhà cung cấp (Gemini / OpenAI / Claude)
    - Ép JSON Schema & Retry
    - Cache Hash ảnh & Log Token/Chi phí"]
    
    APIWrapper --> FinalEval["Phần 5 & 6: Đánh giá & Xuất bản
    - Giao diện so sánh A/B
    - Xuất báo cáo PDF
    - Bảng thực nghiệm Ablation Study"]
```

### 📌 Phần 1: Lớp kết nối API đa nhà cung cấp & Giám sát (Đã hoàn thiện)
- [x] **Universal Engine Adapter:** Chuẩn hóa giao diện gọi phân tích hình ảnh và hội thoại đa lượt cho phép linh hoạt hoán đổi giữa Google Gemini và OpenAI GPT-4o.
- [x] **Cơ chế chịu lỗi (Fault Tolerance):** Retry với Exponential Backoff tự động khi gặp lỗi mạng/Rate limit (HTTP 429), tự động ưu tiên model phản hồi nhanh nhất.
- [x] **Tối ưu chi phí & Tốc độ:** Băm hash nhanh (Image Base64 + Prompt) theo cơ chế LRU Cache trong bộ nhớ, trả về kết quả ngay lập tức (0ms, 0 token) khi phân tích lại cùng ảnh.
- [x] **Giám sát & Quản lý Token (Profiler & Telemetry):** Tự động ghi nhận `latencyMs`, số lượng `promptTokens`, `candidatesTokenCount`, tổng token tiêu thụ và mô hình phục vụ trong từng phiên gọi API (`ApiService.getTelemetryLogs()`).

### 📌 Phần 2: Thiết kế Prompt đa bước & Bảng tiêu chí Rubric (Đã hoàn thiện cốt lõi)
- [x] **Grounding Dữ liệu Đo đạc thực tế:** Nhúng thông số Ground Truth từ tầng đo đạc cục bộ (WCAG 2.1, 60-30-10, diện tích chữ) vào `PersonaPrompt` để yêu cầu AI lập luận dựa trên bằng chứng khoa học cụ thể, triệt tiêu ảo giác.
- [x] **Xây dựng Rubric chấm điểm định lượng chuẩn hóa (`scoringService.js`):** Thiết lập thang điểm 1-10 kèm định nghĩa chi tiết cho 6 tiêu chí cốt lõi (Sức hút 2s đầu, Thông điệp, Phân cấp chữ, Bố cục & Khoảng trắng, Nhận diện thương hiệu, Điểm rơi CTA). Parser JSON schema bắt lỗi tự động, tính điểm trung bình có trọng số và gán kết luận Verdict (Xuất sắc / Tốt / Trung bình / Yếu).
- [x] **Tách nhỏ Prompt đa chặng (Multi-step Reasoning):** Tách biệt quy trình thành các bước độc lập: Tổng quan trực giác 2 giây đầu (`image_overview`) -> Chấm điểm Rubric 6 tiêu chí (`rubric_score`) -> Mổ xẻ điểm nghẽn chuyển đổi (`weaknesses`) -> Hướng dẫn kỹ thuật khắc phục (`actionable`) -> Tái thiết kế sinh Prompt Gen AI (`redesign_prompt`).
- [x] **Few-shot Learning (`FEW_SHOT_EXEMPLARS`):** Tích hợp 2 cặp ví dụ mẫu đối chứng thực chiến (Mẫu F&B đạt chuẩn 8.5/10 vs Mẫu vi phạm chìm nút CTA 5.0/10) trực tiếp vào System Prompt của Agent, giúp AI noi gương cách nhận xét thực chiến, triệt tiêu lý thuyết sách vở.

### 📌 Phần 3: Bộ công cụ đo lường thị giác chạy cục bộ (Local Computer Vision Tools - Đã hoàn thiện cốt lõi)
*(Trọng tâm tạo khối lượng tự xây dựng của sinh viên, chứng minh đề tài không phải API wrapper đơn thuần)*
- [x] **Trích xuất bảng màu chủ đạo (K-Means Color Quantization 60-30-10):** Thuật toán tự bóc tách mã màu HEX và tỷ lệ % của Màu nền chính (60%), Màu cấu trúc/nhận diện (30%), và Màu điểm nhấn/nút CTA (10%) trực tiếp trên ma trận điểm ảnh canvas.
- [x] **Công cụ kiểm tra độ tương phản màu chuẩn WCAG 2.1:** Tính độ chói tương đối (Relative Luminance $L = 0.2126R + 0.7152G + 0.0722B$) và tỷ lệ tương phản giữa màu nhấn/chữ với màu nền, xác thực đạt hay không đạt chuẩn WCAG AA ($4.5:1$).
- [x] **Thuật toán ước tính mật độ diện tích chữ (Edge-density & Sobel Gradient):** Chia lưới khối $10 \times 10$, tính toán tỷ lệ % diện tích chữ/đồ họa tần số cao để đối chiếu với Quy tắc vàng 20% Text của Meta Ads.
- [x] **Bản đồ thu hút ánh nhìn cục bộ (Local Saliency Map & Rule-of-Thirds Check — `_computeSaliencyFromRgba`):** Chia lưới $12 \times 12$, tính tổng hợp độ lệch màu nền, độ rực màu (Chroma) và năng lượng biên cạnh để xác định tâm thu hút `(focalX%, focalY%)` trong 2 giây đầu và kiểm tra độ khớp với 4 giao điểm Quy tắc 1/3.
- [x] **Thẻ đo đạc thị giác thời gian thực (Visual Telemetry Card):** Hiển thị trực quan 3 ô màu Hex, badge WCAG 2.1, thước đo mật độ chữ và vùng Tâm nhìn ngay trong hộp thoại chat trước khi AI nhận xét.
- [ ] **OCR Engine cục bộ:** Mở rộng tích hợp thư viện OCR đọc văn bản trực tiếp trong trình duyệt để đếm chính xác số từ tiếng Việt.

### 📌 Phần 4: Kiến trúc Agent điều phối & RAG (Đã hoàn thiện toàn diện)
- [x] **Bộ lập kế hoạch (Agent Planner — `RulesService.planAnalysis`):** Tự động đọc chỉ số đo đạc thị giác (`wcag.passed`, `textDensity.passed`, `ratioKey`) + mục tiêu chiến dịch để tự quyết định danh sách tác vụ cần kiểm tra (`WCAG_Contrast_Repair_Audit`, `Text_Density_Declutter_Audit`, `Vertical_SafeZone_9_16_Check`...).
- [x] **Cơ chế RAG (Retrieval-Augmented Generation — `RulesService.retrieveRelevantRules`):** Chấm điểm độ liên quan và truy xuất động Top-K quy chuẩn phù hợp nhất trong kho 22 quy chuẩn thiết kế (thay vì nhồi nhét toàn bộ), nhúng vào Vision System Prompt theo ngữ cảnh thực tế của bức ảnh.
- [x] **Vòng lặp tối ưu hóa (Optimization Loop — `ImageFeatureExtractor.simulateOptimization` + `AppController.handleOptimizationLoop`):** Tự động xử lý ảnh bằng Canvas cục bộ (tăng tương phản, nâng sáng, cắt vuông 1:1), đo lại chỉ số WCAG/độ sáng Trước → Sau, hiển thị thẻ so sánh kèm link tải và gọi VLM đánh giá lại vòng 2.

### 📌 Phần 5: Sản phẩm hoàn chỉnh & Công cụ hỗ trợ (Đã tích hợp chuẩn Conversational)
- [x] **Chế độ so sánh đối đầu A/B đa ảnh thực sự (`compare_ab` + `ApiService.analyzeMultipleImages`):** Khi người dùng nạp 2 hoặc nhiều ảnh cùng lúc, hệ thống gửi đồng thời toàn bộ ảnh kèm số liệu Telemetry cục bộ vào cùng một lượt gọi Multimodal để VLM đối chiếu song song, tìm ra Winner và chỉ dẫn tối ưu CTR.
- [x] **Xuất báo cáo thẩm định qua hội thoại (Conversational PDF Export):** Người dùng chỉ cần trao đổi tự nhiên ("cho mình xin báo cáo", "xuất file pdf để gửi sếp"), Agent sẽ lập tức tổng hợp một bản Báo cáo Thẩm định Thị giác Chuyên sâu và gửi kèm thẻ in/lưu PDF chuẩn `@media print` ngay trong luồng chat. Không còn nút bấm thừa thãi trên UI.

### 📌 Phần 6: Khối thực nghiệm và Đánh giá (Evaluation & Ablation Study)
- [ ] **Thực nghiệm Ablation Study:**
  - Chế độ 1: Chỉ dùng VLM API thuần túy.
  - Chế độ 2: VLM API + Bộ công cụ cục bộ (OCR + WCAG + Color).
  - Chế độ 3: VLM API + Bộ công cụ cục bộ + RAG tri thức.
  - *Đo lường:* Độ chính xác phát hiện lỗi, độ dao động điểm số giữa các lần chạy, tỷ lệ ảo giác.
- [ ] **Benchmark hiệu năng:** Tỷ lệ JSON hợp lệ, độ trễ trung bình, chi phí token trên tập dữ liệu thử nghiệm 30-40 mẫu quảng cáo.

---

## 4. KẾ HOẠCH LÀM VIỆC TỪNG TUẦN

| Tuần | Hạng mục công việc trọng tâm | Sản phẩm đầu ra |
| :---: | :--- | :--- |
| **Tuần 1** | **Xây dựng Lớp bọc Universal API & JSON Schema** | Mô-đun adapter đa nhà cung cấp, ép JSON schema, retry, cache hash ảnh, log token |
| **Tuần 2** | **Thiết kế Rubric chấm điểm & Bộ Prompt đa bước** | Bộ Rubric 6 tiêu chí, chia chặng Prompt phân tích - đánh giá - đề xuất, few-shot samples |
| **Tuần 3** | **Xây dựng Bộ công cụ đo lường thị giác cục bộ** | Module đo WCAG Contrast, tính % diện tích chữ, bóc tách bảng màu chủ đạo |
| **Tuần 4** | **Tích hợp Agent Planner & Kết nối Local Tools vào Prompt** | Planner tự động chạy công cụ cục bộ và nhúng thông số thực tế vào VLM Prompt |
| **Tuần 5** | **Xây dựng cơ chế RAG 22 quy chuẩn thiết kế** | Module RAG truy xuất chính sách và quy tắc thiết kế theo ngành hàng |
| **Tuần 6** | **Chế độ so sánh A/B & Xuất báo cáo PDF** | Giao diện so sánh 2 ảnh song song, tính năng export PDF báo cáo |
| **Tuần 7** | **Thực hiện thực nghiệm, Ablation Study & Đo lường** | Bảng số liệu so sánh có tool vs không tool, đo độ ổn định điểm số |
| **Tuần 8** | **Đồng bộ toàn diện Báo cáo Đồ án tốt nghiệp & Slide** | Cập nhật Chương 2, Chương 3, Chương 4; hoàn thiện slide bảo vệ |

---

## 5. BÁO CÁO KIỂM TRA CHẤT LƯỢNG MODULE CHUYÊN SÂU (STRICT TECHNICAL AUDIT)

*(Rà soát ngày 02/12/2026 — Đã xử lý triệt để các lỗi Nghiêm trọng, Bảo mật XSS & Mức độ Cao vào ngày **04/12/2026**.)*

### ⛔ Mức độ Nghiêm trọng / Runtime Crash & Mất dữ liệu
1. ✅ **ĐÃ SỬA** — **`client/js/apiService.js` — Crash Runtime tại `runAblationBenchmark()`:** Thay `BUILD_CORE_PERSONA()` bằng `getVisionSystemPrompt(...)`.
2. ✅ **ĐÃ SỬA** — **`client/js/app.js` + `sidebar.js` — Mất điểm Rubric khi lưu:** Đã triển khai và export `SidebarController.updateSessionData()` để lưu `scoreData` vào IndexedDB.
3. ✅ **ĐÃ SỬA (phần lịch sử)** — **`client/js/app.js` — Lộ Prompt hệ thống khi khôi phục:** Đã lưu câu nhắn sạch của người dùng vào `conversationHistory` thay vì khối telemetry nội bộ. *(Còn lại: nâng cấp `handleCompareAB` truyền đồng thời nhiều ảnh khi người dùng gửi 2+ ảnh).*
4. ✅ **ĐÃ SỬA** — **`client/js/app.js` — Các luồng nút bấm nhanh không lưu phiên:** Đã tạo helper `_persistCurrentSession()` và gọi ở `handleFollowUpTopic`, `handleActionableFix`, `handleCompareAB`, `handleOptimizationLoop`.
5. ✅ **ĐÃ SỬA** — **`client/js/storageService.js` — Transaction bất đồng bộ & Lãng phí Index:** Dùng `store.index('userId').getAll(userId)` và `await tx.oncomplete` trong `cleanupOldSessions()`.

### 🔒 Mức độ Bảo mật & An toàn DOM (XSS / State Race)
6. ✅ **ĐÃ SỬA** — **`client/js/uiController.js` & `client/js/sidebar.js` — Nguy cơ XSS:** Bổ sung `UIController.escapeHtml()` cho tin nhắn người dùng, tên file ảnh và tiêu đề phiên trong sidebar.
7. ✅ **ĐÃ SỬA** — **`client/js/sidebar.js` + `uiController.js` — Xung đột Route API Key:** Đổi listener sang `hideUserPopover()` để không navigate đè lên `/settings/api`.

### 🔴 Mức độ Cao (Logic & Trải nghiệm Chat)
8. ✅ **ĐÃ SỬA** — **`client/js/uiController.js` — Mất chữ in đậm & biến đổi sai từ tiếng Việt:** Giữ lại `**in đậm**` trong `sanitizeStrictRules()`, sửa regex `\bem\b`, thêm hậu tố ngẫu nhiên cho `messageWrapperId`.
9. ✅ **ĐÃ SỬA** — **`client/js/app.js` — Thông báo API Key cũ & Nén ảnh lớn:** Cập nhật thông báo vị trí mới, validate định dạng key, thêm `_compressImageIfNeeded()` nén ảnh > 1.2MB / > 1440px trước khi lưu Base64.
10. ✅ **ĐÃ SỬA** — **`client/js/apiService.js` — Cache Key, OpenAI Cache & Timeout:** Đưa `systemPrompt` + `provider` vào `generateCacheKey()`, đồng bộ `CACHE_HIT` + LRU cho OpenAI, thêm `fetchWithTimeout()` (`AbortController` 30s).

### 🟡 Mức độ Trung bình & 🟢 Thấp (Còn lại — Nâng cấp tiếp theo)
11. ✅ **ĐÃ SỬA (từ khóa)** — **`client/js/redesignGenerator.js`:** Đã loại bỏ `"Schopenhauer"` và `"banner"`. *(Còn lại: nối trực tiếp vào luồng `redesign_prompt`).*
12. **`client/js/rulesService.js`:** Đồng bộ Single Source of Truth giữa `data/design_rules.json` và mảng `rules` trong `rulesService.js`; hỗ trợ cụm từ ghép tiếng Việt trong RAG.
13. **`client/js/imageFeatureExtractor.js`:** Tinh chỉnh ngưỡng Sobel tránh đếm nhầm chi tiết món ăn; định vị vùng chữ/CTA chính xác hơn khi tích hợp OCR.
14. **`client/js/storageService.js`:** Cân nhắc tóm tắt lượt đầu (brief) thay vì cắt cứng 12 lượt cuối.
15. **`client/js/uiController.js` & `router.js`:** Dọn tham chiếu DOM modal quy chuẩn cũ; đồng bộ `server/routes/analyze.js` với Retry/Cache/Fallback của client.

---

## 6. NỘI DUNG HOÀN THIỆN ĐỒ ÁN TỐT NGHIỆP (PHẦN NGHIÊN CỨU, BÁO CÁO & BẢO VỆ)

Để đồ án đạt điểm tối đa cả về **chiều sâu kỹ thuật (Xây dựng AI Agent)** lẫn **tính học thuật (Nghiên cứu & Thực nghiệm)**, cần hoàn thiện 4 khối nội dung sau:

### 1. Thực nghiệm Đánh giá Định lượng (Phần 6 — Tạo bảng số liệu cho Chương 4)
* **Ablation Study (So sánh 3 cấu hình trên tập 20–30 ảnh quảng cáo Việt Nam):**
  1. *Baseline (VLM API thuần):* Chỉ gửi ảnh + prompt cơ bản.
  2. *VLM + Local CV Tools:* Có đo WCAG 2.1, K-Means 60-30-10, mật độ chữ.
  3. *Full AdVision Agent (Local CV + Agent Planner + Dynamic RAG + Optimization Loop):* Đo tỷ lệ phát hiện đúng lỗi tương phản/chữ, độ ổn định điểm giữa 3 lần chạy (`variance`), và tỷ lệ ảo giác.
* **Thử nghiệm A/B có kiểm soát (30–40 cặp tự tạo):** Lấy ảnh gốc làm bản thắng, tạo bản lỗi (làm mờ/giảm tương phản CTA, nhồi chữ) → đo độ chính xác chọn bản thắng của Agent (Target ≥ 85%).
* **Thống kê hiệu năng hệ thống:** Lấy log từ `ApiService.getTelemetryLogs()` để báo cáo độ trễ trung bình, tỷ lệ Cache HIT (0ms, 0 token), và tỷ lệ JSON hợp lệ từ `ScoringService` (100% nhờ schema validation + fallback).

### 2. Đồng bộ Báo cáo Đồ án Word (Chương 2, Chương 3, Chương 4)
* **Chương 2 (Cơ sở lý thuyết & Kiến trúc):** Bổ sung sơ đồ **Compound AI System 5 tầng** (Perception Layer → Agent Planner & Dynamic RAG → Multi-step Prompt & Rubric → Universal API Adapter → Optimization Loop & Evaluation).
* **Chương 3 (Phân tích & Thiết kế hệ thống):** Mô tả chi tiết các thuật toán tự code (công thức Luminance WCAG 2.1, K-Means 60-30-10, lưới 10×10 Sobel, thuật toán chấm điểm RAG Top-K, nén ảnh & IndexedDB).
* **Chương 4 (Thực nghiệm & Kiểm thử):** Đưa vào báo cáo 2 bộ kiểm thử tự động đã xây dựng (`dialogue_stress_test.js` + `system_unit_tests.js` — tổng **60+ test cases đạt 100% PASS**), bảng số liệu Ablation Study, và ảnh minh họa Before → After từ Optimization Loop.

### 3. Kịch bản Demo Live & Slide Bảo vệ (10–12 Slide)
* **Slide 1–3:** Đặt vấn đề (quảng cáo SME Việt Nam lỗi bố cục/CTA) & Mục tiêu đề tài (AI Agent chứ không phải chatbot wrapper).
* **Slide 4–6:** Kiến trúc Compound AI System & Phần tự xây dựng (Local CV + Planner + RAG 22 quy chuẩn + Optimization Loop).
* **Slide 7–8:** Thiết kế hội thoại tự nhiên (Conversational UI chuẩn Claude/ChatGPT, Rubric 6 tiêu chí, Báo cáo PDF qua hội thoại).
* **Slide 9–10:** Kết quả Kiểm thử tự động (60/60 PASS) & Bảng số liệu Ablation Study.
* **Demo Live 3 phút:** Tải 1 ảnh quảng cáo thật → hiện Telemetry Card → hỏi *"hạt sạn cần sửa"* → gõ *"tối ưu thử ảnh này"* (hiện Before/After + WCAG tăng) → gõ *"cho mình xin báo cáo"* (xuất PDF) → mở Console chạy `runDialogueStressTest()`.
