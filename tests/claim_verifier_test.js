/**
 * =============================================================================
 * CLAIM VERIFICATION LAYER - UNIT TESTS
 * =============================================================================
 * Kiểm chứng tầng verify SAU phản hồi VLM:
 *   - Trích claim định lượng (tương phản, mật độ chữ, tỷ lệ, saliency, độ sáng)
 *   - Đối chiếu telemetry -> confirmed / contradicted / unverifiable
 *   - Claim ngữ nghĩa không đo được KHÔNG bị phán xét (tránh false positive)
 *   - Render card escape HTML an toàn
 * =============================================================================
 */

const assert = require('assert');
const path = require('path');
const ClaimVerifier = require(path.resolve(__dirname, '../client/js/claimVerifier.js'));

function baseFeatures(overrides = {}) {
  return {
    ratioKey: '1:1',
    features: undefined,
    telemetry: {
      palette: { primary: { percent: 58 }, secondary: { percent: 32 }, accent: { percent: 10 } },
      wcag: { contrastRatio: '5.2:1', verdict: 'Tương phản cao', passed: true },
      textDensity: { estimatedPercent: 8, verdict: 'An toàn', passed: true },
      saliency: { focalX: 33, focalY: 33, ruleOfThirdsAligned: true, verdict: 'Đạt 1/3' },
      environment: { brightness: '180/255', warmth: 'ấm' }
    },
    ...overrides
  };
}

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS ${name}`);
  } catch (err) {
    console.error(`  FAIL ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('ClaimVerifier unit tests');

test('claim tương phản chữ-thuần unverifiable — proxy palette không đo chữ-trên-nền', () => {
  const r = ClaimVerifier.verify('Nhìn chung ảnh ổn, tuy nhiên độ tương phản chữ khá kém, khó đọc trên nền.', baseFeatures(), {});
  const c = r.claims.find(x => x.metric === 'contrast');
  assert.ok(c, 'phải trích được claim contrast');
  assert.strictEqual(c.verdict, 'unverifiable');
  assert.ok(c.measured.includes('5.2'));
});

test('claim tương phản điểm nhấn/nút CTA âm bị contradicted khi số đo đạt 5.2:1', () => {
  const r = ClaimVerifier.verify('Nhìn chung ảnh ổn, tuy nhiên nút CTA bị chìm vào nền, màu nhấn nổi bật kém rõ.', baseFeatures(), {});
  const c = r.claims.find(x => x.metric === 'contrast');
  assert.ok(c, 'phải trích được claim contrast');
  assert.strictEqual(c.verdict, 'contradicted');
  assert.ok(c.measured.includes('5.2'));
  assert.ok(r.summary.contradicted >= 1);
});

test('claim mật độ chữ âm bị contradicted khi đo chỉ ~8%', () => {
  const r = ClaimVerifier.verify('Ảnh này chứa quá nhiều chữ, bố cục rối mắt, người xem khó tập trung.', baseFeatures(), {});
  const c = r.claims.find(x => x.metric === 'textDensity');
  assert.ok(c, 'phải trích được claim textDensity');
  assert.strictEqual(c.verdict, 'contradicted');
});

test('claim tích cực khớp số đo -> confirmed', () => {
  const r = ClaimVerifier.verify('Điểm sáng của ảnh là tương phản tốt, chữ rất dễ đọc và nổi bật.', baseFeatures(), {});
  const c = r.claims.find(x => x.metric === 'contrast' && x.polarity === 'positive');
  assert.ok(c, 'phải trích được claim contrast dương');
  assert.strictEqual(c.verdict, 'confirmed');
});

test('claim sai thực tế -> confirmed (số đo ủng hộ VLM)', () => {
  const features = baseFeatures();
  features.telemetry.wcag = { contrastRatio: '2.1:1', passed: false };
  const r = ClaimVerifier.verify('Tương phản chữ kém, nút CTA bị chìm vào nền rất khó đọc.', features, {});
  const c = r.claims.find(x => x.metric === 'contrast');
  assert.ok(c);
  assert.strictEqual(c.verdict, 'confirmed');
});

test('claim tỷ lệ khung hình sai kênh -> contradicted', () => {
  const r = ClaimVerifier.verify('Tỷ lệ khung hình bị sai, chữ bị crop mất trên Facebook feed.', baseFeatures(), { platform: 'Facebook Feed' });
  const c = r.claims.find(x => x.metric === 'aspectRatio');
  assert.ok(c, 'phải trích được claim aspectRatio');
  assert.strictEqual(c.verdict, 'contradicted');
});

test('claim ngữ nghĩa không đo được -> không sinh verdict phán xét', () => {
  const r = ClaimVerifier.verify('Thông điệp bán hàng còn yếu, font chữ chưa đủ đẳng cấp và màu sắc chưa hợp ngành.', baseFeatures(), {});
  const judged = r.claims.filter(c => c.verdict !== 'unverifiable');
  // Câu này không chứa claim định lượng nào -> không được kết luận confirmed/contradicted
  assert.strictEqual(r.summary.checked, 0);
  assert.strictEqual(judged.length, 0);
});

test('renderVerificationCard escape HTML và hiển thị trust label', () => {
  const r = ClaimVerifier.verify('<b>Tương phản</b> chữ kém khó đọc.', baseFeatures(), {});
  const html = ClaimVerifier.renderVerificationCard(r);
  assert.ok(html.includes('claim-verify-card'));
  assert.ok(!html.includes('<b>Tương phản</b>'));
  assert.ok(html.includes('Kiểm chứng'));
});

test('thiếu telemetry -> mọi claim unverifiable, không crash', () => {
  const r = ClaimVerifier.verify('Tương phản kém, nhiều chữ quá.', { ratioKey: '1:1' }, {});
  assert.ok(r.claims.every(c => c.verdict === 'unverifiable'));
  assert.strictEqual(r.summary.contradicted, 0);
});
