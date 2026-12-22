/**
 * =============================================================================
 * ADVISION SHARE SERVICE — server/routes/share.js
 * =============================================================================
 * Lưu tạm các đoạn chat được chia sẻ (title + lịch sử tin nhắn dạng text)
 * để tạo liên kết xem công khai kiểu ChatGPT (/share/:id).
 * Lưu ý: store in-memory — phù hợp demo/dev; trên serverless multi-instance
 * dữ liệu share không share giữa các instance và mất khi instance restart.
 * =============================================================================
 */

const express = require('express');
const crypto  = require('crypto');

const router = express.Router();
const SHARE_STORE = new Map();
const MAX_SHARES = 200;

function prune() {
  while (SHARE_STORE.size > MAX_SHARES) {
    SHARE_STORE.delete(SHARE_STORE.keys().next().value);
  }
}

// POST /api/share — tạo liên kết chia sẻ từ { title, messages }
router.post('/', (req, res) => {
  const { title, messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Thiếu danh sách tin nhắn' });
  }
  const clean = messages.slice(-60)
    .map(m => ({
      role: m && m.role === 'model' ? 'model' : 'user',
      text: String((m && m.text) || '').slice(0, 4000)
    }))
    .filter(m => m.text.trim().length > 0);
  if (clean.length === 0) {
    return res.status(400).json({ error: 'Nội dung chat rỗng' });
  }
  const id = 'shr-' + crypto.randomBytes(8).toString('hex');
  SHARE_STORE.set(id, {
    title: String(title || 'Đoạn chat').slice(0, 120),
    messages: clean,
    createdAt: Date.now()
  });
  prune();
  res.json({ id, url: `/share/${id}` });
});

// GET /api/share/:id — lấy nội dung đoạn chat đã share
router.get('/:id', (req, res) => {
  const data = SHARE_STORE.get(req.params.id);
  if (!data) return res.status(404).json({ error: 'Không tìm thấy đoạn chat' });
  res.json(data);
});

module.exports = router;
