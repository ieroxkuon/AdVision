/**
 * =============================================================================
 * LOCAL AUDIT ENGINE - UNIT TESTS
 * =============================================================================
 * Kiểm chứng tầng kiểm định cục bộ deterministic:
 *   - Map telemetry -> checklist pass/warn/fail theo rule_id
 *   - Tính Local Readiness Score độc lập với VLM
 *   - Format evidence block cho prompt và render HTML an toàn
 * =============================================================================
 */

const assert = require('assert');
const path = require('path');
const LocalAuditEngine = require(path.resolve(__dirname, '../client/js/localAuditEngine.js'));

function baseFeatures(overrides = {}) {
  return {
    fileName: 'ad_test.jpg',
    dimensions: '1080 x 1080 px',
    ratioKey: '1:1',
    qualityTier: 'Độ phân giải cao (High Definition), sắc nét tối đa trên mọi thiết bị',
    telemetry: {
      palette: {
        primary: { hex: '#FAF9F5', percent: 58, role: 'Nền chủ đạo (60%)' },
        secondary: { hex: '#1F1E1D', percent: 32, role: 'Cấu trúc/Sản phẩm (30%)' },
        accent: { hex: '#DA7756', percent: 10, role: 'Điểm nhấn/CTA (10%)' },
        evaluation: 'Cân đối hài hòa theo quy tắc 60-30-10'
      },
      wcag: { contrastRatio: '5.2:1', verdict: 'Đạt chuẩn WCAG 2.1 AA', passed: true },
      textDensity: { estimatedPercent: 14, verdict: 'An toàn <20%', passed: true },
      saliency: { focalX: 33, focalY: 33, zoneLabel: 'Trên-Trái', ruleOfThirdsAligned: true, verdict: 'Đạt chuẩn điểm rơi 1/3' },
      environment: { brightness: '180/255', warmth: 'Tông màu ấm' }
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

console.log('LocalAuditEngine unit tests');

test('audit trả checklist đầy đủ và localScore cao khi telemetry đạt', () => {
  const audit = LocalAuditEngine.audit(baseFeatures(), { platform: 'Facebook Feed' });
  assert.ok(audit.checks.length >= 6, 'phải có ít nhất 6 checks');
  assert.strictEqual(audit.summary.fail, 0, 'không được có fail');
  assert.ok(audit.summary.localScore >= 8, `localScore phải >= 8, thực tế ${audit.summary.localScore}`);
  const ids = audit.checks.map(c => c.id);
  ['resolution_floor', 'platform_aspect_ratio', 'palette_60_30_10', 'wcag_contrast', 'text_density_meta20', 'saliency_rule_of_thirds', 'brightness_warmth']
    .forEach(id => assert.ok(ids.includes(id), `thiếu check ${id}`));
});

test('WCAG fail và textDensity warn được map đúng severity + relatedRuleIds', () => {
  const features = baseFeatures();
  features.telemetry.wcag = { contrastRatio: '2.1:1', verdict: 'Cảnh báo vi phạm WCAG', passed: false };
  features.telemetry.textDensity = { estimatedPercent: 24, verdict: 'Cảnh báo >20%', passed: false };
  const audit = LocalAuditEngine.audit(features, {});
  const wcag = audit.checks.find(c => c.id === 'wcag_contrast');
  const text = audit.checks.find(c => c.id === 'text_density_meta20');
  assert.strictEqual(wcag.status, 'fail');
  assert.strictEqual(text.status, 'warn');
  assert.ok(wcag.relatedRuleIds.includes('color_equilibrium_simultaneous_contrast'));
  assert.ok(text.relatedRuleIds.includes('img_negative_space_product'));
  assert.ok(audit.summary.localScore < 8, 'localScore phải giảm khi có lỗi đo được');
});

test('platform aspect ratio cảnh báo khi sai khung TikTok', () => {
  const audit = LocalAuditEngine.audit(baseFeatures({ ratioKey: '16:9' }), { platform: 'TikTok' });
  const ratio = audit.checks.find(c => c.id === 'platform_aspect_ratio');
  assert.strictEqual(ratio.status, 'warn');
  assert.ok(ratio.suggestion.includes('9:16'));
});

test('formatAuditSummary tạo evidence block có score và rule ids', () => {
  const audit = LocalAuditEngine.audit(baseFeatures(), { platform: 'Facebook Feed' });
  const text = LocalAuditEngine.formatAuditSummary(audit);
  assert.ok(text.includes('[AUDIT CỤC BỘ DETERMINISTIC'));
  assert.ok(text.includes('Local Readiness Score'));
  assert.ok(text.includes('layout_rule_of_thirds'));
});

test('renderAuditCard escape HTML và hiển thị trạng thái', () => {
  const features = baseFeatures();
  features.fileName = '<img src=x onerror=alert(1)>.jpg';
  const audit = LocalAuditEngine.audit(features, {});
  const wcag = audit.checks.find(c => c.id === 'wcag_contrast');
  wcag.status = 'fail';
  wcag.metric = '';
  wcag.evidence = '<script>alert(1)</script>';
  wcag.suggestion = '<b>in đậm</b>';
  const html = LocalAuditEngine.renderAuditCard(audit);
  assert.ok(html.includes('local-audit-card'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&lt;b&gt;'));
});

test('thiếu telemetry vẫn trả audit an toàn với localScore null', () => {
  const audit = LocalAuditEngine.audit({ dimensions: '800 x 600 px', ratioKey: '4:5', qualityTier: 'Độ phân giải thấp' }, {});
  assert.strictEqual(audit.summary.localScore, null);
  assert.ok(audit.checks.some(c => c.id === 'resolution_floor' && c.status === 'warn'));
  assert.strictEqual(LocalAuditEngine.formatAuditContext(null, {}), '');
});
