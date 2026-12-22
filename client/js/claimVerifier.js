/**
 * =============================================================================
 * ADVISION AI - CLAIM VERIFICATION LAYER (TẦNG KIỂM CHỨNG NHẬN XÉT SAU PHẢN HỒI)
 * =============================================================================
 * ĐÓNG GÓP KỸ THUẬT ĐỘC LẬP — can thiệp ở ĐẦU RA của VLM:
 * 1. Quét câu trả lời của VLM, trích các khẳng định về đại lượng ĐO ĐƯỢC
 *    (tương phản màu, mật độ chữ, tỷ lệ khung hình, điểm nhấn 1/3, độ sáng).
 * 2. Đối chiếu từng khẳng định với telemetry đo thực tế từ ImageFeatureExtractor.
 * 3. Phân loại: confirmed (khớp số đo) / contradicted (mâu thuẫn số đo) /
 *    unverifiable (đại lượng không đo được — KHÔNG kết luận, tránh false positive).
 *
 * Nguyên tắc: verifier chỉ kiểm claim định lượng; claim ngữ nghĩa
 * ("thông điệp yếu", "font nhỏ") không đo được nên không bị phán xét.
 * =============================================================================
 */

const ClaimVerifier = {
  _escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  _parseRatio(contrastRatio) {
    const n = parseFloat(String(contrastRatio || '').replace(/:1$/, ''));
    return Number.isFinite(n) ? n : null;
  },

  _parseBrightness(env) {
    const m = String((env && env.brightness) || '').match(/(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  },

  _expectedRatioKeys(platform = '') {
    const p = (platform || '').toLowerCase();
    if (/tiktok|story|reels|9:16/.test(p)) return ['9:16'];
    if (/facebook|instagram|feed|fb|ig\b/.test(p)) return ['1:1', '4:5'];
    if (/web|banner|landing|ecommerce|shopee|lazada|16:9|1\.91:1/.test(p)) return ['16:9', '1.91:1'];
    return null;
  },

  _splitSentences(text) {
    return String(text || '')
      .split(/\n+|(?<=[.!?…:])\s+/)
      .map(s => s.trim())
      .filter(s => s.length >= 8);
  },

  /**
   * Trích claim đo được từ một câu. Mỗi metric có cặp pattern âm/dương.
   * Trả về { metric, polarity } hoặc null.
   */
  _extractClaim(sentence) {
    const NEG = {
      contrast: /khó đọc|chìm|mờ|tương phản (kém|yếu|thấp|chưa|không)|contrast (poor|low|weak|bad)|legibility|wcag|chữ.{0,12}(khó đọc|chìm|mờ)|nút.{0,12}(chìm|lẫn|khó thấy)|cta.{0,12}(chìm|khó thấy|lẫn)/i,
      textDensity: /nhiều chữ|quá nhiều chữ|chữ.{0,15}(nhiều|dày|rối|chật|nhiễu)|mật độ chữ|text density|lượng chữ|rối mắt|chật chữ|nhiễu chữ|quá tải chữ/i,
      aspectRatio: /tỷ lệ khung hình|khung hình.{0,20}(sai|lệch|không phù hợp|bị crop|bị cắt)|bị crop|bị cắt chữ|safe zone|vùng an toàn.{0,20}(vi phạm|lỗi|sai)|sai tỷ lệ|không đúng tỷ lệ/i,
      saliency: /điểm nhấn.{0,20}(lệch|sai|không rõ|mờ)|quy tắc 1\/3.{0,20}(vi phạm|sai|lệch)|rule of thirds.{0,20}(violat|wrong|off)|tâm thu hút.{0,15}(lệch|sai|không rõ)|dead center|chính giữa.{0,15}(không chủ đích|chết)/i,
      brightness: /quá tối|tối quá|tối đen|thiếu sáng|quá sáng|sáng chói|cháy sáng|bị tối|bị sáng|hơi tối|hơi sáng|underexposed|overexposed/i
    };
    const POS = {
      contrast: /tương phản (tốt|cao|đạt|rõ|mạnh)|dễ đọc|contrast (good|high|strong|clear)|đạt chuẩn|legibility|wcag|rõ ràng.{0,10}(chữ|nút|cta)/i,
      textDensity: /ít chữ|thoáng|gọn gàng|ít text|negative space|khoảng thở|thưa thớt|dễ đọc.{0,10}(vì )?ít/i,
      aspectRatio: /tỷ lệ khung hình.{0,20}(đúng|phù hợp|chuẩn|tối ưu)|đúng tỷ lệ|phù hợp.{0,10}(kênh|nền tảng|facebook|tiktok|instagram)|safe zone.{0,15}(đúng|an toàn|tốt)/i,
      saliency: /điểm nhấn.{0,20}(rõ|đúng|cân bằng|nổi bật|thu hút)|quy tắc 1\/3.{0,20}(đúng|chuẩn|tốt)|rule of thirds.{0,20}(good|correct|well)|tâm thu hút.{0,15}(rõ|đúng|cân)/i,
      brightness: /độ sáng.{0,15}(tốt|cân bằng|phù hợp)|ánh sáng.{0,15}(tốt|đẹp|cân)/i
    };

    for (const metric of Object.keys(NEG)) {
      const isNeg = NEG[metric].test(sentence);
      const isPos = POS[metric].test(sentence);
      if (isNeg && !isPos) return { metric, polarity: 'negative' };
      if (isPos && !isNeg) return { metric, polarity: 'positive' };
    }
    return null;
  },

  /**
   * Đối chiếu một claim với giá trị đo thực tế.
   * @returns {{verdict:'confirmed'|'contradicted'|'unverifiable', measured:String, detail:String}}
   */
  _verify(claim, features, context) {
    const t = features && features.telemetry ? features.telemetry : null;
    const none = { verdict: 'unverifiable', measured: 'n/a', detail: 'Không đủ dữ liệu đo cho đại lượng này.' };
    if (!t) return none;

    switch (claim.metric) {
      case 'contrast': {
        const ratio = this._parseRatio(t.wcag && t.wcag.contrastRatio);
        if (ratio === null) return none;
        // Lưu ý: contrastRatio là proxy palette (màu chủ đạo vs màu tương phản cao nhất),
        // KHÔNG phải đo tương phản chữ-trên-nền thật -> verdict mang tính gợi ý đối chiếu.
        const measured = `${ratio.toFixed(1)}:1 (proxy)`;
        // Proxy này đo tương phản MÀU ĐIỂM NHẤN vs MÀU NỀN — không đo được
        // tương phản chữ-trên-nền thật. Claim riêng về độ đọc của chữ/tiêu đề
        // không đủ căn cứ đối chiếu -> unverifiable (tránh false "mâu thuẫn").
        const s = claim._sentence || '';
        const aboutText = /chữ|text|tiêu đề|headline|font|dễ đọc|khó đọc|legibility/i.test(s);
        const aboutAccent = /nút|cta|điểm nhấn|màu nhấn|nổi bật|accent/i.test(s);
        if (aboutText && !aboutAccent) {
          return { verdict: 'unverifiable', measured, detail: 'Số đo là proxy palette (điểm nhấn/nền), không đo tương phản chữ-trên-nền — không đủ căn cứ phán xét claim này.' };
        }
        if (claim.polarity === 'negative') {
          // Claim "tương phản kém" — bị bác nếu số đo đạt >= 4.5
          return ratio >= 4.5
            ? { verdict: 'contradicted', measured, detail: `VLM nhận xét tương phản kém nhưng số đo đạt ${measured} (chuẩn WCAG AA).` }
            : { verdict: 'confirmed', measured, detail: `Số đo ${measured} thấp hơn chuẩn 4.5:1 — claim có căn cứ.` };
        }
        // Claim "tương phản tốt/đạt" — bị bác nếu < 3.0
        return ratio < 3.0
          ? { verdict: 'contradicted', measured, detail: `VLM khen tương phản nhưng số đo chỉ ${measured} (< 3.0:1).` }
          : { verdict: 'confirmed', measured, detail: `Số đo ${measured} ủng hộ nhận xét tích cực.` };
      }
      case 'textDensity': {
        const pct = t.textDensity && t.textDensity.estimatedPercent;
        if (!Number.isFinite(pct)) return none;
        const measured = `~${pct}%`;
        if (claim.polarity === 'negative') {
          return pct < 15
            ? { verdict: 'contradicted', measured, detail: `VLM nói nhiều chữ/rối nhưng mật độ đo chỉ ${measured} (vùng an toàn).` }
            : { verdict: 'confirmed', measured, detail: `Mật độ ${measured} xác nhận nhận xét về mật độ chữ.` };
        }
        return pct > 28
          ? { verdict: 'contradicted', measured, detail: `VLM khen sự thoáng nhưng mật độ đo ${measured} (> 20% Meta rule).` }
          : { verdict: 'confirmed', measured, detail: `Mật độ ${measured} ủng hộ nhận xét.` };
      }
      case 'aspectRatio': {
        const ratioKey = features.ratioKey || '';
        const expected = this._expectedRatioKeys(context.platform || '');
        if (!ratioKey || !expected) return none;
        const matches = expected.includes(ratioKey);
        const measured = `${ratioKey} (kênh kỳ vọng: ${expected.join('/')})`;
        if (claim.polarity === 'negative') {
          return matches
            ? { verdict: 'contradicted', measured, detail: `VLM nói sai tỷ lệ/crop nhưng ảnh ${ratioKey} đúng chuẩn kênh.` }
            : { verdict: 'confirmed', measured, detail: `Ảnh ${ratioKey} lệch chuẩn kênh — claim có căn cứ.` };
        }
        return !matches
          ? { verdict: 'contradicted', measured, detail: `VLM khen tỷ lệ nhưng ảnh ${ratioKey} chưa khớp kênh ${context.platform || ''}.` }
          : { verdict: 'confirmed', measured, detail: `Tỷ lệ ${ratioKey} khớp kênh — claim có căn cứ.` };
      }
      case 'saliency': {
        const sal = t.saliency;
        if (!sal || sal.ruleOfThirdsAligned === undefined) return none;
        const aligned = sal.ruleOfThirdsAligned === true;
        const measured = `focal ${sal.focalX}%,${sal.focalY}% — ${aligned ? 'đúng vùng 1/3' : 'lệch vùng 1/3'}`;
        if (claim.polarity === 'negative') {
          return aligned
            ? { verdict: 'contradicted', measured, detail: `VLM nói điểm nhấn lệch nhưng đo thực tế ${measured}.` }
            : { verdict: 'confirmed', measured, detail: `Điểm nhấn ${measured} — claim có căn cứ (heuristic).` };
        }
        return !aligned
          ? { verdict: 'contradicted', measured, detail: `VLM khen bố cục điểm nhấn nhưng đo ${measured}.` }
          : { verdict: 'confirmed', measured, detail: `Điểm nhấn ${measured} — claim có căn cứ (heuristic).` };
      }
      case 'brightness': {
        const b = this._parseBrightness(t.environment);
        if (b === null) return none;
        const measured = `${b}/255`;
        const isDarkClaim = /tối|thiếu sáng|underexposed/i.test(claim._sentence || '');
        const isBrightClaim = /sáng|cháy|overexposed/i.test(claim._sentence || '');
        if (isDarkClaim) {
          return b > 140
            ? { verdict: 'contradicted', measured, detail: `VLM nói ảnh tối nhưng độ sáng đo ${measured} (không tối).` }
            : { verdict: 'confirmed', measured, detail: `Độ sáng ${measured} ủng hộ nhận xét ảnh tối.` };
        }
        if (isBrightClaim) {
          return b < 110
            ? { verdict: 'contradicted', measured, detail: `VLM nói ảnh chói/sáng nhưng độ sáng đo chỉ ${measured}.` }
            : { verdict: 'confirmed', measured, detail: `Độ sáng ${measured} ủng hộ nhận xét ảnh sáng.` };
        }
        return none;
      }
    }
    return none;
  },

  /**
   * Kiểm chứng toàn bộ response của VLM đối chiếu features.telemetry.
   * @param {string} responseText - văn bản VLM trả về
   * @param {Object} features - output ImageFeatureExtractor.extractFeatures()
   * @param {Object} context - { platform, campaignGoal }
   */
  verify(responseText, features, context = {}) {
    const sentences = this._splitSentences(responseText);
    const claims = [];
    const seen = new Set();

    for (const sentence of sentences) {
      const claim = this._extractClaim(sentence);
      if (!claim) continue;
      const key = claim.metric + '|' + claim.polarity + '|' + sentence.slice(0, 40);
      if (seen.has(key)) continue;
      seen.add(key);
      const result = this._verify({ ...claim, _sentence: sentence }, features, context);
      claims.push({
        metric: claim.metric,
        polarity: claim.polarity,
        sentence: sentence.slice(0, 220),
        ...result
      });
    }

    const summary = {
      checked: claims.length,
      confirmed: claims.filter(c => c.verdict === 'confirmed').length,
      contradicted: claims.filter(c => c.verdict === 'contradicted').length,
      unverifiable: claims.filter(c => c.verdict === 'unverifiable').length
    };
    const trustLabel = summary.checked === 0
      ? 'Không có claim định lượng để kiểm chứng'
      : summary.contradicted === 0
        ? 'Nhất quán với số đo cục bộ'
        : summary.contradicted <= 2
          ? 'Có ít mâu thuẫn với số đo — nên đối chiếu lại'
          : 'Nhiều mâu thuẫn với số đo — cần kiểm tra kỹ';

    return {
      generatedAt: new Date().toISOString(),
      claims,
      summary: { ...summary, trustLabel },
      verifierVersion: 'claim-verify-v1'
    };
  },

  /**
   * Render thẻ kiểm chứng claim trong chat.
   */
  renderVerificationCard(result) {
    if (!result || !Array.isArray(result.claims) || result.claims.length === 0) return '';
    const { summary } = result;
    const contradicted = result.claims.filter(c => c.verdict === 'contradicted').slice(0, 4);
    const confirmedCount = summary.confirmed;

    const contradictedHtml = contradicted.length
      ? contradicted.map(c => `
        <li class="flex items-start gap-1.5">
          <i class="fa-solid fa-circle-xmark text-rose-500 mt-0.5 text-[10px] shrink-0"></i>
          <span class="min-w-0">
            <span class="text-claudeMuted dark:text-claudeDarkMuted">${this._escapeHtml(c.metric)}</span>
            <span class="block text-[10px]">${this._escapeHtml(c.detail)}</span>
            <span class="block text-[9px] opacity-70 italic">“${this._escapeHtml(c.sentence.slice(0, 90))}${c.sentence.length > 90 ? '…' : ''}”</span>
          </span>
        </li>`).join('')
      : '';

    const trustColor = summary.contradicted === 0 ? '#10b981' : summary.contradicted <= 2 ? '#f59e0b' : '#ef4444';

    return `
    <div class="claim-verify-card my-2 px-3 py-2.5 rounded-xl bg-white/70 dark:bg-[#20201D]/70 border border-claudeBorder dark:border-claudeDarkBorder shadow-xs text-[11px] max-w-xl">
      <div class="flex items-center justify-between gap-2">
        <span class="flex items-center gap-1.5 font-semibold text-claudeText dark:text-claudeDarkText text-[10px] uppercase tracking-wider">
          <i class="fa-solid fa-shield-halved text-claudeCoral"></i>
          Kiểm chứng nhận xét vs số đo
        </span>
        <span class="text-[10px] font-bold" style="color:${trustColor}">${this._escapeHtml(summary.trustLabel)}</span>
      </div>
      <p class="text-[10px] text-claudeMuted dark:text-claudeDarkMuted mt-1">
        ${summary.checked} claim định lượng · ${confirmedCount} khớp số đo · ${summary.contradicted} mâu thuẫn · ${summary.unverifiable} không đo được
      </p>
      ${contradictedHtml ? `<ul class="mt-1.5 space-y-1">${contradictedHtml}</ul>` : ''}
      <p class="text-[9px] text-claudeMuted/80 dark:text-claudeDarkMuted/80 mt-1.5">Verifier chỉ đối chiếu claim về đại lượng đo được; nhận xét ngữ nghĩa không bị phán xét.</p>
    </div>`;
  }
};

if (typeof window !== 'undefined') window.ClaimVerifier = ClaimVerifier;
if (typeof module !== 'undefined' && module.exports) module.exports = ClaimVerifier;
