# AGENTS.md — Project Notes

## Deploy

- Git repo: `origin` → https://github.com/ieroxkuon/AdVision.git (branch `main`)
- Vercel project is **linked to this GitHub repo**. Every push to `main` triggers an automatic Vercel production deployment.
- **Khi user nói "deploy" hoặc "deploy lên vercel" → nghĩa là `git push`** (sau khi đã commit các thay đổi cần thiết). Không cần chạy lệnh Vercel CLI.
- Production URL: https://ai-ad-image-analyzer-web.vercel.app
- Serverless entry: `api/[...path].js` → forwards `/api/*` to `server/gateway.js` (Express).

## Verify before pushing

- `npm test` — runs dialogue stress, system unit tests, and comparison tests.
- `.env*` files and `credentials/` are gitignored — never commit secrets.
- `uploads/` is gitignored (runtime user uploads, not source).
