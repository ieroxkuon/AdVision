/**
 * =============================================================================
 * ANALYZE SERVICE — /api/analyze
 * =============================================================================
 * Chịu trách nhiệm DUY NHẤT: nhận ảnh + prompt từ client, gọi AI API
 * (Gemini hoặc GPT), và trả về kết quả phân tích.
 *
 * Nguyên lý SOA áp dụng:
 * - Abstraction: Client không cần biết AI nào đang chạy ở backend.
 * - Interoperability: Dễ dàng thêm model mới (Claude, Llama...) mà
 *   không ảnh hưởng tới frontend.
 * - Statelessness: Mỗi request mang đủ dữ liệu (ảnh + key + prompt),
 *   server không giữ state giữa các lần gọi.
 */

const express = require('express');
const router  = express.Router();

// Thứ tự ưu tiên: nhánh gemini-3.x (key mới); 2.x chỉ còn cho key thế hệ cũ.
const GEMINI_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
  'gemini-2.0-flash'
];

async function fetchWithTimeout(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error(`Hết thời gian chờ kết nối (${Math.round(timeoutMs / 1000)}s)`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function executeWithRetry(fn, maxRetries = 2, baseDelayMs = 600) {
  let attempt = 0;
  while (attempt <= maxRetries) {
    try {
      return await fn();
    } catch (err) {
      attempt++;
      const isNonRetryable = /high demand|503|overloaded|Hết thời gian chờ|no longer available|not found|not supported|API key not valid|404|401|403/i.test(err.message || '');
      if (isNonRetryable || attempt > maxRetries) throw err;
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

// ===========================================================================
// POST /api/analyze — Phân tích ảnh với Gemini hoặc OpenAI
// Body: { image: "base64...", mimeType, systemPrompt, model, apiKey }
// ===========================================================================
router.post('/', async (req, res) => {
  const { image, images, mimeType, systemPrompt, userText, model, apiKey } = req.body;
  const effectiveKey = (apiKey && String(apiKey).trim()) || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '';

  if ((!image && (!Array.isArray(images) || images.length === 0)) || !effectiveKey) {
    return res.status(400).json({ error: 'Thiếu dữ liệu ảnh hoặc chưa cấu hình API Key' });
  }

  try {
    let result = '';

    if (effectiveKey.startsWith('sk-')) {
      // --- OpenAI GPT-4o-mini ---
      const firstImg = Array.isArray(images) && images.length > 0 ? images[0] : { base64: image, mimeType };
      result = await callOpenAI({
        image: firstImg.base64 || image,
        images,
        mimeType: firstImg.mimeType || mimeType,
        systemPrompt, userText, model: model || 'gpt-4o-mini', apiKey: effectiveKey
      });
    } else {
      // --- Google Gemini (mặc định, hỗ trợ cả 1 ảnh và nhiều ảnh A/B) ---
      result = await callGemini({
        image, images, mimeType, systemPrompt, userText, model: model || 'gemini-3.5-flash-lite', apiKey: effectiveKey
      });
    }

    res.json({ success: true, result });
  } catch (err) {
    console.error('[Analyze Service Error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ===========================================================================
// POST /api/analyze/chat — Hội thoại tiếp nối (không gửi lại ảnh)
// Body: { newText, systemPrompt, conversationHistory, activeImageData, apiKey }
// ===========================================================================
router.post('/chat', async (req, res) => {
  const { newText, systemPrompt, conversationHistory, activeImageData, apiKey } = req.body;
  const safeHistory = Array.isArray(conversationHistory) ? conversationHistory : [];
  const effectiveKey = (apiKey && String(apiKey).trim()) || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '';

  if (!newText || !effectiveKey) {
    return res.status(400).json({ error: 'Thiếu dữ liệu tin nhắn hoặc chưa cấu hình API Key' });
  }

  try {
    let result = '';

    if (effectiveKey.startsWith('sk-')) {
      result = await callOpenAIChat({ newText, systemPrompt, conversationHistory: safeHistory, activeImageData, apiKey: effectiveKey });
    } else {
      result = await callGeminiChat({ newText, systemPrompt, conversationHistory: safeHistory, activeImageData, apiKey: effectiveKey });
    }

    res.json({ success: true, result });
  } catch (err) {
    console.error('[Analyze/Chat Service Error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ===========================================================================
// HELPERS — Gọi Gemini Vision API
// ===========================================================================
async function callGemini({ image, images, mimeType, systemPrompt, userText, model, apiKey }) {
  const models = model
    ? [model, ...GEMINI_FALLBACK_MODELS.filter(m => m !== model)]
    : GEMINI_FALLBACK_MODELS;

  const parts = [{ text: `${systemPrompt || ''}\n\n${userText || ''}`.trim() }];
  if (Array.isArray(images) && images.length > 0) {
    for (const img of images) {
      if (img && img.base64) {
        parts.push({ inline_data: { mime_type: img.mimeType || 'image/jpeg', data: img.base64 } });
      }
    }
  } else if (image) {
    parts.push({ inline_data: { mime_type: mimeType || 'image/jpeg', data: image } });
  }

  let lastErr = null;
  let firstErr = null;
  for (const m of models) {
    try {
      return await executeWithRetry(async () => {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`;
        const resp = await fetchWithTimeout(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
          }),
        });

        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          throw new Error(err.error?.message || `Gemini HTTP ${resp.status}`);
        }

        const json = await resp.json();
        const respParts = json.candidates?.[0]?.content?.parts || [];
        const text = respParts.map(p => p.text || '').join('').trim();
        // Guard chống output suy giảm -> fallback model kế tiếp
        if (text.length < 30) throw new Error(`Mô hình trả về nội dung suy giảm (${text.length} ký tự)`);
        return text;
      });
    } catch (err) {
      if (!firstErr) firstErr = err;
      lastErr = err;
    }
  }
  throw firstErr || lastErr || new Error('Tất cả model Gemini đều không phản hồi.');
}

// ===========================================================================
// HELPERS — Gọi Gemini Chat (multi-turn)
// ===========================================================================
async function callGeminiChat({ newText, systemPrompt, conversationHistory, activeImageData, apiKey }) {
  const contents = [];

  // Turn đầu: system prompt + ảnh (nếu có)
  if (Array.isArray(activeImageData)) {
    const parts = [{ text: systemPrompt || '' }];
    activeImageData.forEach((img, i) => {
      parts.push({ text: 'Ảnh ' + String.fromCharCode(65 + i) });
      parts.push({ inline_data: { mime_type: img.mimeType || 'image/jpeg', data: img.base64 } });
    });
    contents.push({ role: 'user', parts });
  } else if (activeImageData) {
    contents.push({
      role: 'user',
      parts: [
        { text: `${systemPrompt}\n\nHình ảnh quảng cáo:` },
        { inline_data: { mime_type: activeImageData.mimeType, data: activeImageData.base64 } },
      ],
    });
  } else {
    contents.push({ role: 'user', parts: [{ text: systemPrompt }] });
  }

  // Lịch sử hội thoại
  for (const item of conversationHistory) {
    contents.push({
      role: item.role === 'model' ? 'model' : 'user',
      parts: [{ text: item.text }],
    });
  }

  // Tin nhắn mới
  contents.push({ role: 'user', parts: [{ text: newText }] });

  let lastErr = null;
  let firstErr = null;
  for (const m of GEMINI_FALLBACK_MODELS) {
    try {
      return await executeWithRetry(async () => {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`;
        const resp = await fetchWithTimeout(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents }),
        });

        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          throw new Error(err.error?.message || `Gemini Chat HTTP ${resp.status}`);
        }

        const json = await resp.json();
        const chatParts = json.candidates?.[0]?.content?.parts || [];
        return chatParts.map(p => p.text || '').join('').trim();
      });
    } catch (err) {
      if (!firstErr) firstErr = err;
      lastErr = err;
    }
  }
  throw firstErr || lastErr || new Error('Tất cả model Gemini Chat đều không phản hồi.');
}

// ===========================================================================
// HELPERS — Gọi OpenAI Vision
// ===========================================================================
async function callOpenAI({ image, images, mimeType, systemPrompt, userText, model, apiKey }) {
  const imageParts = (Array.isArray(images) && images.length ? images : [{ base64: image, mimeType }])
    .flatMap((img, i) => [
      { type: 'text', text: 'Ảnh ' + String.fromCharCode(65 + i) },
      { type: 'image_url', image_url: { url: `data:${img.mimeType || 'image/jpeg'};base64,${img.base64}` } }
    ]);
  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: userText || 'Hãy phân tích hình ảnh quảng cáo này.' },
            ...imageParts,
          ],
        },
      ],
      max_tokens: 4096,
    }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error?.message || `OpenAI HTTP ${resp.status}`);
  }

  const json = await resp.json();
  return json.choices?.[0]?.message?.content || '';
}

// ===========================================================================
// HELPERS — Gọi OpenAI Chat (multi-turn)
// ===========================================================================
async function callOpenAIChat({ newText, systemPrompt, conversationHistory, activeImageData, apiKey }) {
  const messages = [{ role: 'system', content: systemPrompt }];

  if (Array.isArray(activeImageData)) {
    const content = [{ type: 'text', text: 'Các ảnh theo thứ tự so sánh.' }];
    activeImageData.forEach((img, i) => {
      content.push({ type: 'text', text: 'Ảnh ' + String.fromCharCode(65 + i) });
      content.push({ type: 'image_url', image_url: { url: `data:${img.mimeType || 'image/jpeg'};base64,${img.base64}` } });
    });
    messages.push({ role: 'user', content });
  } else if (activeImageData) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: 'Hình ảnh quảng cáo đang trao đổi:' },
        { type: 'image_url', image_url: { url: `data:${activeImageData.mimeType};base64,${activeImageData.base64}` } },
      ],
    });
  }

  for (const item of conversationHistory) {
    messages.push({ role: item.role === 'model' ? 'assistant' : 'user', content: item.text });
  }

  messages.push({ role: 'user', content: newText });

  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: 'gpt-4o-mini', messages, max_tokens: 4096 }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error?.message || `OpenAI Chat HTTP ${resp.status}`);
  }

  const json = await resp.json();
  return json.choices?.[0]?.message?.content || '';
}

module.exports = router;

