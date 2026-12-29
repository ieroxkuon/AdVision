const test = require('node:test');
const assert = require('node:assert/strict');
const context = require('../client/js/comparisonContext');

test('nhận yêu cầu so sánh và tránh phủ định', () => {
  for (const text of ['So sánh hai ảnh', 'ảnh nào đẹp hơn?', 'so sánh A/B', 'đối chiếu giúp mình']) {
    assert.equal(context.isCompareRequest(text), true, text);
  }
  assert.equal(context.isCompareRequest('không cần so sánh hai ảnh'), false);
});

test('nhận yêu cầu hướng dẫn chỉnh ảnh và tránh gợi ý ngoài ý muốn', () => {
  for (const text of ['tạo prompt cho ảnh A', 'tạo ảnh bằng ChatGPT', 'mình muốn tạo bằng ChatGPT']) {
    assert.equal(context.isRedesignRequest(text), true, text);
  }
  assert.equal(context.isRedesignRequest('có nên tạo prompt không?'), false);
});

test('trả lời ngành hàng ngắn mà không tự thêm sản phẩm', () => {
  const reply = context.briefAcknowledgement('đồ ăn', 'F&B / Ẩm thực');
  assert.match(reply, /ẩm thực/);
  assert.doesNotMatch(reply, /gà rán/i);
  assert.equal(context.briefAcknowledgement('đồ ăn có hợp màu đỏ không?', 'F&B / Ẩm thực'), '');
});

test('giữ thứ tự và giải tham chiếu ảnh', () => {
  const images = [{ fileName: 'first.png' }, { fileName: 'second.png' }];
  assert.equal(context.imagesForChat(images, images[0]), images);
  assert.equal(context.imagesForChat([], images[0]), images[0]);
  assert.match(context.describe(images), /Ảnh B \(ảnh 2, second.png\)/);
  assert.equal(context.referencedIndex('ảnh thứ hai sửa sao?', 2), 1);
  assert.equal(context.referencedIndex('ảnh A thì sao?', 2), 0);
  assert.equal(context.referencedIndex('cái thứ hai sửa sao?', 2), 1);
  assert.equal(context.referencedIndex('ảnh thứ ba', 2), -1);
  assert.equal(context.referencedIndex('ảnh này thì sao?', 2), -1);
});

test('không biến câu hỏi và phủ định thành thông tin đã xác nhận', () => {
  const detected = { userIndustry: 'F&B / Ẩm thực' };
  assert.deepEqual(context.contextUpdate('đồ ăn', detected), detected);
  assert.deepEqual(context.contextUpdate('đồ ăn có hợp màu này không?', detected), {});
  assert.deepEqual(context.contextUpdate('không bán đồ ăn', detected), {});
  const corrected = context.contextUpdate('không bán đồ ăn, tôi bán quần áo', detected,
    clause => ({ userIndustry: clause.includes('quần áo') ? 'Thời trang' : '' }));
  assert.equal(corrected.userIndustry, 'Thời trang');
});

test('lọc vùng ảnh sai và hiển thị vùng hợp lệ an toàn', () => {
  const parsed = context.extractRegions('Chữ hơi khó đọc.\nREGION {"image":2,"box":[0.1,0.2,0.3,0.4],"issue":"<chữ>","fix":"Tăng tương phản"}\nREGION {"image":3,"box":[0,0,1,1],"issue":"x","fix":"y"}\nREGION {"image":1,"box":[0.9,0,0.5,1],"issue":"x","fix":"y"}', 2);
  assert.equal(parsed.text, 'Chữ hơi khó đọc.');
  assert.equal(parsed.regions.length, 1);
  const html = context.renderRegions(parsed.regions, [{}, { mimeType: 'image/png', base64: 'YQ==' }]);
  assert.match(html, /Ảnh B/);
  assert.match(html, /&lt;chữ&gt;/);
  assert.match(html, /left:10%/);
});

test('vùng không xác định vị trí vẫn ghi nhận và gắn loại lỗi', () => {
  const parsed = context.extractRegions(
    'Nhận xét.\nREGION {"image":1,"type":"contrast","box":null,"issue":"Nút CTA chìm vào nền","fix":"Đổi nền nút sang màu tương phản"}\n' +
    'REGION {"image":1,"type":"cta","box":[0.1,0.1,0.2,0.1],"issue":"CTA nhỏ","fix":"Phóng to nút"}', 1);
  assert.equal(parsed.regions.length, 2);
  const unlocated = parsed.regions.find(r => r.located === false);
  const located = parsed.regions.find(r => r.located === true);
  assert.equal(unlocated.type, 'contrast');
  assert.equal(unlocated.box, null);
  assert.equal(located.type, 'cta');
  // renderRegions: vùng located có khung + số, vùng null vẫn liệt kê trong danh sách
  const html = context.renderRegions(parsed.regions,
    [{ mimeType: 'image/png', base64: 'YQ==' }]);
  assert.match(html, /region-box/);
  assert.match(html, /region-item/);
  assert.match(html, /Nút CTA chìm vào nền/);
  assert.match(html, /region-badge/);
});

test('yêu cầu chỉnh ảnh giữ nguyên chi tiết và dùng gợi ý có sẵn', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve('../client/js/redesignGenerator.js'), 'utf8'), sandbox);
  const prompt = sandbox.window.RedesignGenerator.generateEditingBrief({
    regions: [{ issue: 'Chữ khó đọc', fix: 'Tăng tương phản tiêu đề' }], aspectRatio: '1:1'
  });
  assert.match(prompt, /Tăng tương phản tiêu đề/);
  assert.match(prompt, /Giữ nguyên sản phẩm, logo/);
  assert.match(prompt, /1:1/);
});

test('bảng vùng lỗi hiển thị nút bật vùng an toàn 9:16 và đếm vùng chạm khu vực bị che', () => {
  const html = context.renderRegions(
    [{ index: 0, located: true, type: 'cta', box: [0.2, 0.82, 0.4, 0.1], issue: 'CTA thấp', fix: 'Đưa CTA lên trên' }],
    [{ mimeType: 'image/png', base64: 'YQ==' }]
  );
  assert.match(html, /safezone-toggle/);
  assert.match(html, /safezone-overlay/);
  assert.match(html, /1 chạm vùng che/);
});
