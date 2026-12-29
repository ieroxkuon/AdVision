// Image references stay in upload order for the lifetime of a comparison.
const ComparisonContext = {
  imagesForChat(images, active) {
    return Array.isArray(images) && images.length > 1 ? images : active;
  },

  briefAcknowledgement(text, industry) {
    const shortBriefs = /^(?:đồ ăn|food|ẩm thực|f&b|quán ăn|thời trang|mỹ phẩm|công nghệ|bất động sản)[.!\s]*$/iu;
    if (!industry || !shortBriefs.test((text || '').normalize('NFC').trim())) return '';
    const label = industry === 'F&B / Ẩm thực' ? 'ẩm thực' : industry.toLowerCase();
    return `Mình hiểu rồi, bạn đang làm quảng cáo cho ngành ${label}. Bạn cứ gửi ảnh muốn xem nhé.`;
  },

  isCompareRequest(text = '') {
    if (/(?:không cần|đừng|không muốn)\s+(?:so sánh|đối chiếu)/iu.test(text)) return false;
    return /(?:^|\s)(?:so sánh(?:\s+(?:a\s*\/\s*b|hai ảnh|2 ảnh|các ảnh|ảnh|hai hình))?|đối chiếu|ảnh nào (?:tốt|đẹp|rõ) hơn|chọn (?:ảnh|hình) nào)(?=$|\s|[.,!?])/iu.test(text.normalize('NFC'));
  },

  isRedesignRequest(text = '') {
    const s = text.normalize('NFC').toLowerCase();
    if (/(?:có nên|không muốn|đừng|không cần)\s+(?:tạo|viết|sinh|chỉnh)/u.test(s)) return false;
    return /(?:^|\s)(?:(?:tạo|viết|sinh|soạn)\s+(?:prompt|câu lệnh)|prompt tái thiết kế|câu lệnh vẽ lại|(?:tạo|chỉnh)\s+(?:bằng|với|trên)\s+chatgpt|(?:tạo|vẽ lại|chỉnh)\s+(?:lại\s+)?(?:ảnh|hình)(?:\s+\S+){0,5}\s+chatgpt)(?=$|\s|[.,!?])/u.test(s);
  },

  describe(images) {
    if (!Array.isArray(images) || images.length < 2) return '';
    return 'Các ảnh được gửi theo thứ tự ' + images.map((img, i) =>
      `Ảnh ${String.fromCharCode(65 + i)} (ảnh ${i + 1}, ${img.fileName || 'chưa có tên'})`
    ).join(', ') + '. Giữ nguyên định danh này khi trả lời. Nếu “ảnh này” không rõ ảnh nào, hỏi ngắn gọn. Chỉ mô tả chi tiết nhìn thấy trong đúng ảnh; không tự suy ra sản phẩm, mục tiêu hoặc hiệu quả bán hàng.';
  },

  referencedIndex(text, count) {
    const match = (text || '').normalize('NFC').toLowerCase()
      .match(/(?:ảnh|hình|bức|cái)(?:\s+ảnh)?\s+(a|b|c|đầu tiên|đầu|thứ nhất|thứ hai|thứ 2|thứ ba|thứ 3|1|2|3)(?=$|\s|[.,!?])/u);
    if (!match) return -1;
    const indices = { a: 0, b: 1, c: 2, 'đầu tiên': 0, 'đầu': 0, 'thứ nhất': 0,
      'thứ hai': 1, 'thứ 2': 1, 'thứ ba': 2, 'thứ 3': 2, 1: 0, 2: 1, 3: 2 };
    const index = indices[match[1]];
    return index < count ? index : -1;
  },

  contextUpdate(text, detected, detect = null) {
    // A mention in a question or a negated statement is not a confirmed brief.
    const normalized = (text || '').normalize('NFC').toLowerCase();
    if (/(?:không phải|không bán|không chạy|đừng|ví dụ|chẳng hạn)/u.test(normalized)) {
      // Only accept an explicit correction after the negated clause.
      const correction = normalized.match(/(?:nhưng|mà là|thực ra|thật ra|[,;])\s*(?:mình|tôi|bên mình)?\s*(?:bán|chạy|làm|là)\s+(.+)/u);
      if (!correction) return {};
      return detect ? detect(correction[0]) : {};
    }
    if (/[?？]/u.test(normalized) || /(?:có hợp|có nên|thì sao|thế nào|là gì)/u.test(normalized)) {
      return detected.userName ? { userName: detected.userName, nameVariations: detected.nameVariations } : {};
    }
    return detected;
  },

  // The model may omit regions when it cannot locate an issue reliably.
  REGION_TYPES: ['text', 'contrast', 'cta', 'layout', 'brand', 'other'],

  extractRegions(text, imageCount = 1) {
    const regions = [];
    const cleanText = (text || '').split('\n').filter(line => {
      const match = line.trim().match(/^REGION\s+(\{.*\})$/u);
      if (!match) return true;
      try {
        const r = JSON.parse(match[1]);
        const index = Number(r.image) - 1;
        const box = r.box;
        const type = this.REGION_TYPES.includes(r.type) ? r.type : 'other';
        if (!Number.isInteger(index) || index < 0 || index >= imageCount ||
            typeof r.issue !== 'string' || !r.issue.trim() ||
            typeof r.fix !== 'string' || !r.fix.trim()) return false;
        if (box === null || box === undefined) {
          // Model không xác định được vị trí → vẫn ghi nhận, đánh dấu "toàn ảnh"
          regions.push({ index, box: null, located: false, type, issue: r.issue.slice(0, 180), fix: r.fix.slice(0, 300) });
        } else if (Array.isArray(box) && box.length === 4 && box.every(Number.isFinite) &&
            box[0] >= 0 && box[1] >= 0 && box[2] > 0 && box[3] > 0 &&
            box[0] + box[2] <= 1 && box[1] + box[3] <= 1) {
          regions.push({ index, box, located: true, type, issue: r.issue.slice(0, 180), fix: r.fix.slice(0, 300) });
        }
      } catch (_) {}
      return false;
    }).join('\n');
    return { text: cleanText, regions };
  },

  // YOLO metadata uses normalized xyxy. The overlay uses normalized xywh.
  regionsFromDetections(detections = [], image = 1) {
    const types = { text: 'text', logo: 'brand', underlay: 'other' };
    const labels = { text: 'vùng chữ', logo: 'logo', underlay: 'khung nền' };
    return (Array.isArray(detections) ? detections : []).flatMap(d => {
      if (!d || !types[d.label] || !Array.isArray(d.box) || d.box.length !== 4 || !d.box.every(Number.isFinite)) return [];
      const [x1, y1, x2, y2] = d.box;
      if (x1 < 0 || y1 < 0 || x2 > 1 || y2 > 1 || x2 <= x1 || y2 <= y1) return [];
      const confidence = Number.isFinite(d.confidence) ? ` (độ tin cậy ${Math.round(d.confidence * 100)}%)` : '';
      return [{ image, type: types[d.label], box: [x1, y1, x2 - x1, y2 - y1],
        issue: `Mô hình nhận diện ${labels[d.label]}${confidence}.`,
        fix: 'Đối chiếu vùng nhận diện với ảnh gốc.' }];
    });
  },

  regionInstruction() {
    return 'Nếu xác định được vị trí lỗi cụ thể, cuối câu trả lời thêm tối đa 3 dòng riêng theo mẫu REGION {"image":1,"type":"contrast","box":[0.1,0.2,0.3,0.15],"issue":"Lý do","fix":"Cách sửa"}. ' +
      'image là số thứ tự ảnh bắt đầu từ 1; type là một trong: text (chữ), contrast (màu/tương phản), cta (nút kêu gọi), layout (bố cục), brand (thương hiệu/logo), other. ' +
      'type phải khớp bản chất lỗi: lỗi màu/tương phản/chìm nền chọn contrast, lỗi chữ nhỏ hoặc quá nhiều chữ chọn text, lỗi nút hành động chọn cta — không gán nhầm. ' +
      'box là [x,y,rộng,cao] chuẩn hóa từ 0 đến 1 theo ảnh gốc. Nếu lỗi ảnh hưởng toàn ảnh hoặc không xác định được vị trí, dùng "box":null — hệ thống sẽ báo rõ là nhận xét toàn ảnh. ' +
      'Chỉ đánh dấu khi có căn cứ nhìn thấy. Các dòng REGION chỉ dành cho giao diện.';
  },

  TYPE_LABELS: {
    text: 'Mật độ chữ',
    contrast: 'Màu & tương phản',
    cta: 'Nút CTA',
    layout: 'Bố cục',
    brand: 'Thương hiệu',
    other: 'Khác'
  },

  _isValidImage(img) {
    return !!(img && img.base64 &&
      /^(image\/(?:jpeg|jpg|png|webp))$/i.test(img.mimeType || '') &&
      /^[A-Za-z0-9+/=]+$/.test(img.base64));
  },

  renderRegions(regions, images, labelOffset = 0) {
    if (!Array.isArray(regions) || regions.length === 0) return '';
    const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const letter = i => String.fromCharCode(65 + i + labelOffset);
    const typeBadge = t => {
      const label = this.TYPE_LABELS[t] || this.TYPE_LABELS.other;
      return `<span class="region-badge">${escape(label)}</span>`;
    };

    // Nhóm theo ảnh; tách vùng có tọa độ (located) và vùng toàn ảnh (box:null)
    const byImage = new Map();
    regions.forEach(r => {
      if (!Number.isInteger(r.index)) return;
      if (!byImage.has(r.index)) byImage.set(r.index, []);
      byImage.get(r.index).push(r);
    });

    const boards = [];
    const globalNotes = [];

    for (const [imgIdx, regs] of byImage) {
      const img = images[imgIdx];
      const hasValidImg = this._isValidImage(img);
      const imgLabel = `Ảnh ${letter(imgIdx)}`;
      const located = regs.filter(r => r.located !== false && Array.isArray(r.box));

      // Đánh số các vùng located để khớp giữa khung trên ảnh và danh sách nhận xét
      const numByRegion = new Map();
      let num = 0;
      located.forEach(r => { numByRegion.set(r, ++num); });

      // Danh sách nhận xét (luôn hiển thị, kể cả khi ảnh không hợp lệ)
      const itemsHtml = regs.map((r, k) => {
        const rid = `r${imgIdx}-${k}`;
        const isLocated = hasValidImg && numByRegion.has(r);
        const numBadge = isLocated ? `<i class="region-num">${numByRegion.get(r)}</i>` : '';
        return `<li>
          <button type="button" class="region-item${isLocated ? '' : ' region-item--plain'}" data-region="${rid}"${isLocated ? '' : ' disabled'}>
            ${numBadge}${typeBadge(r.type)}
            <span class="region-item-text"><strong>${escape(r.issue)}</strong><span class="region-item-fix">${escape(r.fix)}</span></span>
          </button>
        </li>`;
      }).join('');

      if (!hasValidImg) {
        // Không có ảnh hợp lệ → chỉ liệt kê nhận xét dạng ghi chú
        globalNotes.push(`<div class="region-note my-2 p-3 rounded-xl border border-claudeBorder dark:border-claudeDarkBorder text-xs">
          <span class="font-semibold">${imgLabel} · không hiển thị được ảnh để khoanh vùng</span>
          <ul class="mt-1.5 space-y-1.5">${itemsHtml}</ul>
        </div>`);
        continue;
      }

      const boxHtml = located.map(r => {
        const rid = `r${imgIdx}-${regs.indexOf(r)}`;
        const [x, y, w, h] = r.box;
        return `<button type="button" class="region-box" data-region="${rid}" title="${escape(r.issue)}"
          style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"><i>${numByRegion.get(r)}</i></button>`;
      }).join('');

      const overlapCount = located.filter(r => {
        const [x, y, w, h] = r.box;
        const x2 = x + w, y2 = y + h;
        const hitTop = y < 0.12;
        const hitBottom = y2 > 0.78;
        const hitRight = x2 > 0.84 && y2 > 0.12 && y < 0.78;
        return hitTop || hitBottom || hitRight;
      }).length;
      const safeHint = overlapCount > 0
        ? `<span class="safezone-badge" title="Số vùng nội dung chạm khu vực giao diện TikTok/Reels che phủ">${overlapCount} chạm vùng che</span>`
        : '';

      boards.push(`<div class="region-board my-3 p-3 rounded-xl border border-claudeBorder dark:border-claudeDarkBorder max-w-lg bg-white/60 dark:bg-[#20201D]/60">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div class="text-xs font-semibold text-claudeText dark:text-claudeDarkText">${imgLabel} · ${located.length} vùng cần chú ý ${safeHint}</div>
          <button type="button" class="safezone-toggle" aria-pressed="false" aria-label="Bật hoặc tắt lớp phủ vùng an toàn TikTok và Reels 9:16">Vùng an toàn 9:16</button>
        </div>
        <div class="relative overflow-hidden rounded-lg">
          <img class="block w-full rounded-lg" alt="Ảnh cần cải thiện" src="data:${img.mimeType};base64,${img.base64}">
          <div class="safezone-overlay" aria-hidden="true">
            <div class="sz-zone sz-top"><span>Trên 12%</span></div>
            <div class="sz-zone sz-right"><span>Phải 16%</span></div>
            <div class="sz-zone sz-bottom"><span>Dưới 22% (caption / CTA)</span></div>
          </div>
          ${boxHtml}
        </div>
        <ul class="mt-2.5 space-y-1.5">${itemsHtml}</ul>
      </div>`);
    }

    return boards.join('') + globalNotes.join('');
  }
};

if (typeof window !== 'undefined') window.ComparisonContext = ComparisonContext;
if (typeof module !== 'undefined' && module.exports) module.exports = ComparisonContext;
