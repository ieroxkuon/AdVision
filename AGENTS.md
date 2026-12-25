# AGENTS.md — Project Notes

## Deploy

- Git repo: `origin` → https://github.com/ieroxkuon/AdVision.git (branch `main`)
- Vercel project is **linked to this GitHub repo**. Every push to `main` triggers an automatic Vercel production deployment.
- **Khi user nói "deploy" hoặc "deploy lên vercel" → nghĩa là `git push`** (sau khi đã commit các thay đổi cần thiết). Không cần chạy lệnh Vercel CLI.
- Production URL: https://ad-vision-pi.vercel.app
- Serverless entry: `api/[...path].js` → forwards `/api/*` to `server/gateway.js` (Express).

## Verify before pushing

- `npm test` — runs dialogue stress, system unit, comparison, local audit engine, and report exporter tests.
- `.env*` files and `credentials/` are gitignored — never commit secrets.
- `uploads/` is gitignored (runtime user uploads, not source).

## Environment variables

- `GEMINI_API_KEY` — bắt buộc cho `/api/analyze` (server-side fallback khi client không gửi key).
- `SMTP_HOST` + `SMTP_PORT` + `SMTP_USER` + `SMTP_PASS` (+ optional `SMTP_FROM`, `SMTP_SECURE`) — tùy chọn, cho tính năng đăng nhập email OTP (`/api/auth/send-otp`, `/api/auth/verify-otp`). SMTP tổng quát — dùng được với Gmail, Brevo, Resend... Biến cũ `GMAIL_USER`/`GMAIL_APP_PASSWORD` vẫn được fallback (map sang smtp.gmail.com:587). Không cấu hình → local chạy DEV MODE echo mã về client; trên Vercel bắt buộc cấu hình mới gửi được mail.
- OTP store là in-memory Map (đủ cho quy mô demo; serverless multi-instance không share state).

## Knowledge base pipeline (ngoài app code)

- Single source of truth: `data/design_rules.json` (schema `advision-rulebook/v2`, ~34 quy chuẩn nhiều tầng).
- Sau khi sửa `data/design_rules.json` phải chạy `python scripts/export_design_rules_js.py` để tái sinh `client/js/designRulesData.js`.
- Tài liệu nghiên cứu/artifact KHÔNG nằm trong repo: `../trainingdocs` (16 PDF nguồn), `../trainingdocs_txt` (text đã trích), `../docs` (output sổ tay MD/PDF). Các script `compile_master_knowledge.py`, `generate_notebooklm_master_pdf.py`, `google_drive_sync.py`, `merge_source_pdfs.py` đã trỏ ra ngoài repo tương ứng.

## Việc đang chờ (ml_pipeline v2 / YOLO26n)

- Session GitHub Copilot khác đã sửa pipeline sang **CGL-Dataset-v2 + YOLO26n** (step1 đọc `RADM_dataset.tar.gz`, dedup SHA-256, split giữ test gốc + 10% train làm val; step2: 150 epochs, imgsz 768, batch auto, mixed precision; output `runs/advision_yolo26n`). **12 file chưa commit/push** — user sẽ push sau từ session đó (branch hoặc PR vào `main`).
- Khi pull về: kiểm tra `git log`/`git diff` phần `ml_pipeline/`, chạy `npm test` + `python -m py_compile ml_pipeline/*.py`.
- `RADM_dataset.tar.gz` (archive dữ liệu gốc từ Google Drive, repo CGL-Dataset-v2 chỉ có loader): user CHƯA tải. Khi có → đặt vào `ml_pipeline/source/RADM_dataset.tar.gz`, KHÔNG tự giải nén (step1 đọc trực tiếp). License dataset chưa rõ — kiểm tra trước khi phân phối.
- Sau khi train v2 xong: cập nhật số metrics trong báo cáo docx (`../docs/2255010026-Trần Thái Cương-Báo cáo đồ án tốt nghiệp 24-12.docx`, mục 3.2.2–3.2.3, Bảng 3.3, Ch4.2) — hiện báo cáo đang ghi số liệu YOLOv8n cũ (mAP50=0,809).
- Demo-day ops (local model): `python ml_pipeline/step4_serve.py` → `cloudflared tunnel --url http://localhost:8000` → dán URL `https://*.trycloudflare.com` vào Cài đặt (admin) hoặc env `LOCAL_MODEL_PUBLIC_URL` trên Vercel.
