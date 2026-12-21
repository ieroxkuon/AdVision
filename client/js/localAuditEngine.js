/**
 * =============================================================================
 * ADVISION AI - LOCAL AUDIT ENGINE (TẦNG KIỂM ĐỊNH CỤC BỘ DETERMINISTIC)
 * =============================================================================
 * ĐÓNG GÓP KỸ THUẬT ĐỘC LẬP NGOÀI VIỆC GỌI VLM API:
 * 1. Biến telemetry thị giác cục bộ (WCAG, mật độ chữ, saliency, palette,
 *    tỷ lệ khung hình, độ phân giải) thành checklist vi phạm/đạt cụ thể.
 * 2. Ánh xạ từng phát hiện về các rule_id trong kho quy chuẩn thiết kế (KB v2).
 * 3. Tính Local Readiness Score 0-10 độc lập với VLM để làm baseline đo lường.
 * 4. Cung cấp evidence block ngắn gọn để RAG/VLM chỉ bổ sung ngữ nghĩa, không
 *    phải tự đo lại các chỉ số đã có ground truth.
 * =============================================================================
 */

const LocalAuditEngine = {
  STATUS: {
    PASS: 'pass',
    WARN: 'warn',
    FAIL: 'fail',
    INFO: 'info'
  },

  _severityWeight(severity) {
    if (severity === 'critical') return 3;
    if (severity === 'moderate') return 2;
    return 1;
  },

  _statusValue(status) {
    if (status === 'pass') return 1;
    if (status === 'warn') return 0.55;
    if (status === 'fail') return 0.1;
    return null; // info không tính vào điểm
  },

  _parseRatio(contrastRatio) {
    const n = parseFloat(String(contrastRatio || '').replace(/:1$/, ''));
    return Number.isFinite(n) ? n : null;
  },

  _expectedRatioForPlatform(platform = '') {
    const p = (platform || '').toLowerCase();
    if (/tiktok|story|reels|9:16/.test(p)) return { label: 'dọc 9:16 (TikTok/Story/Reels)', keys: ['9:16'] };
    if (/facebook|instagram|feed|fb|ig\b/.test(p)) return { label: 'feed 1:1 hoặc 4:5', keys: ['1:1', '4:5'] };
    if (/web|banner|landing|ecommerce|shopee|lazada|16:9|1\.91:1/.test(p)) return { label: 'web/banner ngang 16:9 hoặc 1.91:1', keys: ['16:9', '1.91:1'] };
    return null;
  },

  /**
   * Audit một ảnh dựa trên features.telemetry do ImageFeatureExtractor tạo ra.
   * @param {Object} features - output của ImageFeatureExtractor.extractFeatures()
   * @param {Object} context  - { platform, campaignGoal, userQuery }
   */
  audit(features, context = {}) {
    const checks = [];
    const telemetry = features && features.telemetry ? features.telemetry : null;

    // 1) Độ phân giải đầu vào (ảnh quá nhỏ làm vỡ chữ/logo khi hiển thị Retina)
    const quality = (features && features.qualityTier || '').toLowerCase();
    let resolutionStatus = this.STATUS.INFO;
    let resolutionSuggestion = '';
    if (quality.includes('thấp')) {
      resolutionStatus = this.STATUS.WARN;
      resolutionSuggestion = 'Nên dùng file gốc từ 1080px trở lên để chữ, logo và CTA không bị vỡ hạt trên màn hình Retina.';
    } else if (quality.includes('cao')) {
      resolutionStatus = this.STATUS.PASS;
    }
    checks.push({
      id: 'resolution_floor',
      title: 'Độ phân giải đầu vào',
      category: 'quality',
      status: resolutionStatus,
      severity: 'moderate',
      metric: (features && features.dimensions) || '',
      evidence: (features && features.qualityTier) || 'Chưa rõ phân giải',
      suggestion: resolutionSuggestion,
      relatedRuleIds: ['logo_simple_scalable_1color', 'img_resolution_no_stretch']
    });

    // 2) Tỷ lệ khung hình so với kênh phân phối dự kiến
    const ratioKey = (features && features.ratioKey) || '';
    const expected = this._expectedRatioForPlatform(context.platform || '');
    let ratioStatus = this.STATUS.INFO;
    let ratioEvidence = ratioKey ? `Khung hiện tại: ${ratioKey}` : 'Chưa xác định tỷ lệ khung hình';
    let ratioSuggestion = '';
    if (expected && ratioKey) {
      if (expected.keys.includes(ratioKey)) {
        ratioStatus = this.STATUS.PASS;
        ratioEvidence += ` — phù hợp ${expected.label}`;
      } else {
        ratioStatus = this.STATUS.WARN;
        ratioEvidence += ` — chưa tối ưu cho ${expected.label}`;
        ratioSuggestion = `Nên xuất lại đúng khung ${expected.keys.join(' hoặc ')} để tránh bị crop chữ/CTA trên ${context.platform || 'kênh đã chọn'}.`;
      }
    }
    checks.push({
      id: 'platform_aspect_ratio',
      title: 'Tỷ lệ khung hình theo kênh',
      category: 'layout',
      status: ratioStatus,
      severity: 'moderate',
      metric: ratioKey || 'unknown',
      evidence: ratioEvidence,
      suggestion: ratioSuggestion,
      relatedRuleIds: ['cta_relevance_brand_safety', 'layout_golden_ratio_section', 'layout_3x4_grid_partition']
    });

    if (!telemetry) {
      return this._finalize(checks, 'Chưa đủ dữ liệu đo cục bộ cho ảnh này.', false);
    }

    // 3) Palette 60-30-10
    const palette = telemetry.palette || {};
    const p1 = palette.primary && palette.primary.percent;
    const p2 = palette.secondary && palette.secondary.percent;
    const p3 = palette.accent && palette.accent.percent;
    if ([p1, p2, p3].every(Number.isFinite)) {
      let paletteStatus = this.STATUS.PASS;
      let paletteSuggestion = '';
      if (p1 > 75) {
        paletteStatus = this.STATUS.WARN;
        paletteSuggestion = 'Màu chủ đạo đang chiếm quá diện tích; nên tách rõ lớp nền - cấu trúc - điểm nhấn để tránh đơn điệu.';
      } else if (p3 < 5) {
        paletteStatus = this.STATUS.WARN;
        paletteSuggestion = 'Điểm nhấn CTA quá nhỏ; cần một mảng màu tương phản ~5-10% để kéo mắt vào nút hành động.';
      }
      checks.push({
        id: 'palette_60_30_10',
        title: 'Cân bằng palette 60-30-10',
        category: 'color',
        status: paletteStatus,
        severity: 'moderate',
        metric: `${p1}% / ${p2}% / ${p3}%`,
        evidence: palette.evaluation || 'Tỷ lệ màu chủ đạo - cấu trúc - điểm nhấn',
        suggestion: paletteSuggestion,
        relatedRuleIds: ['color_schopenhauer_area_balance', 'color_harmony_scheme_selection', 'brand_consistency_identity_system']
      });
    }

    // 4) Tương phản WCAG giữa màu điểm nhấn và nền
    const wcag = telemetry.wcag || {};
    const ratioNum = this._parseRatio(wcag.contrastRatio);
    if (wcag.contrastRatio || wcag.verdict) {
      let wcagStatus = this.STATUS.INFO;
      let wcagSuggestion = '';
      if (wcag.passed === true) {
        wcagStatus = this.STATUS.PASS;
      } else if (ratioNum !== null && ratioNum < 3.0) {
        wcagStatus = this.STATUS.FAIL;
        wcagSuggestion = 'Tương phản quá thấp; tăng chênh lệch sáng/tối giữa nút CTA và nền, hoặc thêm viền/đổ bóng tách biệt.';
      } else {
        wcagStatus = this.STATUS.WARN;
        wcagSuggestion = 'Tương phản chỉ đạt mức chữ lớn/nút nổi; nên đẩy lên >= 4.5:1 nếu có văn bản nhỏ.';
      }
      checks.push({
        id: 'wcag_contrast',
        title: 'Tương phản đọc được (WCAG)',
        category: 'color',
        status: wcagStatus,
        severity: 'critical',
        metric: wcag.contrastRatio || 'n/a',
        evidence: wcag.verdict || '',
        suggestion: wcagSuggestion,
        relatedRuleIds: ['color_foreground_background_contrast', 'color_equilibrium_simultaneous_contrast', 'cta_figure_ground_isolation']
      });
    }

    // 5) Mật độ chữ / chi tiết (Meta ~20% rule)
    const textDensity = telemetry.textDensity || {};
    const textPercent = textDensity.estimatedPercent;
    if (Number.isFinite(textPercent) || textDensity.verdict) {
      let textStatus = this.STATUS.PASS;
      let textSuggestion = '';
      if (textDensity.passed === false || textPercent > 20) {
        textStatus = textPercent >= 28 ? this.STATUS.FAIL : this.STATUS.WARN;
        textSuggestion = 'Giảm số lớp chữ nhỏ, gom thông điệp chính lên đầu và chừa khoảng thở quanh CTA.';
      }
      checks.push({
        id: 'text_density_meta20',
        title: 'Mật độ chữ & chi tiết',
        category: 'typography',
        status: textStatus,
        severity: 'critical',
        metric: Number.isFinite(textPercent) ? `~${textPercent}%` : 'n/a',
        evidence: textDensity.verdict || '',
        suggestion: textSuggestion,
        relatedRuleIds: ['img_negative_space_product', 'typo_leading_ratio', 'typo_font_size_hierarchy', 'typo_line_length_measure']
      });
    }

    // 6) Saliency / điểm rơi quy tắc 1/3
    const saliency = telemetry.saliency;
    if (saliency) {
      const aligned = saliency.ruleOfThirdsAligned === true;
      checks.push({
        id: 'saliency_rule_of_thirds',
        title: 'Điểm nhấn theo quy tắc 1/3',
        category: 'layout',
        status: aligned ? this.STATUS.PASS : this.STATUS.WARN,
        severity: 'moderate',
        metric: saliency.focalX !== undefined ? `${saliency.focalX}%, ${saliency.focalY}%` : '',
        evidence: saliency.verdict || saliency.zoneLabel || '',
        suggestion: aligned ? '' : 'Kéo sản phẩm/thông điệp chính về một trong 4 giao điểm lưới 1/3 hoặc tâm ảnh để tăng độ cân bằng.',
        relatedRuleIds: ['layout_rule_of_thirds', 'layout_gestalt_grouping_proximity']
      });
    }

    // 7) Độ sáng & nhiệt độ màu môi trường
    const env = telemetry.environment || {};
    const brightness = env.brightness ? parseInt(env.brightness, 10) : NaN;
    if (env.brightness || env.warmth) {
      let envStatus = this.STATUS.INFO;
      let envSuggestion = '';
      if (Number.isFinite(brightness)) {
        if (brightness < 90) {
          envStatus = this.STATUS.WARN;
          envSuggestion = 'Ảnh hơi tối; nên nâng sáng vùng chữ/CTA hoặc giảm nền đen để giữ khả năng đọc trên mobile.';
        } else if (brightness > 232) {
          envStatus = this.STATUS.WARN;
          envSuggestion = 'Ảnh hơi sáng/phẳng; có thể tăng tương phản cục bộ quanh CTA để điểm nhấn không bị cháy sáng.';
        } else {
          envStatus = this.STATUS.PASS;
        }
      }
      checks.push({
        id: 'brightness_warmth',
        title: 'Độ sáng & nhiệt độ màu',
        category: 'color',
        status: envStatus,
        severity: 'minor',
        metric: env.brightness || 'n/a',
        evidence: env.warmth || '',
        suggestion: envSuggestion,
        relatedRuleIds: ['color_warm_cool_temperature', 'color_equilibrium_simultaneous_contrast']
      });
    }

    return this._finalize(checks);
  },

  _finalize(checks, note = '', scoreable = true) {
    const summary = { total: checks.length, pass: 0, warn: 0, fail: 0, info: 0 };
    let weightedSum = 0;
    let weightTotal = 0;

    checks.forEach(c => {
      summary[c.status] = (summary[c.status] || 0) + 1;
      const value = this._statusValue(c.status);
      if (value !== null) {
        const w = this._severityWeight(c.severity);
        weightedSum += value * w;
        weightTotal += w;
      }
    });

    const localScore = scoreable && weightTotal > 0 ? Math.round((weightedSum / weightTotal) * 100) / 10 : null;
    const verdict = localScore === null
      ? 'Chưa đủ dữ liệu đo cục bộ'
      : (localScore >= 8 ? 'Nền tảng thị giác tốt — VLM tập trung tinh chỉnh ngữ nghĩa'
        : localScore >= 6.5 ? 'Có nền tảng — cần xử lý vài lỗi đo được trước'
          : 'Nhiều lỗi đo được — nên sửa cục bộ trước khi kỳ vọng VLM chấm cao');

    return {
      generatedAt: new Date().toISOString(),
      note,
      checks,
      summary: { ...summary, localScore, verdict },
      scoreVersion: 'local-audit-v1'
    };
  },

  /**
   * Tóm tắt audit thành block evidence ngắn để nhúng vào prompt VLM/RAG.
   */
  formatAuditSummary(audit) {
    if (!audit || !Array.isArray(audit.checks) || audit.checks.length === 0) return '';
    const { summary } = audit;
    const issues = audit.checks.filter(c => c.status === 'fail' || c.status === 'warn')
      .slice(0, 5)
      .map(c => `- [${c.status.toUpperCase()}] ${c.title}: ${c.metric || c.evidence}${c.suggestion ? ` — Gợi ý: ${c.suggestion}` : ''}`);
    const ruleIds = Array.from(new Set(audit.checks.flatMap(c => c.relatedRuleIds || []))).slice(0, 24);

    return `[AUDIT CỤC BỘ DETERMINISTIC - GROUND TRUTH]:
- Local Readiness Score: ${summary.localScore === null ? 'n/a' : summary.localScore + '/10'} (${summary.pass} đạt, ${summary.warn} cảnh báo, ${summary.fail} lỗi, ${summary.info} thông tin)
- Kết luận tầng đo: ${summary.verdict}
${issues.length ? 'Các lỗi đo được cần ưu tiên:\n' + issues.join('\n') : 'Không có lỗi đo được nghiêm trọng từ telemetry cục bộ.'}
${ruleIds.length ? 'Rule liên quan cần đối chiếu khi nhận xét: ' + ruleIds.join(', ') + '.' : ''}
Hãy dùng audit này làm bằng chứng định lượng; VLM chỉ bổ sung nhận xét ngữ nghĩa, không phủ nhận số đo cục bộ.`;
  },

  /**
   * Tiện ích: audit trực tiếp từ features + context rồi trả block prompt.
   */
  formatAuditContext(features, context = {}) {
    if (!features) return '';
    const audit = this.audit(features, context);
    return this.formatAuditSummary(audit);
  },

  _escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  _statusMeta(status) {
    if (status === 'pass') return { icon: 'fa-circle-check', cls: 'text-emerald-600 dark:text-emerald-400', label: 'Đạt' };
    if (status === 'warn') return { icon: 'fa-triangle-exclamation', cls: 'text-amber-600 dark:text-amber-400', label: 'Cảnh báo' };
    if (status === 'fail') return { icon: 'fa-circle-xmark', cls: 'text-rose-600 dark:text-rose-400', label: 'Lỗi' };
    return { icon: 'fa-circle-info', cls: 'text-slate-500 dark:text-slate-400', label: 'Thông tin' };
  },

  /**
   * Render thẻ audit cục bộ compact trong chat. Nhận audit object hoặc features.
   */
  renderAuditCard(featuresOrAudit, context = {}) {
    const audit = featuresOrAudit && Array.isArray(featuresOrAudit.checks)
      ? featuresOrAudit
      : this.audit(featuresOrAudit, context);
    if (!audit || !audit.checks || audit.checks.length === 0) return '';

    const { summary } = audit;
    const scoreColor = summary.localScore === null ? '#64748b'
      : summary.localScore >= 8 ? '#10b981'
        : summary.localScore >= 6.5 ? '#f59e0b' : '#ef4444';
    const issues = audit.checks.filter(c => c.status === 'fail' || c.status === 'warn').slice(0, 4);

    const issuesHtml = issues.length
      ? issues.map(c => {
        const meta = this._statusMeta(c.status);
        return `<li class="flex items-start gap-1.5">
          <i class="fa-solid ${meta.icon} ${meta.cls} mt-0.5 text-[10px] shrink-0"></i>
          <span class="min-w-0"><strong class="text-claudeText dark:text-claudeDarkText">${this._escapeHtml(c.title)}</strong>
          <span class="text-claudeMuted dark:text-claudeDarkMuted"> · ${this._escapeHtml(c.metric || c.evidence)}</span>
          ${c.suggestion ? `<span class="block text-[10px] opacity-80">${this._escapeHtml(c.suggestion)}</span>` : ''}</span>
        </li>`;
      }).join('')
      : `<li class="text-claudeMuted dark:text-claudeDarkMuted">Không phát hiện lỗi đo được từ telemetry cục bộ.</li>`;

    return `
    <div class="local-audit-card my-2 px-3 py-2.5 rounded-xl bg-white/70 dark:bg-[#20201D]/70 border border-claudeBorder dark:border-claudeDarkBorder shadow-xs text-[11px] max-w-xl">
      <div class="flex items-center justify-between gap-2">
        <span class="flex items-center gap-1.5 font-semibold text-claudeText dark:text-claudeDarkText text-[10px] uppercase tracking-wider">
          <i class="fa-solid fa-clipboard-check text-claudeCoral"></i>
          Audit cục bộ deterministic
        </span>
        <span class="font-mono text-[11px] font-bold" style="color:${scoreColor}">${summary.localScore === null ? 'n/a' : summary.localScore.toFixed(1) + '/10'}</span>
      </div>
      <p class="text-[10px] text-claudeMuted dark:text-claudeDarkMuted mt-1">${this._escapeHtml(summary.verdict)} · ${summary.pass} đạt · ${summary.warn} cảnh báo · ${summary.fail} lỗi</p>
      <ul class="mt-1.5 space-y-1">${issuesHtml}</ul>
      <p class="text-[9px] text-claudeMuted/80 dark:text-claudeDarkMuted/80 mt-1.5">Ground truth đo đạc cục bộ — VLM chỉ diễn giải ngữ nghĩa.</p>
    </div>`;
  }
};

if (typeof window !== 'undefined') window.LocalAuditEngine = LocalAuditEngine;
if (typeof module !== 'undefined' && module.exports) module.exports = LocalAuditEngine;
