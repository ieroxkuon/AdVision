/**
 * =============================================================================
 * ADVISION AI - BỘ ĐỘNG CƠ SINH PROMPT TÁI THIẾT KẾ (REDESIGN PROMPT GENERATOR)
 * =============================================================================
 * Mô-đun chuyên biệt phục vụ nghiên cứu & tạo giải pháp thực thi trực quan.
 * Chuyển hóa các nhận xét thẩm định của Cố vấn Hoàng An thành câu lệnh Prompt
 * tiếng Anh chuẩn đồ họa cho Midjourney, DALL-E 3, ChatGPT hoặc Google Imagen.
 */

const RedesignGenerator = {
  // A handoff for the user's own ChatGPT session. No image-generation API call.
  generateEditingBrief({ regions = [], aspectRatio = '', notes = '', suggestions = [] } = {}) {
    const fixes = regions.filter(r => r && typeof r.fix === 'string')
      .slice(0, 3).map(r => `- ${r.issue || 'Vùng cần cải thiện'}: ${r.fix}`);
    if (!fixes.length) fixes.push(...suggestions.filter(s => typeof s === 'string').slice(0, 3).map(s => '- ' + s.slice(0, 250)));
    return [
      'Hãy chỉnh sửa trực tiếp ảnh đính kèm. Giữ nguyên sản phẩm, logo, nội dung chữ, giá và thông tin liên hệ. Không thêm chi tiết hoặc ưu đãi mới.',
      fixes.length ? 'Các thay đổi gợi ý, chỉ áp dụng nếu phù hợp ảnh gốc\n' + fixes.join('\n')
        : 'Ưu tiên cải thiện khả năng đọc và bố cục ở những chỗ thực sự cần. Chỉ thay đổi tối thiểu, giữ nguyên phong cách và màu thương hiệu.',
      notes ? 'Yêu cầu bổ sung của tôi\n' + notes : '',
      aspectRatio ? 'Giữ tỷ lệ ảnh gốc ' + aspectRatio + '.' : 'Giữ nguyên tỷ lệ ảnh gốc.',
      'Kiểm tra lại chữ và chi tiết sản phẩm sau khi chỉnh. Nếu không thể giữ chính xác một chi tiết, hãy báo rõ.'
    ].filter(Boolean).join('\n\n');
  },

  // Các mẫu phong cách thị giác thịnh hành trong quảng cáo thương mại
  VISUAL_STYLES: {
    minimalist: "clean minimalist commercial photography, soft studio lighting, ample negative space, elegant composition",
    luxury: "high-end luxury brand aesthetic, cinematic lighting, deep rich contrast, sophisticated metallic and velvet textures",
    vibrant: "high-energy dynamic marketing visual, bold complementary colors, modern 3D depth, vivid crisp details",
    corporate: "clean modern corporate branding visual, 3x4 grid alignment, balanced typography space, sharp professional look"
  },

  /**
   * Tạo Prompt chuẩn hóa cho các công cụ AI sinh ảnh thế hệ mới
   * @param {Object} params - Tham số phân tích
   * @param {string} params.subject - Chủ thể sản phẩm chính
   * @param {string} params.industry - Ngành hàng
   * @param {string} params.styleKey - Khóa phong cách (minimalist, luxury...)
   * @param {string} params.focalRule - Quy tắc bố cục (Rule of Thirds, Golden Ratio)
   * @param {string} params.aspectRatio - Tỷ lệ khung hình (1:1, 16:9, 9:16)
   * @returns {string} Prompt tiếng Anh chuẩn
   */
  generatePrompt({ subject, industry = "commercial product", styleKey = "minimalist", focalRule = "rule of thirds", aspectRatio = "1:1" }) {
    const styleDesc = this.VISUAL_STYLES[styleKey] || this.VISUAL_STYLES.minimalist;
    const cleanSubject = subject || `premium advertising visual for ${industry}`;

    return [
      `Professional commercial advertising visual for ${cleanSubject}`,
      `composed with strict ${focalRule} visual hierarchy`,
      styleDesc,
      `balanced color harmony, high contrast for headline and CTA placement`,
      `clean breathing room, ultra-sharp focus, 8k resolution, shot on Hasselblad H6D-100c`,
      aspectRatio === "9:16" ? "--ar 9:16 --v 6.1" : (aspectRatio === "16:9" ? "--ar 16:9 --v 6.1" : "--ar 1:1 --v 6.1")
    ].join(', ');
  },

  /**
   * Trích xuất đoạn Prompt tiếng Anh từ câu trả lời của AI nếu có
   * @param {string} responseText - Toàn bộ nội dung văn bản AI trả về
   * @returns {string|null} Đoạn prompt nếu tìm thấy
   */
  extractPromptFromResponse(responseText) {
    if (!responseText) return null;

    // 1. Khối đánh dấu tường minh [GỢI Ý PROMPT...]
    const taggedMatch = responseText.match(/\[GỢI Ý PROMPT.*?\][\r\n]+([\s\S]*?)(?=\n\[|$)/i);
    if (taggedMatch && taggedMatch[1]) {
      return taggedMatch[1].trim();
    }

    // 2. Khối code block (```text ... ``` hoặc ``` ... ```) chứa câu lệnh tiếng Anh
    const codeBlockMatch = responseText.match(/```(?:text|prompt|markdown)?\s*\n([\s\S]*?)```/i);
    if (codeBlockMatch && codeBlockMatch[1]) {
      const candidate = codeBlockMatch[1].trim();
      if (candidate.length >= 30 && !candidate.startsWith('{')) {
        return candidate;
      }
    }

    // 3. Đoạn nằm trong ngoặc kép dài >= 40 ký tự mang văn phong tiếng Anh (ít ký tự có dấu tiếng Việt)
    const quoteMatches = [...responseText.matchAll(/"([^"\n]{40,})"/g)];
    for (const m of quoteMatches) {
      const candidate = m[1].trim();
      const nonAscii = (candidate.match(/[^\x00-\x7F]/g) || []).length;
      if (nonAscii / candidate.length < 0.08) {
        return candidate;
      }
    }

    return null;
  }
};

window.RedesignGenerator = RedesignGenerator;
