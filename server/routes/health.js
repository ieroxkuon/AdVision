/**
 * =============================================================================
 * HEALTH SERVICE — /api/health
 * =============================================================================
 * Kiểm tra trạng thái hoạt động của server.
 * Đây là service nhỏ nhất trong kiến trúc SOA — minh họa nguyên lý
 * "Single Responsibility": mỗi route chỉ làm đúng một việc.
 */

const express = require('express');
const router = express.Router();

// GET /api/health — Ping để kiểm tra server còn sống không
router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'AdVision API',
    version: '2.0.0-soa',
    // Client dùng cờ này để biết server đã cấu hình sẵn AI key (env) hay chưa —
    // không trả về giá trị key, chỉ boolean.
    aiConfigured: !!(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
    // Public browser-accessible URL only. Never put credentials in this value.
    localModelUrl: (process.env.LOCAL_MODEL_PUBLIC_URL || '').trim().replace(/\/+$/, ''),
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;

