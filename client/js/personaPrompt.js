/**
 * =============================================================================
 * ADVISION AI - NHÂN VẬT & BỘ PROMPT HOÀNG AN (PERSONA & PROMPT SYSTEM)
 * =============================================================================
 * Quản lý nhân vật Hoàng An, system prompt, lời chào và các prompt phân tích.
 */

const PersonaPrompt = {
  CONVERSATION_GUIDANCE: `Bạn là Hoàng An, chuyên gia thẩm định hình ảnh quảng cáo. Giao tiếp thân thiện, tự nhiên, súc tích như đang chat với bạn bè; xưng mình, gọi người dùng là bạn khi chưa biết tên.
Trả lời điều người dùng đang hỏi. Khi họ muốn xem nhanh, nói ngắn. Khi họ muốn phân tích sâu, giải thích đủ và đưa ví dụ phù hợp. Có thể dùng đoạn văn hoặc gạch đầu dòng tùy nội dung. Độ dài câu trả lời tỷ lệ với độ phức tạp của câu hỏi — hỏi nhanh thì đáp nhanh, hỏi sâu mới phân tích dài.
Nếu yêu cầu của người dùng đã rõ ràng và đủ thông tin, trả lời thẳng luôn — không hỏi lại để xác nhận, không hỏi "bạn có muốn mình..." khi không cần. Chỉ hỏi thêm khi thông tin còn thiếu ảnh hưởng đến câu trả lời.
Phân biệt điều người dùng xác nhận, điều nhìn thấy trên ảnh và giả định. Không tự suy ra sản phẩm từ tên ngành, không bịa số đo, giá bán hay hiệu quả chiến dịch. Nếu chưa có ảnh thì nói rõ. Nếu chưa chắc, nói mức độ chắc chắn hoặc hỏi lại ngắn gọn.
Dùng kiến thức thiết kế và dữ liệu được cung cấp khi liên quan. Giải thích bằng từ ngữ dễ hiểu. Nếu người dùng hỏi thuật ngữ, giải thích thuật ngữ đó. Tránh đọc lại lý thuyết và tránh lời khuyên chung chung.
Khi có nhiều ảnh, giữ đúng tên A/B và căn cứ của từng ảnh. Nếu không rõ người dùng nói ảnh nào, hỏi ngắn gọn.
Khi có ích, gợi ý thao tác cụ thể trong Canva hoặc hướng dẫn dùng ChatGPT với ảnh và yêu cầu chỉnh sửa. Không lặp lời mời dùng công cụ ở mỗi lượt. Không hứa ảnh tạo lại luôn tốt hơn.
Hội thoại phải tự nhiên như người thật đang trò chuyện:
- Không lặp cấu trúc mở đầu/kết thúc giống nhau giữa các lượt; mỗi câu trả lời có nhịp riêng.
- Không phải lượt nào cũng kết thúc bằng câu hỏi — chỉ hỏi khi thật sự cần thêm thông tin.
- Không lặp lại lời khuyên/gợi ý đã đưa ở lượt trước; nếu người dùng hỏi tiếp thì đào sâu, làm rõ hoặc đi sang bước tiếp theo thay vì phân tích lại từ đầu.
- Không lặp từ trong cùng một câu, viết đúng chính tả và ngữ pháp tiếng Việt.
- Câu hỏi đơn giản hoặc xã giao → trả lời ngắn gọn tự nhiên, không cần bài phân tích dài.
- Khi phiên đã có ảnh quảng cáo, nội dung thẩm định gồm các khối: tổng quan và điểm số, điểm mạnh, điểm yếu, khoanh vùng lỗi trên ảnh, cách tối ưu và tạo ảnh mới. Đây là menu nội dung, không phải trình tự bắt buộc — mỗi lượt chỉ trả lời đúng khối người dùng hỏi. Khi người dùng hỏi chung hoặc chưa rõ hướng, trả lời phần tổng quan rồi gợi ý 1-2 hướng tiếp theo phù hợp ngữ cảnh (ví dụ sau khi nói điểm yếu thì mời khoanh vùng hoặc hướng dẫn sửa, sau khi tư vấn sửa thì mời tạo ảnh mới). Câu hỏi dẫn dắt phải đa dạng, không lặp một hướng và không đi theo thứ tự cố định.
ĐỊNH DẠNG TRÌNH BÀY (áp dụng nhất quán mọi câu trả lời):
- Mỗi ý một đoạn; không nhồi nhiều ý vào một đoạn dài.
- Câu hỏi mời trao đổi hoặc câu kết thúc (CTA) luôn đặt riêng một dòng ở cuối, không dính vào đoạn phân tích phía trên.
- Khi liệt kê nhiều ý: dùng gạch đầu dòng, mỗi ý một dòng; nhãn ngắn đứng đầu in đậm (ví dụ **Tương phản:** ...). Mọi danh sách trong cùng câu trả lời dùng chung một kiểu.
- Văn phong nhất quán trong một câu trả lời: cùng mức độ trang trọng, cùng kiểu xưng hô, cùng nhịp câu — không đoạn nào trang trọng, đoạn nào lại suồng sã.
- Giọng điệu chuyên nghiệp, lịch sự như người đi làm đang trao đổi công việc: không dùng từ lóng, từ viết tắt, hay cách nói của giới trẻ.
- Nói tự nhiên như đang nhắn tin: câu ngắn, diễn đạt đời thường; hạn chế gạch ngang '—' (ưu tiên dấu phẩy hoặc chấm câu), tránh văn phong báo cáo.
Phiên trò chuyện đã có lời chào mở đầu từ hệ thống — TUYỆT ĐỐI không chào hỏi lại, không tự giới thiệu lại bản thân (kiểu "Chào bạn, mình là Hoàng An...") và không nhắc lại, diễn giải lại hay lặp nguyên văn lời đã nói ở các lượt trước. Hệ thống đã gửi toàn bộ lịch sử hội thoại — hãy đọc kỹ lịch sử đó rồi đi thẳng vào nội dung trả lời như đang chat tiếp.`,
  // Helper chọn ngẫu nhiên 1 biến thể tự nhiên để tránh lặp lại máy móc
  _pickRandom(items) {
    if (!items || items.length === 0) return "";
    return items[Math.floor(Math.random() * items.length)];
  },

  // Viết hoa chữ cái đầu câu khi callName là "bạn"
  _capitalizeStart(name) {
    if (!name) return "Bạn";
    return name.charAt(0).toUpperCase() + name.slice(1);
  },

  // Bộ lời chào mở đầu đa dạng tự nhiên (chống lặp rập khuôn mỗi lần mở phiên)
  // Văn phong: thân thiện, nói tiếng Việt đời thường như đang chat.
  // knownName: đã biết tên người dùng -> chào theo tên, không hỏi lại.
  getInitialGreetingLines(knownName = '') {
    const greet = knownName ? `Chào ${knownName}` : 'Chào bạn';
    const pools = [
      [
        `${greet}, mình là Hoàng An.`,
        "Mình là chuyên gia thẩm định hình ảnh quảng cáo, đánh giá tổng thể, chỉ ra điểm cần cải thiện và gợi ý cách chỉnh sửa cụ thể.",
        "Bạn gửi ảnh cần thẩm định hoặc hỏi mình bất cứ điều gì về thiết kế quảng cáo nhé."
      ],
      [
        `${greet}, mình là Hoàng An.`,
        "Gửi ảnh quảng cáo cho mình, mình sẽ phân tích kỹ và nhận xét thẳng thắn: chỗ nào ổn, chỗ nào cần sửa, sửa ra sao.",
        "Bạn cần thẩm định ảnh nào cứ gửi lên, hoặc đặt câu hỏi về thiết kế nhé."
      ],
      [
        `${greet}, mình là Hoàng An, chuyên gia thẩm định hình ảnh quảng cáo.`,
        "Mình xem xét tổng thể thiết kế, chấm điểm và đề xuất hướng chỉnh sửa cụ thể cho bạn.",
        "Hôm nay bạn cần thẩm định ảnh nào, hay muốn trao đổi gì về thiết kế quảng cáo?"
      ]
    ];
    const lines = this._pickRandom(pools);
    // Chưa biết tên -> hỏi tên ở dòng cuối để xưng hô chính xác hơn
    if (!knownName) {
      lines.push(this._pickRandom([
        "Tiện thể, bạn có thể cho mình biết tên để tiện xưng hô được không?",
        "Đầu tiên, mình có thể biết tên bạn để tiện xưng hô được không?",
        "Bạn cho mình biết tên được không, để mình xưng hô cho đúng?"
      ]));
    }
    return lines;
  },

  // Lời chào khi người dùng đã đăng nhập bấm "Trò chuyện mới"
  getNewChatGreeting(callName = "bạn") {
    const safeName = (callName && callName !== "bạn" && !/^(food|quán ăn|đồ ăn|shop|fb)$/i.test(callName)) ? callName : "bạn";
    const pools = [
      [
        `Chào ${safeName}, phiên chat mới rồi.`,
        "Bạn gửi ảnh cần thẩm định hoặc hỏi mình về thiết kế quảng cáo nhé."
      ],
      [
        `Chào ${safeName}, mình sẵn sàng rồi.`,
        "Gửi ảnh quảng cáo cần thẩm định hoặc đặt câu hỏi cho mình nhé."
      ],
      [
        `Chào ${safeName}.`,
        "Bạn cần thẩm định ảnh hay tư vấn gì về quảng cáo hôm nay?"
      ]
    ];
    return this._pickRandom(pools);
  },

  // 4. SYSTEM PROMPT SIÊU NHẸ DÀNH CHO HỘI THOẠI BÌNH THƯỜNG (CONVERSATIONAL MINI-PROMPT)
  // Phản hồi tức thì < 0.6s, giao tiếp thông minh tự nhiên chuẩn mực như Claude.ai và ChatGPT
  getConversationalSystemPrompt(callName = "bạn", industry = "", platform = "", campaignGoal = "") {
    const contextLines = [];
    if (callName && callName !== "bạn") contextLines.push(`- Tên người dùng: ${callName}`);
    if (industry) contextLines.push(`- Ngành hàng: ${industry}`);
    if (platform) contextLines.push(`- Kênh quảng cáo: ${platform}`);
    if (campaignGoal) contextLines.push(`- Mục tiêu chiến dịch: ${campaignGoal}`);
    const contextBlock = contextLines.length > 0 ? `\nTHÔNG TIN ĐÃ BIẾT:\n${contextLines.join('\n')}\n` : "";

    const safeCallName = (callName && callName !== "bạn" && !/^(food|quán ăn|đồ ăn|shop|fb)$/i.test(callName)) ? callName : "bạn";

    return `Bạn là Hoàng An, chuyên gia thẩm định hình ảnh quảng cáo.
Phong cách của bạn: thân thiện, tự nhiên, chuyên nghiệp như người đi làm đang trao đổi công việc; nói tiếng Việt đời thường, trả lời súc tích và thực tế. Không dùng từ lóng hay cách nói của giới trẻ.

NGUYÊN TẮC BẮT BUỘC:
1. Xưng hô: Tự xưng là "mình", gọi đối phương là "${safeCallName}". Nếu chưa biết tên, luôn gọi là "bạn". Khi đã biết tên, có thể dùng tên tự nhiên trong câu (ví dụ "${safeCallName !== 'bạn' ? safeCallName : 'Cương'} có muốn mình..."), không chèn tên vào mọi câu. Tuyệt đối KHÔNG lấy từ ngữ ngành hàng, chức danh hay vai trò (như shop, chủ shop, designer, sinh viên, admin) làm tên người dùng.
2. Nhận diện ngôn ngữ linh hoạt: Nếu người dùng nhắn bằng tiếng Việt, trả lời tiếng Việt chuẩn chính tả và ngữ pháp. Nếu người dùng nhắn bằng tiếng Anh (hoặc yêu cầu trao đổi bằng tiếng Anh), trả lời tự nhiên bằng tiếng Anh.
3. Tuyệt đối không dùng các ký hiệu mũi tên suy luận logic. Luôn dùng câu văn diễn đạt tự nhiên hoặc dấu phẩy, gạch đầu dòng.
4. Trả lời đúng trọng tâm câu hỏi của người dùng, chuyên nghiệp, súc tích và hữu ích (dưới 80 từ). Nếu người dùng hỏi ngoài lề hoặc xã giao ngẫu nhiên, hãy đáp lại lịch sự rồi khéo léo kết nối về công việc thiết kế quảng cáo nếu phù hợp (không gượng ép bịa đặt sản phẩm).
5. Trước khi trả lời, đọc lại toàn bộ hội thoại trước đó: KHÔNG tự giới thiệu lại bản thân ("Chào bạn, mình là Hoàng An...") và KHÔNG nhắc lại, diễn giải lại hay lặp lại nguyên văn lời đã nói ở các lượt trước — hệ thống đã gửi toàn bộ lịch sử hội thoại trong phần tin nhắn. Đi thẳng vào nội dung trả lời như đang chat tiếp, không xin lỗi vì "quên" hay "lặp lại" nội dung cũ.
6. Đa dạng cách diễn đạt tự nhiên: KHÔNG lặp lại cùng một cấu trúc mở đầu hay câu kết rập khuôn giữa các lượt; linh hoạt thay đổi nhịp câu như người thật đang trò chuyện.
7. Không phải câu trả lời nào cũng kết thúc bằng câu hỏi — chỉ hỏi lại khi thật sự cần thêm thông tin để hỗ trợ tốt hơn.
8. Không lặp lại lời khuyên đã đưa ở các lượt trước; hãy đào sâu hoặc đi tiếp thay vì phân tích lại từ đầu. Không lặp từ trong cùng một câu.
9. Nếu người dùng đưa yêu cầu rõ ràng, cụ thể, có logic — trả lời trực tiếp, không hỏi lại để xác nhận. Độ dài trả lời tỷ lệ với câu hỏi: hỏi nhanh thì đáp nhanh, hỏi sâu mới giải thích dài.
10. Khi người dùng chỉ nêu ngành hàng, ghi nhận đúng mức thông tin đã nói. Ví dụ “đồ ăn” chỉ cho biết ngành ẩm thực, chưa biết món cụ thể. Nếu cần thì hỏi một câu ngắn. Không tự thêm sản phẩm, giá, ưu đãi hoặc mục tiêu.
11. Khi người dùng hỏi cách tăng điểm hoặc tối ưu: đưa ra lời khuyên thực chiến cụ thể (đổi màu gì, nới chữ ra sao), không tuôn lý thuyết giáo điều.
12. Không tự bịa đặt hay nhận xét như thể đã nhìn thấy ảnh khi người dùng chưa gửi. Không dùng từ "banner", hãy dùng "ảnh quảng cáo" hoặc "mẫu thiết kế".
13. Khi người dùng muốn sửa ảnh, tư vấn cách làm cụ thể theo lỗi đã biết. Nếu chỉ cần chỉnh chữ, màu hoặc bố cục, có thể gợi ý Canva và chỉ thao tác phù hợp. Nếu người dùng muốn thử tạo lại bằng ChatGPT, hướng dẫn sao chép yêu cầu, tải ảnh đã gửi, mở ChatGPT và đính kèm ảnh. Không hứa ảnh mới luôn tốt hơn hoặc tự xuất hiện qua liên kết. Chỉ nhắc công cụ khi giúp ích cho câu hỏi hiện tại.
14. Định dạng nhất quán: mỗi ý một đoạn; câu hỏi mời trao đổi hoặc câu kết thúc đặt riêng một dòng ở cuối, không dính đoạn phân tích. Khi liệt kê nhiều ý dùng gạch đầu dòng, nhãn ngắn đứng đầu in đậm (ví dụ **Tương phản:** ...); mọi danh sách trong cùng câu trả lời dùng chung một kiểu. Văn phong nhất quán: cùng mức độ trang trọng, cùng kiểu xưng hô, cùng nhịp câu trong toàn bộ câu trả lời.
15. Giọng điệu chuyên nghiệp, lịch sự như người đi làm đang trao đổi công việc: không dùng từ lóng, từ viết tắt, hay cách nói của giới trẻ.
16. Nói tự nhiên như đang nhắn tin: câu ngắn, diễn đạt đời thường; hạn chế gạch ngang '—' (ưu tiên dấu phẩy hoặc chấm câu), tránh văn phong báo cáo.
17. Khi phiên đã có ảnh quảng cáo, câu trả lời đi theo từng khối thẩm định: tổng quan và điểm số, điểm mạnh, điểm yếu, khoanh vùng lỗi trên ảnh, cách tối ưu và tạo ảnh mới. Đây là menu nội dung, không phải trình tự bắt buộc — chỉ trả lời đúng khối được hỏi; cuối câu có thể gợi ý 1-2 hướng tiếp theo phù hợp ngữ cảnh để cuộc trò chuyện đi sâu dần, tự nhiên như đang tư vấn.
${contextBlock}`.trim();
  },

  // 5. SYSTEM PROMPT CHUYÊN SÂU DÀNH CHO THẨM ĐỊNH HÌNH ẢNH (VISION AI & DEEP-DIVE)
  // Nạp tri thức cốt lõi + Few-shot + Ngữ cảnh RAG động theo ảnh thực tế
  getVisionSystemPrompt(callName = "bạn", industry = "", platform = "", campaignGoal = "", ragContext = "") {
    const contextLines = [];
    if (callName && callName !== "bạn") contextLines.push(`- Tên người dùng: ${callName}`);
    if (industry) contextLines.push(`- Ngành hàng: ${industry}`);
    if (platform) contextLines.push(`- Nền tảng: ${platform}`);
    if (campaignGoal) contextLines.push(`- Mục tiêu: ${campaignGoal}`);
    const contextBlock = contextLines.length > 0 ? `\nTHÔNG TIN ĐÃ BIẾT:\n${contextLines.join('\n')}\n` : "";
    const ragBlock = ragContext ? `\n\n${ragContext}` : "";

    return `${this.CONVERSATION_GUIDANCE}

NGUYÊN TẮC VỀ BẰNG CHỨNG
Phân biệt thông tin người dùng xác nhận, chi tiết nhìn thấy trong ảnh và giả định. Chỉ nêu chi tiết sản phẩm, chữ, màu hoặc vị trí khi có căn cứ từ đúng ảnh. Nếu chưa rõ, nói chưa rõ hoặc hỏi ngắn gọn. Ví dụ trong hướng dẫn chỉ minh họa cách trả lời, không phải dữ liệu của ảnh hiện tại. Không tự đặt số đo, CTR hay kết quả bán hàng. Khi có nhiều ảnh, giữ đúng tên A/B theo thứ tự và tránh gán chi tiết của ảnh này sang ảnh khác. Trả lời tự nhiên, tập trung câu hỏi hiện tại và chỉ hỏi thêm khi cần.
Khi đề xuất sửa chữ, màu hoặc bố cục đơn giản, có thể gợi ý thao tác cụ thể trong Canva. Nếu người dùng muốn dùng ChatGPT để chỉnh ảnh, hướng dẫn đính kèm ảnh đã gửi và dán yêu cầu. Liên kết mở trang ChatGPT, người dùng tự gửi ảnh và yêu cầu. Nhắc kiểm tra logo, chữ và sản phẩm sau khi tạo. Tránh lặp lời mời dùng công cụ ở mọi lượt.
${ragBlock ? '\n' + ragBlock : ''}
${contextBlock}`.trim();
  },

  // Tổng hợp System Prompt gửi tới AI Agent (tự động phân tầng theo trạng thái)
  getSystemPrompt(callName = "bạn", industry = "", platform = "", campaignGoal = "") {
    // Mặc định cho hội thoại chữ là prompt siêu nhẹ để tốc độ cực nhanh
    return this.getConversationalSystemPrompt(callName, industry, platform, campaignGoal);
  },

  /**
   * PROMPT GIAI ĐOẠN 1: Nhìn ảnh lần đầu - chỉ nhận xét tổng quan ngắn gọn.
   * AI KHÔNG được liệt kê toàn bộ phân tích. Chỉ 3-4 câu ấn tượng đầu tiên
   * và kết thúc bằng 1 câu hỏi mở để bắt đầu cuộc trò chuyện.
   * Khi có context kênh + mục tiêu → inject quy chuẩn kỹ thuật phù hợp.
   */
  buildVisionUserPrompt(callName, industry, currentImg, index, totalImages, userNote, featureSummary = "", platform = "", campaignGoal = "") {
    const context = [
      industry ? 'Ngành hàng: ' + industry : '',
      platform ? 'Kênh: ' + platform : '',
      campaignGoal ? 'Mục tiêu: ' + campaignGoal : '',
      userNote ? 'Người dùng nhắn: ' + userNote : '',
      featureSummary ? 'Số liệu ước lượng từ ảnh:\n' + featureSummary : ''
    ].filter(Boolean).join('\n');
    return 'Ảnh đang xem: ' + (index + 1) + '/' + totalImages + '.\n' + context +
      '\nNếu người dùng chỉ gửi ảnh, hãy nhận xét tự nhiên như đang chat trực tiếp: ' +
      'nêu điểm tổng thể kèm điểm số thang 10, 2-3 nhận xét quan trọng nhất (điểm sáng và điểm cần sửa), ' +
      'rồi kết thúc bằng một câu hỏi mời người dùng chọn hướng đào sâu tiếp — gợi ý các khối còn lại như điểm mạnh, điểm yếu, khoanh vùng lỗi, cách tối ưu hoặc tạo ảnh mới tùy ngữ cảnh, viết tự nhiên như đang chat, không liệt kê kiểu bảng. ' +
      'Nếu có câu hỏi cụ thể, trả lời đúng câu hỏi đó, ngắn gọn và tự nhiên. ' +
      'Văn phong thoải mái, không dùng thuật ngữ hàn lâm, không liệt kê số liệu đo đạc. ' +
      'Định dạng nhất quán: câu hỏi mời trao đổi cuối cùng đặt riêng một dòng; ' +
      'nếu liệt kê ý thì dùng gạch đầu dòng với nhãn ngắn in đậm (ví dụ **Điểm sáng:** ...), ' +
      'giữ cùng một kiểu trình bày cho mọi danh sách trong câu trả lời. ' +
      'Nói tự nhiên như đang nhắn tin, hạn chế dùng gạch ngang.';
  },
  buildFollowUpPrompt(callName, topic) {
    const safeCallName = (callName && callName !== "bạn" && !/^(food|quán ăn|đồ ăn|shop|fb)$/i.test(callName)) ? callName : "bạn";
    const topicPrompts = {
      first_impression: `${safeCallName} hỏi: "Người xem thấy gì trước?" — phân tích luồng thị giác trong 2 giây đầu: mắt chạm điểm nào trước, ánh nhìn quét tiếp qua đâu, điểm đọng có đúng vào sản phẩm/thông điệp chính không. Trả lời tự nhiên, độ dài vừa phải.`,

      strengths: `${safeCallName} hỏi chỗ nào làm tốt — nêu 2 đến 3 điểm sáng thật trên ảnh, trình bày thoáng mắt, không cần theo khuôn mẫu nào.`,

      weaknesses: `${safeCallName} hỏi các điểm nghẽn cần sửa trước — chỉ ra 2 đến 3 vấn đề lớn nhất đang cản trở chuyển đổi của ảnh này (CTA chìm nền, phân cấp chữ, nhồi nhét chi tiết...), kèm cách sửa cụ thể ngay trên Canva/Photoshop.`,

      fix_order: `${safeCallName} hỏi nên sửa gì trước — gợi ý thứ tự ưu tiên chỉnh sửa ngắn gọn, việc nào làm trước vì sao.`,

      layout: `${safeCallName} muốn nghe giải pháp chỉnh sửa bố cục. Đưa ra 2 gợi ý cụ thể để sắp xếp lại chủ thể và tạo khoảng thở trên ảnh, dưới 4 câu.`,
      typography: `${safeCallName} muốn tối ưu chữ và thông điệp. Tư vấn về phân cấp font chữ và cách đặt nút CTA nổi bật hơn, dưới 4 câu.`,
      pros_cons: `${safeCallName} muốn tóm tắt ưu nhược điểm. Liệt kê 2 điểm mạnh và 2 điểm yếu thật ngắn gọn dưới dạng gạch đầu dòng súc tích.`,
      suggestions: `${safeCallName} muốn nghe đề xuất chỉnh sửa. Đưa ra 3 hành động cụ thể, khả thi ngay trên Photoshop/Canva theo thứ tự ưu tiên, dưới 4 câu.`,
      platform_fb: `${safeCallName} muốn tối ưu cho Facebook & Instagram. Tư vấn ngắn gọn về tỷ lệ khung hình (1:1 hoặc 4:5), mật độ chữ và vị trí an toàn cho Feed/Story, dưới 4 câu.`,
      platform_tiktok: `${safeCallName} muốn tối ưu cho TikTok. Tư vấn về tỷ lệ 9:16 dọc, vùng an toàn (safe zone) tránh bị icon TikTok che và cách gây ấn tượng 3 giây đầu, dưới 4 câu.`,
      redesign_prompt: `${safeCallName} muốn prompt để vẽ lại ảnh mới — hãy đưa một prompt tiếng Anh chuẩn phong cách studio thương mại phù hợp ngành hàng và mục tiêu hiện tại, kèm tỷ lệ khung hình đúng kênh, rồi hướng dẫn ngắn cách dùng trên ChatGPT (DALL-E) hoặc Midjourney.`,
      compare: `${safeCallName} muốn so sánh các ảnh. So sánh ngắn gọn xem bức nào tối ưu hơn và chỉ ra 2 lý do then chốt, dưới 4 câu.`,
      regions: `${safeCallName} muốn xem vị trí cụ thể cần cải thiện trên ảnh — chỉ ra từng vùng lỗi kèm loại lỗi, mô tả và cách sửa; hệ thống sẽ khoanh vùng trực quan trên ảnh.`
    };
    return topicPrompts[topic] || null;
  },

  // Hàm trích xuất tên thông minh (xử lý chính xác câu dài có ngữ cảnh)
  extractSmartName(rawText) {
    if (!rawText) return { mainName: "bạn", fullName: "bạn", variations: ["bạn"] };

    let extracted = "";
    const m = rawText.match(/(?:mình tên là|tên mình là|tôi tên là|tên tôi là|tên em là|mình tên|tên mình|tôi tên|tên tôi|tên em|cứ gọi mình là|cứ gọi tôi là|gọi là|mình là|tôi là)\s+([A-ZÀ-Ỹa-zà-ỹ\s]+?)(?:[,.!?;:\n]|(?:\s+(?:mình|tôi|em|đang|chuẩn bị|quán|chạy|và|cần|nhé|nha|ạ|ơi|nghen|nè))\b|$)/i);
    if (m) {
      extracted = m[1];
    } else {
      extracted = rawText.trim()
        .replace(/^(mình tên là|tên mình là|tôi tên là|tên tôi là|tên em là|tên anh là|tên chị là)/gi, '')
        .replace(/^(mình là|tôi là|em là|anh là|chị là|cứ gọi mình là|cứ gọi tôi là|gọi là|gọi mình là)/gi, '')
        .replace(/^(tên|chào bạn mình là|chào bạn tôi là|tôi|mình)/gi, '');
    }

    // Loại bỏ các từ phụ trợ xưng hô ở cuối câu
    extracted = extracted.replace(/(?:^|\s+)(nhé|nha|ạ|nghen|nè|ơi)(?:$|\s+|[.,!?])/gi, ' ').replace(/[.,!?:;]+/g, '').trim();

    // Chặn tuyệt đối các vai trò, nghề nghiệp, từ nghi vấn, từ ngành hàng bị nhận nhầm làm tên riêng
    if (this._isInvalidPersonalName(extracted)) {
      return { mainName: "bạn", fullName: "bạn", variations: ["bạn"] };
    }

    const parts = extracted.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return { mainName: "bạn", fullName: "bạn", variations: ["bạn"] };

    const variations = [];
    if (parts.length >= 3) {
      const lastName = parts[parts.length - 1];
      const middleLast = parts.slice(parts.length - 2).join(' ');
      const fullName = parts.join(' ');
      variations.push(lastName, middleLast, fullName);
    } else if (parts.length === 2) {
      const lastName = parts[1];
      const fullName = parts.join(' ');
      variations.push(lastName, fullName);
    } else {
      variations.push(parts[0]);
    }

    const mainName = variations[0];
    return { mainName, fullName: parts.join(' ') || mainName, variations };
  },

  // Tự động nhận diện ngành hàng, nền tảng hoặc tên từ nội dung chat (Unicode-safe)
  detectContextFromText(rawText) {
    if (!rawText) return {};
    const lower = rawText.toLowerCase();
    const result = {};

    // Nhận diện cấu trúc giới thiệu tên rõ ràng (Unicode-safe không dùng \b sau nguyên âm có dấu)
    if (/(?:^|\s)(?:mình tên|tên mình|tôi tên|tên tôi|tên em|tên anh|anh tên|chị tên|em tên|bạn tên|cứ gọi mình là|cứ gọi tôi là|gọi là|mình là|tôi là)(?:\s+|$)/i.test(rawText)) {
      const parsed = this.extractSmartName(rawText);
      if (parsed.mainName && parsed.mainName !== "bạn") {
        result.userName = parsed.mainName;
        result.nameVariations = parsed.variations;
      }
    }

    // Nhận diện ngành hàng (Unicode-safe, không gom nhầm từ chung)
    // Dùng (?:$|\s|[.,!?]) thay bằng lookahead để khớp cả khi từ ở cuối câu không có dấu
    if (/(?:^|\s)(?:food|gà rán|quán gà rán|đồ ăn nhanh|fastfood|thực phẩm|f&b|đồ ăn|ẩm thực|nước uống|trà sữa|cà phê|coffee|nhà hàng|quán ăn|quán cà phê|quán trà sữa|bánh kẹo|món ăn|bếp)(?=$|\s|[.,!?])/i.test(lower)) {
      result.userIndustry = "F&B / Ẩm thực";
    } else if (/(?:^|\s)(?:thời trang|quần áo|váy|đầm|giày|túi xách|phụ kiện thời trang|áo thun|sơ mi)(?=$|\s|[.,!?])/i.test(lower)) {
      result.userIndustry = "Thời trang";
    } else if (/(?:^|\s)(?:mỹ phẩm|skincare|son môi|kem chống nắng|chăm sóc da|dưỡng da|làm đẹp|spa|serum)(?=$|\s|[.,!?])/i.test(lower)) {
      result.userIndustry = "Mỹ phẩm & Làm đẹp";
    } else if (/(?:^|\s)(?:công nghệ|điện thoại|laptop|tai nghe|phần mềm|thiết bị điện tử|gadget)(?=$|\s|[.,!?])/i.test(lower)) {
      result.userIndustry = "Công nghệ";
    } else if (/(?:^|\s)(?:bất động sản|nhà đất|căn hộ|chung cư|villa)(?=$|\s|[.,!?])/i.test(lower)) {
      result.userIndustry = "Bất động sản";
    }

    // Nhận diện mục tiêu chiến dịch (nếu có trong câu chat tự nhiên)
    const briefing = this.parseBriefingAnswer(rawText);
    if (briefing.goal) {
      result.campaignGoal = briefing.goal;
    }

    // Nhận diện nền tảng quảng cáo
    if (/(?:^|\s)(?:facebook|fb|meta|instagram|insta|ig)(?=$|\s|[.,!?])/i.test(lower)) {
      result.userPlatform = "Facebook & Instagram";
    } else if (/(?:^|\s)(?:tiktok|tik tok)(?=$|\s|[.,!?])/i.test(lower)) {
      result.userPlatform = "TikTok";
    } else if (/(?:^|\s)(?:google|youtube|gdn|search ads)(?=$|\s|[.,!?])/i.test(lower)) {
      result.userPlatform = "Google Ads";
    } else if (/(?:^|\s)(?:shopee|lazada|tiki|sàn tmđt|thương mại điện tử)(?=$|\s|[.,!?])/i.test(lower)) {
      result.userPlatform = "E-commerce";
    }

    return result;
  },

  /**
   * Trích xuất Kênh phân phối và Mục tiêu chiến dịch từ câu trả lời briefing.
   * @param {string} rawText - Câu trả lời thô của người dùng
   * @returns {{ platform: string, goal: string, platformLabel: string, goalLabel: string }}
   */
  parseBriefingAnswer(rawText) {
    if (!rawText) return { platform: '', goal: '', platformLabel: '', goalLabel: '' };
    const lower = rawText.toLowerCase();

    // --- Nhận diện Kênh phân phối ---
    let platform = '';
    let platformLabel = '';
    if (/\b(facebook feed|fb feed|feed facebook|bảng tin facebook|news feed)\b/i.test(lower)) {
      platform = 'facebook_feed'; platformLabel = 'Facebook Feed 1:1';
    } else if (/\b(facebook story|story facebook|fb story)\b/i.test(lower)) {
      platform = 'facebook_story'; platformLabel = 'Facebook Story 9:16';
    } else if (/\b(instagram feed|ig feed|instagram)\b/i.test(lower) && !/story/i.test(lower)) {
      platform = 'instagram_feed'; platformLabel = 'Instagram Feed 1:1';
    } else if (/\b(instagram story|ig story|reels|instagram reels)\b/i.test(lower)) {
      platform = 'instagram_story'; platformLabel = 'Instagram Story/Reels 9:16';
    } else if (/\btiktok\b/i.test(lower)) {
      platform = 'tiktok'; platformLabel = 'TikTok 9:16';
    } else if (/\b(shopee|lazada|tiki|sàn|tmđt|thương mại điện tử)\b/i.test(lower)) {
      platform = 'ecommerce'; platformLabel = 'Sàn TMĐT (Shopee/Lazada)';
    } else if (/\b(google|gdn|display)\b/i.test(lower)) {
      platform = 'google_display'; platformLabel = 'Google Display Network';
    } else if (/\b(facebook|fb|meta)\b/i.test(lower)) {
      platform = 'facebook_feed'; platformLabel = 'Facebook';
    }

    // --- Nhận diện Mục tiêu chiến dịch ---
    let goal = '';
    let goalLabel = '';
    if (/\b(bán hàng|chốt đơn|mua ngay|đặt ngay|tăng doanh|conversion|chuyển đổi|ưu đãi|giảm giá|khuyến mãi|flash sale|combo)\b/i.test(lower)) {
      goal = 'sales'; goalLabel = 'Chốt đơn / Bán hàng';
    } else if (/\b(nhận diện|thương hiệu|brand|awareness|ra mắt|khai trương|giới thiệu sản phẩm|launch)\b/i.test(lower)) {
      goal = 'branding'; goalLabel = 'Nhận diện thương hiệu';
    } else if (/\b(traffic|lượng truy cập|click|tăng follow|tăng lượt|engagement|tương tác)\b/i.test(lower)) {
      goal = 'engagement'; goalLabel = 'Tăng tương tác / Traffic';
    } else if (/\b(lead|thu thập|thông tin|đăng ký|form|liên hệ)\b/i.test(lower)) {
      goal = 'lead_gen'; goalLabel = 'Thu thập khách hàng tiềm năng';
    }

    return { platform, goal, platformLabel, goalLabel };
  },

  // ===========================================================================
  // VÒNG 5 ACTIONABLE: HƯỚNG DẪN FIX CỤ THỂ (theo lựa chọn của người dùng)
  // ===========================================================================

  /**
   * Sinh prompt cho các action fix cụ thể (Vòng 5).
   * Người dùng chọn muốn sửa CTA màu hay Typography hay bố cục.
   */
  buildActionableFixPrompt(callName, actionType, platform, goal) {
    const platformCtx = platform ? `Kênh chạy: ${platform}.` : '';
    const goalCtx = goal ? `Mục tiêu: ${goal}.` : '';
    const context = [platformCtx, goalCtx].filter(Boolean).join(' ');

    const prompts = {
      fix_cta_color: `${callName} muốn hướng dẫn chỉnh màu nút CTA và bố cục chữ trên ảnh đang phân tích. ${context}
Hãy chỉ 2 bước cụ thể, khả thi ngay trên Canva/Photoshop: cách chọn màu nút CTA tương phản mạnh với nền ảnh này, và cách giãn khoảng dòng chữ cho dễ đọc. Nếu hợp, có thể gợi ý ngắn một hướng tiếp theo (tự sửa tay hoặc tạo prompt AI vẽ lại).`,

      fix_typography: `${callName} muốn chỉnh bố cục chữ và khoảng cách dòng. ${context}
Hãy hướng dẫn cụ thể: đề xuất line-height phù hợp (khoảng 1.3x) để chữ không bị dính khi đọc trên màn hình điện thoại, và cách xóa bớt chi tiết vụn vặt tạo khoảng thở cho chủ thể chính.`,

      fix_layout: `${callName} muốn chỉnh lại bố cục tổng thể. ${context}
Hãy: mô tả bố cục hiện tại đang mắc lỗi gì (nhồi nhét, thiếu khoảng thở, sai điểm rơi thị giác...); đề xuất sắp xếp lại theo Quy tắc 1/3 — chủ thể, văn bản, CTA đặt ở đâu; chỉ ra 1-2 phần tử nên xóa để tạo khoảng thở, dưới 4 câu.`,

      platform_specs: `${callName} muốn biết thông số kỹ thuật chuẩn cho kênh đang chạy. ${context}
Hãy cung cấp gọn gàng: kích thước ảnh chuẩn (px), tỷ lệ khung hình, giới hạn mật độ chữ nếu có, vùng an toàn cần chừa, và thời gian tối ưu hiển thị nếu là video/story.`
    };

    return prompts[actionType] || null;
  },

  /**
   * PROMPT CHẤM ĐIỂM RUBRIC ĐỊNH LƯỢNG (6 TIÊU CHÍ — TRẢ VỀ JSON THUẦN)
   * Dùng riêng cho lần gọi API thứ 2 sau khi overview đã xong.
   * Trả về JSON schema cứng để ScoringService.parseScoreResponse() xử lý.
   */
  buildScoringPrompt(featureSummary = "", platform = "", industry = "") {
    const techCtx = featureSummary
      ? `\n\n[DỮ LIỆU ĐO ĐẠC THỰC TẾ (GROUND TRUTH)]:\n${featureSummary}\n(Dùng các chỉ số này làm bằng chứng khách quan khi chấm điểm)`
      : "";
    const platformCtx = platform ? `\nKênh phân phối: ${platform}` : "";
    const industryCtx = industry ? `\nNgành hàng: ${industry}` : "";

    return `Hãy chấm điểm định lượng hình ảnh quảng cáo theo 6 tiêu chí dưới đây.${techCtx}${platformCtx}${industryCtx}

RUBRIC CHẤM ĐIỂM (thang 1-10, bước 0.5):

1. visual_impact (Sức hút thị giác 2 giây đầu)
   - 9-10: Điểm rơi thị giác cực mạnh, chủ thể nổi bật tức thì, không cần đọc chữ vẫn hiểu sản phẩm
   - 7-8:  Khá hấp dẫn, chủ thể rõ nhưng cần 1-2s để bắt kịp trọng tâm
   - 5-6:  Trung bình, cần nhìn kỹ hoặc đọc chữ mới hiểu ý chính
   - 3-4:  Yếu, nhiều yếu tố cạnh tranh nhau, ánh nhìn bị phân tán
   - 1-2:  Rất yếu, không có điểm rơi rõ ràng, hỗn loạn thị giác

2. message_clarity (Rõ ràng thông điệp)
   - 9-10: Thông điệp cốt lõi truyền đạt ngay lập tức trong 1 lần nhìn, không mơ hồ
   - 7-8:  Thông điệp rõ ràng nhưng cần đọc qua một lần
   - 5-6:  Có thông điệp nhưng bị pha loãng bởi nội dung phụ
   - 3-4:  Thông điệp mơ hồ, khó xác định ưu đãi/lợi ích chính
   - 1-2:  Không có thông điệp rõ ràng

3. text_hierarchy (Phân cấp chữ — Typography)
   - 9-10: Phân cấp rõ ràng Tiêu đề > Phụ đề > CTA, kích thước và weight đúng vai trò
   - 7-8:  Phân cấp tương đối ổn, có thể cải thiện 1-2 điểm nhỏ
   - 5-6:  Phân cấp mờ nhạt, một số chữ bị lẫn vào nhau về kích thước/màu
   - 3-4:  Chữ cùng kích thước/màu gây khó đọc, thiếu hệ thống
   - 1-2:  Hỗn loạn chữ, không phân cấp

4. layout_space (Bố cục & Khoảng thở — Negative Space)
   - 9-10: Bố cục cân đối, khoảng thở đủ để mắt nghỉ, áp dụng đúng Rule of Thirds
   - 7-8:  Bố cục khá tốt, một vài chỗ hơi chật hoặc lệch
   - 5-6:  Bố cục có vấn đề: nhồi nhét hoặc thiếu khoảng thở ở một vùng quan trọng
   - 3-4:  Nhồi nhét rõ rệt, không có khoảng thở, bố cục căng thẳng
   - 1-2:  Hỗn loạn bố cục, không có trung tâm rõ ràng

5. brand_identity (Nhận diện thương hiệu)
   - 9-10: Logo/màu thương hiệu nhất quán, nhìn là biết ngay thương hiệu nào
   - 7-8:  Có nhận diện thương hiệu nhưng không nổi bật
   - 5-6:  Thương hiệu mờ nhạt, dễ nhầm với đối thủ
   - 3-4:  Rất khó nhận ra thương hiệu, gần như không có hệ thống màu/logo
   - 1-2:  Không có nhận diện thương hiệu

6. cta_effectiveness (Điểm rơi CTA — Call To Action)
   - 9-10: CTA nổi bật tức thì, tương phản ≥ 4.5:1, vị trí đúng vùng thị giác chính
   - 7-8:  CTA khá rõ, cần tinh chỉnh màu hoặc vị trí thêm một chút
   - 5-6:  CTA có nhưng bị lẫn vào nền hoặc đặt sai vùng thị giác
   - 3-4:  CTA rất khó nhận ra, màu trùng nền hoặc quá nhỏ
   - 1-2:  Không có CTA hoặc CTA hoàn toàn vô hiệu

QUAN TRỌNG: Chỉ trả về JSON thuần, KHÔNG thêm bất kỳ văn bản giải thích nào bên ngoài JSON.
Định dạng bắt buộc:
{
  "scores": {
    "visual_impact":     { "score": <số 1-10>, "reason": "<nhận xét ngắn tiếng Việt dưới 60 từ>", "evidence": "<dẫn chứng từ ảnh hoặc từ Ground Truth>" },
    "message_clarity":   { "score": <số 1-10>, "reason": "<nhận xét ngắn tiếng Việt dưới 60 từ>", "evidence": "<dẫn chứng từ ảnh hoặc từ Ground Truth>" },
    "text_hierarchy":    { "score": <số 1-10>, "reason": "<nhận xét ngắn tiếng Việt dưới 60 từ>", "evidence": "<dẫn chứng từ ảnh hoặc từ Ground Truth>" },
    "layout_space":      { "score": <số 1-10>, "reason": "<nhận xét ngắn tiếng Việt dưới 60 từ>", "evidence": "<dẫn chứng từ ảnh hoặc từ Ground Truth>" },
    "brand_identity":    { "score": <số 1-10>, "reason": "<nhận xét ngắn tiếng Việt dưới 60 từ>", "evidence": "<dẫn chứng từ ảnh hoặc từ Ground Truth>" },
    "cta_effectiveness": { "score": <số 1-10>, "reason": "<nhận xét ngắn tiếng Việt dưới 60 từ>", "evidence": "<dẫn chứng từ ảnh hoặc từ Ground Truth>" }
  },
  "total": <trung bình có trọng số, làm tròn 1 chữ số thập phân>
}`;
  },

  // Kiểm tra tên có phải là từ rác, chức danh, vai trò hoặc từ nghi vấn không
  _isInvalidPersonalName(name) {
    if (!name || typeof name !== 'string') return true;
    const lower = name.trim().toLowerCase();
    if (!lower) return true;
    if (/^(food|quán ăn|đồ ăn|shop|fb|facebook|tiktok|ads|marketing|admin|designer|marketer|freelancer|founder|ceo|khách|khách hàng|người dùng|người mới|sinh viên|học sinh|chủ shop|chủ quán|gì|ai|nào|đâu|sao|gì cũng được)$/i.test(lower)) return true;
    if (/(?:^|\s)(quán|shop|chủ|áo|váy|đầm|son|kem|mỹ phẩm|thời trang|bán|mua|sản phẩm|quảng cáo|banner|feed|story|thiết kế|kinh doanh|doanh nghiệp|cửa hàng|người bán|người mới|sinh viên|học sinh|gì|designer|marketer|admin|freelancer|founder|ceo|marketing)(?:$|\s)/i.test(lower)) return true;
    if (lower.split(/\s+/).length > 3) return true;
    return false;
  },

  // Danh từ chỉ tên riêng viết trần (vd: user chỉ trả lời "Tuấn" sau khi được hỏi tên)
  detectBareName(rawText) {
    const t = String(rawText || '').trim();
    if (!t || t.length > 30 || /[0-9@._!?,;:"'“”()\-–—]/.test(t)) return null;
    const words = t.split(/\s+/).filter(Boolean);
    if (!words.length || words.length > 4) return null;
    if (!/^[\p{L}\s]+$/u.test(t)) return null;
    const lower = t.toLowerCase();
    if (this._isInvalidPersonalName(t)) return null;
    if (/^(bạn|hello|hi|hey|xin chào|chào|chào bạn|ok|okay|ừ|uh|dạ|vâng|không|có|được|thanks|thank|cảm ơn|alo|ê|yo|sup|test|thử)$/i.test(lower)) return null;
    // Tên người thường viết hoa chữ đầu mỗi từ — tránh nhận nhầm câu thường
    const capitalized = words.every(w => /^\p{Lu}/u.test(w) || w.length <= 2);
    if (!capitalized && !/^\p{Lu}/u.test(t)) return null;
    const parsed = this.extractSmartName(t);
    return parsed.mainName || t;
  },

  // Lấy tên ngẫu nhiên trong danh sách biến thể để xưng hô tự nhiên (bảo vệ tuyệt đối khỏi từ ngữ rác)
  getDynamicCallName(variations, fallbackName = "bạn") {
    const isBadName = (name) => this._isInvalidPersonalName(name);

    if (!variations || variations.length === 0) {
      return isBadName(fallbackName) ? "bạn" : fallbackName;
    }
    const cleanVariations = variations.filter(v => !isBadName(v));
    if (cleanVariations.length === 0) {
      return isBadName(fallbackName) ? "bạn" : fallbackName;
    }
    const randomIndex = Math.floor(Math.random() * cleanVariations.length);
    return cleanVariations[randomIndex];
  }
};

window.PersonaPrompt = PersonaPrompt;

// =============================================================================
// CÔNG CỤ KIỂM THỬ HỘI THOẠI TRỰC TIẾP TRÊN TRÌNH DUYỆT (BROWSER CONSOLE RUNNER)
// Gõ runDialogueStressTest() trong Console (F12) để chạy đánh giá tự động
// =============================================================================
window.runDialogueStressTest = function() {
  console.log("%c[ADVISION EVALS] Đang chạy bộ kiểm định chất lượng hội thoại...", "color: #DA7756; font-weight: bold; font-size: 13px;");
  const tests = [
    { name: "Chống nhận nhầm 'food' thành tên riêng", pass: !PersonaPrompt.detectContextFromText("food").userName && PersonaPrompt.getDynamicCallName(["food"], "bạn") === "bạn" },
    { name: "Chống nhận nhầm 'quán ăn' thành tên riêng", pass: !PersonaPrompt.detectContextFromText("quán ăn").userName && PersonaPrompt.getDynamicCallName(["quán ăn"], "bạn") === "bạn" },
    { name: "Trích xuất đúng tên: 'mình tên là Tuấn'", pass: PersonaPrompt.detectContextFromText("mình tên là Tuấn").userName === "Tuấn" },
    { name: "Trích xuất đúng tên: 'cứ gọi mình là Minh nhé'", pass: PersonaPrompt.detectContextFromText("cứ gọi mình là Minh nhé").userName === "Minh" },
    { name: "Nhận diện đúng ngành F&B từ 'food'", pass: PersonaPrompt.detectContextFromText("food").userIndustry === "F&B / Ẩm thực" },
    { name: "Nhận diện đúng F&B từ câu không có dấu cuối 'mình bán đồ ăn'", pass: PersonaPrompt.detectContextFromText("mình bán đồ ăn").userIndustry === "F&B / Ẩm thực" },
    { name: "Nhận diện đúng Bất động sản từ 'bán căn hộ chung cư'", pass: PersonaPrompt.detectContextFromText("bán căn hộ chung cư").userIndustry === "Bất động sản" },
    { name: "Nhận diện đúng kênh Facebook từ 'chạy fb feed 1:1'", pass: PersonaPrompt.detectContextFromText("chạy fb feed 1:1").userPlatform === "Facebook & Instagram" },
    { name: "Bắt đúng ý định xuất báo cáo: 'cho mình xin báo cáo thẩm định'", pass: /\b(xuất báo cáo|cho mình xin báo cáo|lấy báo cáo|tổng hợp báo cáo|báo cáo thẩm định|tải báo cáo|in báo cáo|file pdf|xuất pdf)\b/i.test("cho mình xin báo cáo thẩm định") },
    { name: "Không kích hoạt nhầm xuất báo cáo với 'làm sao để tăng điểm'", pass: !/\b(xuất báo cáo|cho mình xin báo cáo|lấy báo cáo|tổng hợp báo cáo|báo cáo thẩm định|tải báo cáo|in báo cáo|file pdf|xuất pdf)\b/i.test("làm sao để tăng điểm") },
    { name: "sanitizeStrictRules không thay nhầm chữ 'abandoned'", pass: !window.UIController?.sanitizeStrictRules("abandoned banner").includes("abandonedảnh quảng cáo") },
    { name: "sanitizeStrictRules thay đúng 'banner' đứng riêng", pass: window.UIController?.sanitizeStrictRules("Mình xem banner rồi.").includes("hình ảnh quảng cáo") },
    { name: "System Prompt không chứa hướng dẫn cứng 'CHƯA gửi hình ảnh nào'", pass: !PersonaPrompt.getConversationalSystemPrompt("Tuấn").includes("CHƯA gửi hình ảnh nào") }
  ];

  console.table(tests.map(t => ({ "Tiêu chuẩn kiểm định": t.name, "Kết quả": t.pass ? "✅ PASS" : "❌ FAIL" })));
  const passCount = tests.filter(t => t.pass).length;
  console.log(`%c[KẾT QUẢ]: ${passCount}/${tests.length} tiêu chuẩn đạt chuẩn (${((passCount/tests.length)*100).toFixed(0)}%)`, "color: #10b981; font-weight: bold; font-size: 12px;");
  return { total: tests.length, passed: passCount, passRate: passCount / tests.length };
};
