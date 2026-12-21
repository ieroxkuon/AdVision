/**
 * =============================================================================
 * ADVISION AI - DỊCH VỤ QUẢN LÝ QUY CHUẨN THIẾT KẾ (RULES SERVICE)
 * =============================================================================
 * Đảm nhiệm nạp, tra cứu và hiển thị bộ quy chuẩn thẩm định thị giác
 * nhiều tầng (principle → metric → checklist → anti-pattern → ví dụ
 * → audit hint → remediation → nguồn trích dẫn).
 * Single Source of Truth: data/design_rules.json -> client/js/designRulesData.js
 * (sinh bởi scripts/export_design_rules_js.py). Trích xuất từ 16 tài liệu
 * nghiên cứu chuyên ngành đồ họa & quảng cáo số.
 * =============================================================================
 */

const RulesService = {
  // Danh mục phân loại và màu sắc đại diện (Tailwind style)
  CATEGORIES: {
    layout_composition: {
      label: "Bố cục & Lưới",
      color: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
    },
    color_contrast: {
      label: "Màu sắc & Tương phản",
      color: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
    },
    typography: {
      label: "Kiểu chữ & Phân cấp",
      color: "bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300"
    },
    cta_optimization: {
      label: "Nút Kêu gọi CTA",
      color: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"
    },
    branding: {
      label: "Thương hiệu & Logo",
      color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
    },
    visual_assets: {
      label: "Hình ảnh & Đồ họa",
      color: "bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300"
    }
  },

  // Bộ quy chuẩn thẩm định (nạp động từ window.DESIGN_RULES_DATA)
  _rulesCache: null,
  _aliasIndex: null,

  /**
   * Nạp rules từ DESIGN_RULES_DATA (được sinh từ data/design_rules.json).
   * Đọc lazy để chịu được thứ tự load script.
   */
  _loadRules() {
    if (this._rulesCache) return this._rulesCache;
    const data = (typeof window !== 'undefined' && window.DESIGN_RULES_DATA) || null;
    const rules = (data && Array.isArray(data.rules)) ? data.rules : [];
    this._rulesCache = rules;

    const aliasIndex = {};
    rules.forEach(r => {
      (r.aliases || []).forEach(a => { aliasIndex[a] = r.rule_id; });
    });
    this._aliasIndex = aliasIndex;
    return rules;
  },

  /** Quy tắc getter để mọi consumer đọc rules.length / duyệt rules. */
  get rules() {
    return this._loadRules();
  },

  _canonicalId(ruleId) {
    return (this._aliasIndex && this._aliasIndex[ruleId]) || ruleId;
  },

  // Lấy toàn bộ danh sách quy tắc
  getAllRules() {
    return this.rules;
  },

  // Lấy danh sách quy tắc theo danh mục
  getRulesByCategory(category) {
    return this.rules.filter(r => r.category === category);
  },

  // Lấy chi tiết quy tắc theo ID (hỗ trợ cả alias rule_id cũ)
  getRuleById(ruleId) {
    const canonical = this._canonicalId(ruleId);
    return this.rules.find(r => r.rule_id === canonical);
  },

  // ===========================================================================
  // PHẦN 4: AGENT PLANNER & DYNAMIC RAG RETRIEVAL (TỰ ĐỘNG ĐIỀU PHỐI TRI THỨC)
  // ===========================================================================

  /**
   * Bộ lập kế hoạch (Agent Planner): Phân tích dữ liệu đo đạc cục bộ + ngữ cảnh
   * để tự động quyết định chiến lược thẩm định & danh sách quy chuẩn cần ưu tiên.
   */
  planAnalysis(context = {}) {
    const { features = null, userQuery = '', platform = '', campaignGoal = '' } = context;
    const tasks = ['Visual_Telemetry_Extraction'];
    const priorityCategories = new Set();
    const queryLower = (userQuery || '').toLowerCase();

    const telemetry = features && features.telemetry ? features.telemetry : null;

    // 1. Dựa vào chỉ số WCAG cục bộ
    if (telemetry && telemetry.wcag && !telemetry.wcag.passed) {
      tasks.push('WCAG_Contrast_Repair_Audit');
      priorityCategories.add('color_contrast');
      priorityCategories.add('cta_optimization');
    }

    // 2. Dựa vào mật độ chữ (Meta 20% Text Rule)
    if (telemetry && telemetry.textDensity && !telemetry.textDensity.passed) {
      tasks.push('Text_Density_Declutter_Audit');
      priorityCategories.add('typography');
      priorityCategories.add('branding');
    }

    // 2B. Dựa vào bản đồ điểm nhìn Saliency & Quy tắc 1/3
    if (telemetry && telemetry.saliency) {
      tasks.push('Saliency_Focal_Zone_Check');
      if (!telemetry.saliency.ruleOfThirdsAligned) {
        tasks.push('RuleOfThirds_Realignment_Audit');
        priorityCategories.add('layout_composition');
      }
    }

    // 3. Dựa vào tỷ lệ khung hình & Kênh phân phối
    const ratioKey = features ? features.ratioKey : '';
    const platLower = (platform || '').toLowerCase();
    if (ratioKey === '9:16' || platLower.includes('tiktok') || platLower.includes('story') || platLower.includes('reels')) {
      tasks.push('Vertical_SafeZone_9_16_Check');
      priorityCategories.add('layout_composition');
    } else if (ratioKey === '1:1' || platLower.includes('feed')) {
      tasks.push('Feed_3x3_Focal_Check');
      priorityCategories.add('layout_composition');
    }

    // 4. Dựa vào mục tiêu chiến dịch
    if (campaignGoal === 'sales' || queryLower.includes('cta') || queryLower.includes('nút') || queryLower.includes('bấm mua')) {
      tasks.push('CTA_Conversion_Isolation_Check');
      priorityCategories.add('cta_optimization');
    } else if (campaignGoal === 'branding' || queryLower.includes('logo') || queryLower.includes('thương hiệu')) {
      tasks.push('Brand_Identity_Consistency_Check');
      priorityCategories.add('branding');
    }

    // 5. Dựa vào ý định câu hỏi cụ thể của người dùng
    if (/(màu|tương phản|sáng|tối|chìm|hex)/i.test(queryLower)) priorityCategories.add('color_contrast');
    if (/(chữ|font|tiêu đề|dòng|typography|đọc)/i.test(queryLower)) priorityCategories.add('typography');
    if (/(bố cục|lưới|sắp xếp|khoảng thở|rối|chật)/i.test(queryLower)) priorityCategories.add('layout_composition');

    if (priorityCategories.size === 0) {
      priorityCategories.add('layout_composition');
      priorityCategories.add('cta_optimization');
      priorityCategories.add('color_contrast');
    }

    return {
      tasks,
      priorityCategories: Array.from(priorityCategories),
      wcagAlert: !!(telemetry && telemetry.wcag && !telemetry.wcag.passed),
      textDensityAlert: !!(telemetry && telemetry.textDensity && !telemetry.textDensity.passed)
    };
  },

  /**
   * Cơ chế RAG (Retrieval-Augmented Generation): Chấm điểm độ liên quan và truy xuất
   * Top-K quy chuẩn thiết kế phù hợp nhất trong kho quy chuẩn thay vì nhồi nhét toàn bộ.
   */
  retrieveRelevantRules(context = {}, topK = 5) {
    const plan = context.plan || this.planAnalysis(context);
    const queryLower = (context.userQuery || '').toLowerCase();
    const keywords = queryLower.split(/\s+/).filter(w => w.length >= 2);

    const scored = this.rules.map(rule => {
      let score = rule.severity === 'critical' ? 2 : 1;

      // Cộng điểm nếu thuộc nhóm ưu tiên từ Agent Planner
      if (plan.priorityCategories.includes(rule.category)) {
        score += 4;
      }

      // Cộng điểm ngữ nghĩa trực tiếp theo telemetry lỗi vật lý
      if (plan.wcagAlert && (rule.rule_id.includes('contrast') || rule.rule_id === 'cta_figure_ground_isolation' || rule.rule_id === 'color_equilibrium_simultaneous_contrast')) {
        score += 5;
      }
      if (plan.textDensityAlert && ['img_negative_space_product', 'typo_leading_ratio', 'typo_font_size_hierarchy', 'typo_line_length_measure', 'layout_gestalt_grouping_proximity'].includes(rule.rule_id)) {
        score += 5;
      }

      // Khớp từ khóa câu hỏi người dùng (BM25-lite keyword matching)
      const haystack = `${rule.title} ${rule.principle || ''} ${rule.description} ${rule.category}`.toLowerCase();
      for (const kw of keywords) {
        if (haystack.includes(kw)) score += 1.5;
      }

      return { rule, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK).map(item => item.rule);
  },

  /**
   * Tạo khối ngữ cảnh RAG gọn nhẹ để nhúng động vào Prompt của VLM.
   */
  buildRagContext(context = {}, topK = 4) {
    const plan = this.planAnalysis(context);
    const topRules = this.retrieveRelevantRules({ ...context, plan }, topK);
    const rulesText = topRules
      .map((r, i) => `${i + 1}. [${(r.severity || 'moderate').toUpperCase()}] ${r.title} (Ngưỡng: ${r.threshold})${r.principle ? ' — ' + r.principle : ''} ${r.description}`)
      .join('\n');

    return `[AGENT PLANNER & DYNAMIC RAG RULES]:
- Tác vụ kích hoạt: ${plan.tasks.join(', ')}
- Quy chuẩn thiết kế truy xuất riêng cho ảnh/câu hỏi này (Top ${topRules.length}/${this.rules.length}):
${rulesText}
(Lưu ý: Áp dụng trực tiếp các ngưỡng kỹ thuật trên vào lời khuyên thực chiến trên Canva/Photoshop; không trích dẫn máy móc tên sách hay tên học thuyết.)`;
  },

  // Render HTML danh sách quy tắc nhiều tầng cho Modal
  renderToHtml() {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const sevBadge = (sev) => {
      if (sev === 'critical') return '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">CRITICAL</span>';
      if (sev === 'suggestion') return '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">GỢI Ý</span>';
      return '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">MODERATE</span>';
    };
    const listBlock = (title, items, iconCls) => {
      if (!Array.isArray(items) || items.length === 0) return '';
      return `<div class="mt-1.5">
        <p class="text-[9px] font-bold uppercase tracking-wider text-slate-400">${title}</p>
        <ul class="mt-0.5 space-y-0.5">${items.map(it => `<li class="text-[10px] text-slate-500 dark:text-slate-400 flex gap-1"><i class="fa-solid ${iconCls} mt-0.5 text-[8px] shrink-0 opacity-60"></i><span>${esc(it)}</span></li>`).join('')}</ul>
      </div>`;
    };

    return this.rules.map((rule, idx) => {
      const cat = this.CATEGORIES[rule.category] || { label: rule.category, color: "bg-slate-100 text-slate-700" };
      const auditIds = (rule.audit_hints && rule.audit_hints.local_audit_check_ids) || [];
      const examples = Array.isArray(rule.examples) ? rule.examples : [];
      const exampleHtml = examples.slice(0, 1).map(ex => `
        <div class="mt-1.5 text-[10px] text-slate-500 dark:text-slate-400">
          <span class="font-semibold text-slate-400">VD (${esc(ex.context)}):</span>
          <span class="text-emerald-700 dark:text-emerald-400"> ✓ ${esc(ex.good)}</span><br/>
          <span class="text-rose-600/80 dark:text-rose-400/80"> ✗ ${esc(ex.bad)}</span>
        </div>`).join('');

      return `
        <div class="p-3 bg-slate-50/80 dark:bg-slate-800/40 rounded-xl border border-slate-200/60 dark:border-borderDark hover:border-slate-300 transition-all">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-bold text-slate-400">#${String(idx + 1).padStart(2, '0')}</span>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${cat.color}">${cat.label}</span>
              ${sevBadge(rule.severity)}
              ${auditIds.length ? `<span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300" title="Local audit check liên kết">audit:${auditIds.length}</span>` : ''}
            </div>
            <span class="text-[10px] font-mono text-slate-500 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">${esc(rule.threshold)}</span>
          </div>
          <p class="font-semibold text-slate-900 dark:text-white text-xs mb-0.5">${esc(rule.title)}</p>
          ${rule.principle ? `<p class="text-[10px] italic text-slate-500 dark:text-slate-400 mb-1">${esc(rule.principle)}</p>` : ''}
          <p class="text-slate-500 dark:text-slate-400 leading-relaxed text-[11px]">${esc(rule.description)}</p>
          ${listBlock('Checklist đạt chuẩn', rule.checklist, 'fa-circle-check')}
          ${listBlock('Anti-pattern cần tránh', rule.anti_patterns, 'fa-triangle-exclamation')}
          ${exampleHtml}
          ${rule.remediation ? `<p class="mt-1.5 text-[10px] text-slate-500 dark:text-slate-400"><span class="font-semibold text-slate-400">Cách khắc phục:</span> ${esc(rule.remediation)}</p>` : ''}
          <div class="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 pt-1.5 mt-1.5 border-t border-slate-200/40 dark:border-slate-700/40">
            <i class="fa-regular fa-bookmark text-slate-400"></i>
            <span class="font-medium truncate">${esc(rule.source_book)} (${esc(rule.source_location)})</span>
          </div>
        </div>
      `;
    }).join('');
  }
};

window.RulesService = RulesService;
