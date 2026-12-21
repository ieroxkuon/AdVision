/**
 * =============================================================================
 * ADVISION AI - REPORT EXPORTER (BÁO CÁO KIỂM ĐỊNH TỰ ĐỘNG)
 * =============================================================================
 * ĐÓNG GÓP KỸ THUẬT ĐỘC LẬP:
 * - Tổng hợp telemetry cục bộ + LocalAuditEngine + Rubric VLM + vùng vi phạm
 *   thành một báo cáo HTML độc lập, có thể lưu/in ra PDF mà không phụ thuộc UI chat.
 * - Tách biệt "bằng chứng đo được" (local) khỏi "nhận xét ngữ nghĩa" (VLM) để
 *   minh chứng rõ phần đóng góp của hệ thống ngoài việc gọi API.
 * =============================================================================
 */

const ReportExporter = {
  _escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  _imageSrc(img) {
    if (!img) return '';
    if (img.dataUrl) return img.dataUrl;
    if (img.base64 && img.mimeType) return `data:${img.mimeType};base64,${img.base64}`;
    return '';
  },

  _fmtTelemetry(img) {
    const t = img && img.features && img.features.telemetry ? img.features.telemetry : null;
    if (!t) return '<p class="muted">Chưa có telemetry cục bộ cho ảnh này.</p>';
    const p = t.palette || {};
    const wcag = t.wcag || {};
    const td = t.textDensity || {};
    const sal = t.saliency || {};
    const env = t.environment || {};
    const row = (k, v) => `<tr><th>${this._escapeHtml(k)}</th><td>${this._escapeHtml(v == null ? 'n/a' : v)}</td></tr>`;
    return `<table class="mini">
      ${row('Kích thước', img.features.dimensions)}
      ${row('Khung hình', `${img.features.aspectRatio || ''} (${img.features.ratioKey || ''})`)}
      ${row('Palette 60-30-10', p.primary ? `${p.primary.hex} / ${p.secondary ? p.secondary.hex : ''} / ${p.accent ? p.accent.hex : ''}` : 'n/a')}
      ${row('WCAG contrast', wcag.contrastRatio ? `${wcag.contrastRatio} — ${wcag.verdict || ''}` : 'n/a')}
      ${row('Mật độ chữ', td.estimatedPercent !== undefined ? `~${td.estimatedPercent}% — ${td.verdict || ''}` : 'n/a')}
      ${row('Saliency 1/3', sal.verdict || sal.zoneLabel || 'n/a')}
      ${row('Ánh sáng/Nhiệt màu', env.brightness ? `${env.brightness} — ${env.warmth || ''}` : 'n/a')}
    </table>`;
  },

  _fmtAudit(audit) {
    if (!audit || !Array.isArray(audit.checks) || audit.checks.length === 0) return '<p class="muted">Chưa chạy Local Audit Engine.</p>';
    const s = audit.summary || {};
    const score = s.localScore === null || s.localScore === undefined ? 'n/a' : s.localScore.toFixed(1) + '/10';
    const issues = audit.checks.filter(c => c.status === 'fail' || c.status === 'warn').slice(0, 8);
    const issueHtml = issues.length
      ? `<ul>${issues.map(c => `<li><strong>[${c.status.toUpperCase()}]</strong> ${this._escapeHtml(c.title)} — ${this._escapeHtml(c.metric || c.evidence)}${c.suggestion ? ` <em>Gợi ý: ${this._escapeHtml(c.suggestion)}</em>` : ''}</li>`).join('')}</ul>`
      : '<p class="muted">Không có lỗi đo được từ telemetry cục bộ.</p>';
    return `<div class="audit-summary">
      <p><strong>Local Readiness Score:</strong> ${score} · ${s.pass || 0} đạt · ${s.warn || 0} cảnh báo · ${s.fail || 0} lỗi</p>
      <p class="muted">${this._escapeHtml(s.verdict || '')}</p>
      ${issueHtml}
    </div>`;
  },

  _fmtScore(scoreData, criteria = {}) {
    if (!scoreData || !scoreData.scores) return '';
    const total = scoreData.total !== undefined ? scoreData.total.toFixed(1) + '/10' : 'n/a';
    const rows = Object.entries(scoreData.scores).map(([key, entry]) => {
      const label = criteria[key] && criteria[key].label ? criteria[key].label : key;
      const reason = entry && entry.reason ? ` — ${entry.reason}` : '';
      return `<tr><th>${this._escapeHtml(label)}</th><td>${entry && entry.score !== undefined ? entry.score.toFixed(1) : '0.0'}</td><td>${this._escapeHtml(reason)}</td></tr>`;
    }).join('');
    return `<h3>Rubric VLM (${this._escapeHtml(scoreData.verdict || '')}) — ${total}</h3>
      <table class="mini"><thead><tr><th>Tiêu chí</th><th>Điểm</th><th>Nhận xét</th></tr></thead><tbody>${rows}</tbody></table>`;
  },

  _fmtVerification(img) {
    const v = img && img.claimVerification;
    if (!v || !v.summary) return '';
    const s = v.summary;
    const contradicted = (v.claims || []).filter(c => c.verdict === 'contradicted').slice(0, 6);
    const items = contradicted.length
      ? `<ul>${contradicted.map(c => `<li><strong>${this._escapeHtml(c.metric)}</strong>: ${this._escapeHtml(c.detail)}</li>`).join('')}</ul>`
      : '<p class="muted">Không phát hiện mâu thuẫn giữa nhận xét VLM và số đo cục bộ.</p>';
    return `<div class="audit-summary">
      <p><strong>Kiểm chứng claim (Claim Verification):</strong> ${s.checked} claim · ${s.confirmed} khớp · ${s.contradicted} mâu thuẫn · ${s.unverifiable} không đo được</p>
      <p class="muted">${this._escapeHtml(s.trustLabel || '')}</p>
      ${items}
    </div>`;
  },

  _fmtRegions(img, index) {
    const regions = img && Array.isArray(img.visualRegions) ? img.visualRegions : [];
    if (!regions.length) return '';
    return `<h4>Vùng mô hình đánh dấu (Ảnh ${index + 1})</h4><ul>${regions.map(r => `<li><strong>${this._escapeHtml(r.type || 'other')}</strong>: ${this._escapeHtml(r.issue || '')}${r.fix ? ` — Sửa: ${this._escapeHtml(r.fix)}` : ''}${r.box ? ' (có tọa độ)' : ' (toàn ảnh)'}</li>`).join('')}</ul>`;
  },

  _fmtImageSection(img, index, opts) {
    const src = this._imageSrc(img);
    const name = (img && (img.fileName || img.name)) || `image_${index + 1}`;
    const meta = img && img.features ? `${img.features.dimensions || ''} · ${img.features.ratioKey || ''}` : '';
    const audit = img && img.localAudit ? img.localAudit : (img && img.features && opts.auditEngine ? opts.auditEngine.audit(img.features, opts.context || {}) : null);
    return `<section class="image-block">
      <h3>Ảnh ${index + 1}: ${this._escapeHtml(name)} <span class="muted">${this._escapeHtml(meta)}</span></h3>
      ${src ? `<img class="thumb" src="${src}" alt="${this._escapeHtml(name)}">` : '<p class="muted">Không có preview ảnh.</p>'}
      <h4>Telemetry thị giác cục bộ</h4>
      ${this._fmtTelemetry(img)}
      <h4>Audit deterministic</h4>
      ${this._fmtAudit(audit)}
      ${img && img.claimVerification ? `<h4>Kiểm chứng nhận xét VLM</h4>${this._fmtVerification(img)}` : ''}
      ${this._fmtRegions(img, index)}
    </section>`;
  },

  /**
   * Build HTML báo cáo độc lập.
   * @param {Object} payload
   * @param {Array} payload.images - danh sách ảnh (activeImageData/sessionImages)
   * @param {Object} payload.context - { userName, userIndustry, userPlatform, campaignGoal }
   * @param {Object} payload.scoreData - kết quả ScoringService.parseScoreResponse
   * @param {Object} payload.criteria - ScoringService.CRITERIA (optional)
   * @param {string} payload.reportText - nội dung báo cáo do VLM tổng hợp (optional)
   * @param {Object} payload.auditEngine - LocalAuditEngine (optional, cho môi trường browser)
   */
  buildReportHtml(payload = {}) {
    const images = Array.isArray(payload.images) ? payload.images : [];
    const ctx = payload.context || {};
    const generatedAt = payload.generatedAt || new Date().toISOString();
    const criteria = payload.criteria || {};
    const scoreData = payload.scoreData || (images[0] && images[0].scoreData) || null;
    const reportText = payload.reportText || '';
    const auditEngine = payload.auditEngine || (typeof LocalAuditEngine !== 'undefined' ? LocalAuditEngine : null);

    const contextRows = [
      ctx.userName ? ['Người dùng', ctx.userName] : null,
      ctx.userIndustry ? ['Ngành hàng', ctx.userIndustry] : null,
      ctx.userPlatform ? ['Kênh phân phối', ctx.userPlatform] : null,
      ctx.campaignGoal ? ['Mục tiêu', ctx.campaignGoal] : null
    ].filter(Boolean);

    const imageSections = images.map((img, i) => this._fmtImageSection(img, i, { auditEngine, context: ctx })).join('');
    const scoreHtml = this._fmtScore(scoreData, criteria);
    const reportHtml = reportText
      ? `<h3>Nhận xét tổng hợp của cố vấn</h3><div class="report-text">${this._escapeHtml(reportText).replace(/\n/g, '<br>')}</div>`
      : '';

    return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AdVision Audit Report</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color:#1f1e1d; margin:32px; line-height:1.55; }
  h1 { font-size:22px; margin-bottom:4px; }
  h2 { font-size:17px; margin-top:28px; border-bottom:1px solid #ddd; padding-bottom:6px; }
  h3 { font-size:15px; margin:18px 0 8px; }
  h4 { font-size:13px; margin:14px 0 6px; color:#6b665e; }
  .muted { color:#8a857c; font-weight:normal; font-size:12px; }
  .meta { color:#8a857c; font-size:12px; margin-bottom:18px; }
  table.mini { border-collapse:collapse; width:100%; font-size:12px; margin:8px 0 12px; }
  table.mini th, table.mini td { border:1px solid #e5e2d9; padding:6px 8px; text-align:left; vertical-align:top; }
  table.mini th { width:32%; background:#faf9f5; }
  .image-block { border:1px solid #e5e2d9; border-radius:12px; padding:14px; margin:14px 0; page-break-inside:avoid; }
  .thumb { max-width:280px; max-height:280px; object-fit:cover; border-radius:8px; border:1px solid #ddd; display:block; margin:8px 0; }
  ul { margin:6px 0 10px 18px; padding:0; }
  li { margin:4px 0; font-size:12px; }
  .audit-summary, .report-text { background:#faf9f5; border:1px solid #e5e2d9; border-radius:10px; padding:10px 12px; font-size:12px; }
  .report-text { white-space:normal; }
  @media print { body { margin:12mm; } .image-block { box-shadow:none; } }
</style>
</head>
<body>
  <h1>AdVision — Báo cáo kiểm định hình ảnh quảng cáo</h1>
  <p class="meta">Ngày tạo: ${this._escapeHtml(generatedAt)} · Hệ thống: Local CV telemetry + Deterministic Audit + VLM semantics</p>
  ${contextRows.length ? `<table class="mini"><tbody>${contextRows.map(([k, v]) => `<tr><th>${this._escapeHtml(k)}</th><td>${this._escapeHtml(v)}</td></tr>`).join('')}</tbody></table>` : ''}
  <h2>1. Bằng chứng đo cục bộ & audit deterministic</h2>
  ${imageSections || '<p class="muted">Chưa có ảnh nào trong phiên.</p>'}
  ${scoreHtml ? `<h2>2. Chấm điểm Rubric VLM</h2>${scoreHtml}` : ''}
  ${reportHtml ? `<h2>${scoreHtml ? '3' : '2'}. Nhận xét tổng hợp</h2>${reportHtml}` : ''}
  <p class="meta" style="margin-top:24px">Báo cáo được tạo bởi AdVision Audit Pipeline. Các chỉ số telemetry/audit là đo đạc cục bộ deterministic; phần nhận xét ngữ nghĩa do VLM hỗ trợ.</p>
</body>
</html>`;
  },

  /**
   * Tải báo cáo HTML về máy (user có thể mở/in Save as PDF).
   */
  downloadReport(payload = {}) {
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') {
      return { ok: false, reason: 'unsupported' };
    }
    const html = this.buildReportHtml(payload);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `advvision-audit-report-${Date.now()}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { ok: true };
  }
};

if (typeof window !== 'undefined') window.ReportExporter = ReportExporter;
if (typeof module !== 'undefined' && module.exports) module.exports = ReportExporter;
