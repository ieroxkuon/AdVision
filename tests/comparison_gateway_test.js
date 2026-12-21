const test = require('node:test');
const assert = require('node:assert/strict');
const router = require('../server/routes/analyze');

test('gateway gửi đủ hai ảnh khi so sánh và hỏi tiếp với cả hai nhà cung cấp', async () => {
  const originalFetch = global.fetch;
  let outgoing;
  global.fetch = async (url, options) => {
    outgoing = JSON.parse(options.body);
    return { ok: true, json: async () => String(url).includes('openai')
      ? { choices: [{ message: { content: 'Kết quả thử nghiệm đủ dài để vượt ngưỡng suy giảm' } }] }
      : { candidates: [{ content: { parts: [{ text: 'Kết quả thử nghiệm đủ dài để vượt ngưỡng suy giảm' }] } }] } };
  };
  const images = [{ base64: 'YQ==', mimeType: 'image/png' }, { base64: 'Yg==', mimeType: 'image/png' }];
  async function invoke(path, body) {
    const route = router.stack.find(layer => layer.route?.path === path).route;
    let result, status = 200;
    const res = { status(code) { status = code; return this; }, json(value) { result = value; return this; } };
    await route.stack[0].handle({ body }, res);
    return { status, result };
  }
  try {
    for (const apiKey of ['test-google-key', 'sk-test-key']) {
      const result = await invoke('/', { images, apiKey, systemPrompt: 'So sánh', userText: 'Hai ảnh' });
      assert.equal(result.status, 200);
      assert.equal(result.result.result, 'Kết quả thử nghiệm đủ dài để vượt ngưỡng suy giảm');
      const serialized = JSON.stringify(outgoing);
      assert.ok(serialized.includes('YQ==') && serialized.includes('Yg=='));
      const follow = await invoke('/chat', { activeImageData: images, apiKey,
        systemPrompt: 'Giữ nhãn A/B', conversationHistory: [], newText: 'Ảnh B thì sao?' });
      assert.equal(follow.status, 200);
      const followBody = JSON.stringify(outgoing);
      assert.ok(followBody.includes('YQ==') && followBody.includes('Yg=='));
    }
  } finally {
    global.fetch = originalFetch;
  }
});
