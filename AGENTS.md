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
