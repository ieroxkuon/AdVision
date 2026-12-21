/**
 * =============================================================================
 * REPORT EXPORTER - UNIT TESTS
 * =============================================================================
 * Kiểm chứng báo cáo HTML độc lập: gom telemetry + audit + rubric + nhận xét,
 * escape HTML an toàn và xử lý payload rỗng.
 * =============================================================================
 */

const assert = require('assert');
const path = require('path');
const ReportExporter = require(path.resolve(__dirname, '../client/js/reportExporter.js'));
const LocalAuditEngine = require(path.resolve(__dirname, '../client/js/localAuditEngine.js'));

function sampleImage() {
  const features = {
    fileName: 'ad_sample.jpg',
    dimensions: '1080 x 1080 px',
    ratioKey: '1:1',
    aspectRatio: 'Khung vuông 1:1',
    dataUrl: 'data:image/jpeg;base64,QUJD',
    telemetry: {
      palette: { primary: { hex: '#FAF9F5', percent: 60 }, secondary: { hex: '#1F1E1D', percent: 30 }, accent: { hex: '#DA7756', percent: 10 }, evaluation: 'ok' },
      wcag: { contrastRatio: '5.2:1', verdict: 'Đạt WCAG', passed: true },
      textDensity: { estimatedPercent: 12, verdict: 'An toàn', passed: true },
      saliency: { focalX: 33, focalY: 33, zoneLabel: 'Trên-Trái', ruleOfThirdsAligned: true, verdict: 'Đạt 1/3' },
      environment: { brightness: '180/255', warmth: 'ấm' }
    }
  };
  return {
    fileName: 'ad_sample.jpg',
    mimeType: 'image/jpeg',
    dataUrl: 'data:image/jpeg;base64,QUJD',
    features,
    localAudit: LocalAuditEngine.audit(features, { platform: 'Facebook Feed' }),
    scoreData: {
      total: 7.8,
      verdict: 'Tốt — Tinh chỉnh nhỏ',
      scores: {
        visual_impact: { score: 8, reason: 'Bắt mắt' },
        message_clarity: { score: 7.5, reason: 'Rõ' }
      }
    },
    visualRegions: [{ type: 'cta', issue: 'CTA chìm nền', fix: 'Tăng tương phản', box: [0.1, 0.8, 0.3, 0.1] }]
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

console.log('ReportExporter unit tests');

test('buildReportHtml gom telemetry + audit + rubric + regions vào một báo cáo', () => {
  const html = ReportExporter.buildReportHtml({
    images: [sampleImage()],
    context: { userName: 'Cương', userIndustry: 'F&B', userPlatform: 'Facebook Feed', campaignGoal: 'sales' },
    criteria: { visual_impact: { label: 'Sức hút thị giác' }, message_clarity: { label: 'Rõ thông điệp' } },
    reportText: 'Nhận xét:\nCTA cần nổi hơn.',
    generatedAt: '2026-12-22T00:00:00.000Z'
  });

  assert.ok(html.includes('AdVision — Báo cáo kiểm định'));
  assert.ok(html.includes('Local Readiness Score'));
  assert.ok(html.includes('Rubric VLM'));
  assert.ok(html.includes('Sức hút thị giác'));
  assert.ok(html.includes('CTA chìm nền'));
  assert.ok(html.includes('Nhận xét:<br>CTA cần nổi hơn.'));
  assert.ok(html.includes('data:image/jpeg;base64,QUJD'));
});

test('buildReportHtml escape HTML trong reportText và tên file', () => {
  const img = sampleImage();
  img.fileName = '<script>alert(1)</script>.jpg';
  const html = ReportExporter.buildReportHtml({
    images: [img],
    reportText: '<img src=x onerror=alert(1)>',
    auditEngine: LocalAuditEngine
  });
  assert.ok(!html.includes('<script>alert(1)</script>.jpg'));
  assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('payload rỗng vẫn trả HTML hợp lệ với thông báo chưa có ảnh', () => {
  const html = ReportExporter.buildReportHtml({});
  assert.ok(html.includes('Chưa có ảnh nào trong phiên'));
  assert.ok(!html.includes('undefined'));
});
