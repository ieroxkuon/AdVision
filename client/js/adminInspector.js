/**
 * =============================================================================
 * ADVISION AI - ADMIN AGENT PIPELINE INSPECTOR (QUY TRÌNH XỬ LÝ AGENT)
 * =============================================================================
 * Chỉ hiển thị cho tài khoản Admin (imindinoteam@gmail.com) dưới dạng thẻ
 * thu gọn (mặc định đóng, bấm để mở rộng). Người dùng thường không thấy thẻ này.
 * Minh bạch hóa 5 lớp tự xây dựng bao quanh VLM API:
 *   1. Đo thị giác cục bộ (Local CV) & căn cứ
 *   2. Lập kế hoạch & Truy xuất Sổ tay (Planner + Dynamic RAG)
 *   3. Audit cục bộ độc lập (LocalAuditEngine)
 *   4. Lớp gọi API, Cache & Dự phòng (ApiService Telemetry)
 *   5. Kiểm chứng (ClaimVerifier) & Tự chủ sửa lỗi (Agent Self-Correction)
 * =============================================================================
 */

const AdminInspector = {
  _esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  },

  _badge(text, tone = 'slate') {
    const styles = {
      emerald: 'background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;',
      amber:   'background:#fffbeb;color:#b45309;border:1px solid #fde68a;',
      rose:    'background:#fff1f2;color:#be123c;border:1px solid #fecdd3;',
      blue:    'background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;',
      slate:   'background:#f8fafc;color:#475569;border:1px solid #cbd5e1;'
    };
    return `<span style="${styles[tone] || styles.slate}padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap;">${this._esc(text)}</span>`;
  },

  renderPipelineDrawer(trace = {}) {
    if (!window.AdvConfig || !AdvConfig.isAdminUser || !AdvConfig.isAdminUser()) return '';
    const img = trace.img || null;
    const features = img && img.features ? img.features : null;
    const tel = features && features.telemetry ? features.telemetry : null;
    const audit = img && img.localAudit ? img.localAudit : null;
    const rag = trace.ragMeta || null;
    const apiLog = trace.apiLog || null;
    const verify = trace.verification || (img && img.claimVerification) || null;
    const selfCorr = trace.selfCorrection || { triggered: false };

    const auditScoreText = audit && audit.localScore != null ? `Audit ${audit.localScore}/10` : 'Audit n/a';
    const ragCountText = rag && Array.isArray(rag.rules) ? `${rag.rules.length} quy chuẩn` : 'RAG 0';
    const vSum = verify && verify.summary ? verify.summary : { checked: 0, confirmed: 0, contradicted: 0 };
    const verifySummaryText = vSum.checked > 0
      ? `Kiểm chứng ${vSum.confirmed} đúng / ${vSum.contradicted} mâu thuẫn`
      : 'Chưa có claim định lượng';
    const corrBadge = selfCorr.triggered
      ? this._badge(`Agent đã tự sửa (${selfCorr.beforeContradicted}→${selfCorr.afterContradicted})`, 'blue')
      : '';

    // 1. Local CV + công thức tính rõ ràng
    let localCvHtml = '<p class="text-slate-400 italic">Chưa có dữ liệu đo ảnh ở lượt này.</p>';
    if (features && tel) {
      const colors = Array.isArray(tel.palette) ? tel.palette.map(c => `${c.hex} (${c.ratio})`).join(', ') : 'n/a';
      localCvHtml = `
        <ul class="space-y-1.5">
          <li><b>Kích thước & Tỷ lệ:</b> ${this._esc(features.dimensions || 'n/a')} (${this._esc(features.aspectRatio || 'n/a')})<br><span class="text-slate-500">Công thức: <code>w / h</code> đọc từ pixel ảnh, đối chiếu chuẩn kênh (FB 1:1/4:5, TikTok 9:16).</span></li>
          <li><b>Bảng màu 60-30-10:</b> ${this._esc(colors)}<br><span class="text-slate-500">Phương pháp: Phân cụm <b>K-Means (Học máy không giám sát)</b> gom điểm ảnh thành 3 nhóm màu chính–phụ–nhấn.</span></li>
          <li><b>Tương phản WCAG 2.1:</b> ${this._esc(tel.wcag?.contrastRatio || 'n/a')} (${tel.wcag?.wcagAA ? 'Đạt AA' : 'Chưa đạt'})<br><span class="text-slate-500">Công thức W3C: <code>(L_sáng + 0.05) / (L_tối + 0.05)</code> với độ chói <code>L = 0.2126R + 0.7152G + 0.7222B</code> (ngưỡng đạt ≥ 4.5:1).</span></li>
          <li><b>Mật độ chữ (Sobel 10×10):</b> ${this._esc(tel.textDensity?.estimatedTextPercent || 'n/a')}<br><span class="text-slate-500">Công thức: Chia ảnh thành 100 ô (10×10), đếm % ô có biên cạnh Sobel mạnh vượt ngưỡng để đối chiếu luật tối đa 20% chữ (Meta/Google Ads).</span></li>
          <li><b>Tâm thu hút (Saliency 1/3):</b> ${this._esc(tel.saliency?.dominantZone || 'n/a')} (${tel.saliency?.followsRuleOfThirds ? 'Khớp 1/3' : 'Lệch 1/3'})<br><span class="text-slate-500">Phương pháp: Chia lưới 12×12, tính điểm nổi bật (độ lệch màu nền + mật độ chi tiết) để kiểm tra Quy tắc 1/3.</span></li>
        </ul>`;
    }

    // 2. Planner & RAG
    let ragHtml = '<p class="text-slate-400 italic">Không kích hoạt truy xuất quy chuẩn ở lượt này.</p>';
    if (rag && Array.isArray(rag.rules) && rag.rules.length) {
      ragHtml = `
        <p class="mb-1 text-[10px] text-slate-500">Mục tiêu/Kênh: <b>${this._esc(rag.platform || 'Chưa rõ')}</b> · Truy xuất Top ${rag.rules.length}/${rag.totalRules || 34} quy chuẩn từ Sổ tay:</p>
        <ul class="space-y-1">
          ${rag.rules.map(r => `<li><b>[${this._esc(r.rule_id)}]</b> ${this._esc(r.title)} <span class="text-slate-500">(Ngưỡng: ${this._esc(r.threshold)})</span></li>`).join('')}
        </ul>`;
    }

    // 3. Local Audit Engine + công thức tính điểm minh bạch
    let auditHtml = '<p class="text-slate-400 italic">Chưa chạy Audit cục bộ.</p>';
    if (audit && Array.isArray(audit.checks)) {
      const sevW = (s) => s === 'critical' ? 3 : s === 'moderate' ? 2 : 1;
      const stVal = (st) => st === 'pass' ? 1 : st === 'warn' ? 0.35 : st === 'fail' ? 0.1 : null;
      const scored = audit.checks.filter(c => stVal(c.status) !== null);
      let wSum = 0, wTot = 0;
      scored.forEach(c => { const w = sevW(c.severity); wSum += stVal(c.status) * w; wTot += w; });
      const important = audit.checks.filter(c => c.status !== 'info');
      auditHtml = `
        <p class="mb-1">Điểm sẵn sàng cục bộ (độc lập với API): <b>${this._esc(audit.localScore)}/10</b></p>
        <p class="mb-1.5 text-[10px] text-slate-500">Công thức: <code>Điểm = (Tổng(Trọng số × Hệ số đạt) / Tổng Trọng số) × 10</code> · Trọng số: critical=3, moderate=2, suggestion=1 · Hệ số: pass=1.0, warn=0.35, fail=0.1${wTot > 0 ? ` → <b>(${wSum.toFixed(2)} / ${wTot}) × 10 = ${this._esc(audit.localScore)}</b>` : ''}</p>
        <ul class="space-y-1">
          ${important.map(c => {
            const tone = c.status === 'pass' ? 'emerald' : c.status === 'warn' ? 'amber' : 'rose';
            const w = sevW(c.severity);
            const v = stVal(c.status);
            const contrib = v !== null ? ` [trọng số ${w} × hệ số ${v} = ${(w * v).toFixed(2)}]` : '';
            return `<li class="flex items-start gap-1.5">${this._badge(c.status.toUpperCase(), tone)}<span><b>${this._esc(c.title)}:</b> ${this._esc(c.evidence)}<span class="text-slate-400">${this._esc(contrib)}</span></span></li>`;
          }).join('')}
        </ul>`;
    }

    // 4. API Telemetry + Local Trained Model (nếu có)
    const localModel = img && img.localModelResult ? img.localModelResult : null;
    let apiHtml = '<p class="text-slate-400 italic">Không ghi nhận log gọi API ở lượt này.</p>';
    if (apiLog || localModel) {
      const parts = [];
      if (localModel) {
        const clfInfo = localModel.classification
          ? ` · CNN: <b>${this._esc(localModel.classification.labelVi)}</b> (${Math.round((localModel.classification.confidence || 0) * 100)}%)`
          : '';
        parts.push(`<p>${this._esc(localModel.model || 'Local AI')}: ${this._badge(`${localModel.latencyMs || 0}ms`, 'emerald')} · <b>${localModel.logoCount || 0} logo</b>, <b>${localModel.underlayCount || 0} underlay</b>, chữ: <b>${localModel.textPercent}%</b>${clfInfo}</p>`);
      }
      if (apiLog) {
        parts.push(`<p>Cloud VLM API: <b>${this._esc(apiLog.provider || 'gemini')}</b> · Model: <b>${this._esc(apiLog.model || 'n/a')}</b> · ${apiLog.cacheHit ? this._badge('CACHE HIT (0ms / 0 token)', 'emerald') : this._badge(`API CALL (${apiLog.latencyMs || 0}ms)`, 'blue')}</p>`);
      }
      apiHtml = parts.join('');
    }

    // 5. ClaimVerifier & Self-Correction
    let verifyHtml = '<p class="text-slate-400 italic">Không có nhận định định lượng cần đối chiếu ở lượt này.</p>';
    if (verify && Array.isArray(verify.claims) && verify.claims.length) {
      verifyHtml = `
        <ul class="space-y-1.5">
          ${verify.claims.map(c => {
            const tone = c.verdict === 'confirmed' ? 'emerald' : c.verdict === 'contradicted' ? 'rose' : 'slate';
            const lbl = c.verdict === 'confirmed' ? 'KHỚP SỐ ĐO' : c.verdict === 'contradicted' ? 'MÂU THUẪN' : 'KHÔNG ĐO ĐƯỢC';
            return `<li class="p-1.5 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div class="flex items-center justify-between gap-2 mb-0.5">
                <span class="font-semibold">${this._esc(c.metric)}</span>
                ${this._badge(lbl, tone)}
              </div>
              <div><b>API nói:</b> “${this._esc(c.sentence)}”</div>
              <div class="text-slate-600 dark:text-slate-300"><b>Thực tế đo & Sổ tay:</b> ${this._esc(c.detail)}</div>
            </li>`;
          }).join('')}
        </ul>`;
    }

    const selfCorrHtml = selfCorr.triggered ? `
      <div class="mt-2 p-2 rounded bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
        <p class="font-bold text-blue-800 dark:text-blue-200">🤖 Hành động tự chủ của Agent (Self-Correction)</p>
        <p class="mt-0.5">Phát hiện <b>${selfCorr.beforeContradicted}</b> nhận định mâu thuẫn với số đo thật → Agent đã tự động gửi lại số đo & quy chuẩn yêu cầu VLM hiệu chỉnh (còn <b>${selfCorr.afterContradicted}</b> mâu thuẫn sau khi sửa) trước khi hiển thị kết quả cuối.</p>
      </div>` : '';

    return `
      <details class="admin-pipeline-drawer my-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-[#1e1e1b]/80 text-[11px] text-slate-700 dark:text-slate-200 max-w-2xl">
        <summary class="cursor-pointer select-none px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-medium hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl">
          <span class="flex items-center gap-1.5">
            <i class="fa-solid fa-shield-halved text-claudeCoral"></i>
            <b>Quy trình xử lý Agent (Admin)</b>
            <span class="text-slate-500">· ${this._esc(auditScoreText)} · ${this._esc(ragCountText)} · ${this._esc(verifySummaryText)}</span>
          </span>
          <span class="flex items-center gap-1.5">${corrBadge}<span class="text-[10px] text-slate-400">Bấm mở chi tiết ▾</span></span>
        </summary>
        <div class="px-3 pb-3 pt-1 space-y-2.5 border-t border-slate-200 dark:border-slate-700">
          <div><p class="font-bold uppercase text-[10px] text-slate-500 mb-1">1. Đo thị giác cục bộ (Local CV — 0 token)</p>${localCvHtml}</div>
          <div><p class="font-bold uppercase text-[10px] text-slate-500 mb-1">2. Agent Planner & Sổ tay Quy chuẩn (Dynamic RAG)</p>${ragHtml}</div>
          <div><p class="font-bold uppercase text-[10px] text-slate-500 mb-1">3. Audit cục bộ độc lập (LocalAuditEngine)</p>${auditHtml}</div>
          <div><p class="font-bold uppercase text-[10px] text-slate-500 mb-1">4. Lớp gọi API & Bộ nhớ đệm (Adapter)</p>${apiHtml}</div>
          <div><p class="font-bold uppercase text-[10px] text-slate-500 mb-1">5. Double-Check: API nói vs Số đo & Sổ tay (ClaimVerifier)</p>${verifyHtml}${selfCorrHtml}</div>
        </div>
      </details>`;
  }
};

if (typeof window !== 'undefined') window.AdminInspector = AdminInspector;
if (typeof module !== 'undefined' && module.exports) module.exports = AdminInspector;
