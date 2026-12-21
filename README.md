# 🛡️ AdVision Enterprise AI Platform

> **Hệ Thống Cố Vấn Thẩm Định & Đánh Giá Tiêu Chuẩn Hình Ảnh Quảng Cáo Ứng Dụng AI Agent Multimodal**
> **Sinh viên thực hiện:** Trần Thái Cương — MSSV: 2255010026

---

### 📌 GIỚI THIỆU DỰ ÁN
**AdVision Enterprise AI Platform** là nền tảng Web-based cao cấp hỗ trợ doanh nghiệp và nhà thiết kế thẩm định tiêu chuẩn hình ảnh banner quảng cáo bằng Trí tuệ Nhân tạo Đa phương thức (Multimodal Vision AI). Hệ thống được thiết kế theo giao diện **AI Agent Cố vấn Tương tác (ChatGPT / Studio Style)** với Persona **Nguyễn Hoàng An**, có khả năng giao tiếp trang trọng, xưng hô tôn trọng theo tên riêng của người dùng và bóc tách bố cục thị giác chuyên sâu dựa trên 34 quy chuẩn thiết kế nhiều tầng chưng cất từ 16 tài liệu nghiên cứu chuyên ngành.

---

### 🌐 HẠ TẦNG & TÊN MIỀN (DEPLOYMENT & DOMAIN)
* **Domain Chính thức (HTTPS Free Tier):** [https://ad-vision-pi.vercel.app](https://ad-vision-pi.vercel.app)
* **Mã nguồn GitHub:** [github.com/ieroxkuon/AdVision](https://github.com/ieroxkuon/AdVision)
* **Công nghệ:** HTML5, Tailwind CSS, Vanilla JavaScript Modular Architecture, Express Node.js Serverless.

---

### 🏛️ MÔ HÌNH QUẢN TRỊ AI AGENT (ADVISION MASTER)
1. **Vai trò:** Cố vấn Thẩm định Thị giác & Giám đốc Nghệ thuật Thiết kế Quảng cáo — persona "Hoàng An".
2. **Quy tắc kỷ luật bắt buộc:** 
   - 🚫 Tuyệt đối **KHÔNG dùng ký tự mũi tên (`->`)** trong bài đánh giá.
   - 🔍 **Evidence-grounded:** phân biệt thông tin người dùng cung cấp / chi tiết nhìn thấy trên ảnh / giả định — không bịa số liệu.
   - 💬 Trả lời hội thoại tự nhiên theo độ sâu câu hỏi; khi cần phân tích sâu có thẻ audit cục bộ, Rubric 6 tiêu chí và báo cáo xuất PDF.

---

### 📁 KIẾN TRÚC MÃ NGUỒN & CẤU TRÚC THƯ MỤC CHUẨN (MODULAR ARCHITECTURE)
Hệ thống được tổ chức theo kiến trúc phân tách trách nhiệm (Separation of Concerns), dễ nghiên cứu và mở rộng theo từng tuần:

```text
ai_ad_image_analyzer/
│
├── client/                        # [TẦNG PRESENTATION - Web App SPA]
│   ├── index.html                 # Giao diện Web App SPA (HTML5 Semantic)
│   ├── images/advisor_hoang_an.jpg# Avatar cố vấn Hoàng An
│   └── js/                        # [TẦNG LOGIC FRONTEND - Mô-đun hóa độc lập]
│       ├── config.js              # Hằng số, API Key, cấu hình mô hình AI
│       ├── comparisonContext.js   # Ngữ cảnh so sánh A/B, tham chiếu ảnh, REGION parser
│       ├── storageService.js      # IndexedDB sessions/users (quota-safe)
│       ├── designRulesData.js     # [GENERATED] window.DESIGN_RULES_DATA từ data/design_rules.json
│       ├── rulesService.js        # Agent Planner + Dynamic RAG trên bộ quy chuẩn KB v2
│       ├── imageFeatureExtractor.js # [ĐÓNG GÓP] Local CV: palette, WCAG, text density, saliency
│       ├── localAuditEngine.js    # [ĐÓNG GÓP] Deterministic audit -> rule map + local score
│       ├── personaPrompt.js       # Persona Hoàng An, System Prompts, detect context
│       ├── scoringService.js      # Rubric 6 tiêu chí, parse JSON/fallback, score card
│       ├── redesignGenerator.js   # Sinh prompt tái thiết kế / editing brief
│       ├── reportExporter.js      # [ĐÓNG GÓP] Báo cáo kiểm định HTML độc lập
│       ├── apiService.js          # Universal VLM adapter (Gemini/OpenAI), cache, telemetry
│       ├── router.js              # Client-side routing SPA
│       ├── uiController.js        # DOM, modal, streaming text, avatar, sanitize rules
│       ├── sidebar.js             # Sidebar sessions & auth UI
│       └── app.js                 # [BỘ ĐIỀU PHỐI CHÍNH - Controller]
│
├── server/                        # [TẦNG API GATEWAY - SOA]
│   ├── gateway.js                 # Express gateway, static client, mount routes
│   └── routes/                    # health.js, upload.js, analyze.js
│
├── api/[...path].js               # Vercel serverless entry -> server/gateway.js
├── data/design_rules.json         # [TẦNG DỮ LIỆU CỐT LÕI] KB v2: 34 quy chuẩn nhiều tầng
├── data/master_design_knowledge.json # [GENERATED] Master KB JSON do compile script xuất
├── tests/                         # dialogue stress, system unit, comparison, audit, report
├── scripts/                       # Python research tooling (knowledge compile, PDF, Drive sync)
├── vercel.json                    # Cấu hình deploy Vercel (outputDirectory=client)
├── package.json                   # Scripts test/build/start
└── AGENTS.md                      # Ghi chú vận hành & quy ước deploy
```

---

### ✨ TÍNH NĂNG NỔI BẬT: HYBRID LOCAL-CV + VLM + DETERMINISTIC AUDIT
* **Perception Layer cục bộ:** Trích xuất palette 60-30-10, tương phản WCAG 2.1, mật độ chữ ~Meta 20% rule, saliency/quy tắc 1/3, tỷ lệ khung hình và chất lượng ảnh ngay trên Canvas — không cần gọi API.
* **Deterministic Audit Engine:** Map các chỉ số đo được về rule_id trong kho quy chuẩn, tính **Local Readiness Score** độc lập và inject làm ground-truth cho VLM (giảm hallucination, chứng minh đóng góp ngoài "chỉ gọi API").
* **Agent Planner + Dynamic RAG:** Tự kích hoạt tác vụ thẩm định theo telemetry/lỗi đo được và truy xuất Top-K quy chuẩn thay vì nhồi toàn bộ prompt.
* **Knowledge Base v2 nhiều tầng:** `data/design_rules.json` (schema `advision-rulebook/v2`) — mỗi quy chuẩn gồm principle → metric → checklist → anti-pattern → ví dụ → audit hint → remediation → nguồn trích dẫn (sách/chương/trang). Sinh `client/js/designRulesData.js` bằng `python scripts/export_design_rules_js.py`; biên dịch PDF/Markdown sổ tay ra `../docs` bằng `compile_master_knowledge.py` + `generate_notebooklm_master_pdf.py`. Tài liệu nguồn 16 PDF nằm ngoài repo tại `../trainingdocs` (+ text đã trích `../trainingdocs_txt`).
* **Rubric 6 tiêu chí:** Chấm điểm định lượng có trọng số, parse JSON/fallback, hiển thị Score Card trong chat.
* **So sánh A/B & Vùng vi phạm:** Đối chiếu đa ảnh, giữ định danh Ảnh A/B, parse `REGION` để khoanh vùng lỗi trên ảnh.
* **Vòng lặp tối ưu cục bộ:** Mô phỏng chỉnh Canvas (contrast/brightness/crop 1:1), đo lại telemetry Before → After.
* **Báo cáo kiểm định độc lập:** `ReportExporter` tổng hợp telemetry + audit + rubric + nhận xét thành file HTML có thể in/lưu PDF.
* **Tự sinh Prompt tái thiết kế:** Tạo editing brief / prompt tiếng Anh cho ChatGPT, Canva, Midjourney, DALL-E 3.

---

### 🚀 TRẠNG THÁI TRIỂN KHAI & HƯỚNG MỞ RỘNG
Đã có: local CV telemetry, deterministic audit, RAG planner, rubric scoring, A/B compare, region boxes, optimization loop, report exporter, session storage IndexedDB, knowledge base v2 nhiều tầng (34 quy chuẩn / 6 danh mục, single source `data/design_rules.json`).
Hướng mở rộng tiếp theo:
1. **Vision Inspector nâng cao:** bounding-box detection thật (OCR/edge/ saliency overlay) thay vì chỉ REGION do VLM ước lượng.
2. **Evaluation harness:** bộ ảnh mẫu + rubric chấm tay để đo độ khớp giữa Local Audit Score và VLM Score.
3. **History/Export nâng cao:** đồng bộ phiên + báo cáo ra file có versioning.
