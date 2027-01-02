/**
 * ADVISION AI - BỘ ĐIỀU PHỐI TRUNG TÂM (MAIN CONTROLLER)
 * Kết nối các mô-đun: AdvConfig, RulesService, PersonaPrompt, ApiService, UIController
 */

const AppController = {
  // Trạng thái phiên làm việc (Session State)
  state: {
    userName: (() => { try { return localStorage.getItem(AdvConfig.STORAGE_KEYS.USER_NAME) || ""; } catch(e) { return ""; } })(),
    userIndustry: (() => { try { return localStorage.getItem(AdvConfig.STORAGE_KEYS.USER_INDUSTRY) || ""; } catch(e) { return ""; } })(),
    userPlatform: (() => { try { return localStorage.getItem('adv_user_platform') || ""; } catch(e) { return ""; } })(),
    nameVariations: (() => {
      try {
        const item = localStorage.getItem(AdvConfig.STORAGE_KEYS.NAME_VARIATIONS);
        return item ? JSON.parse(item) : [];
      } catch (e) {
        return [];
      }
    })(),
    attachedImages: [],
    activeImageData: null,
    conversationHistory: [],
    // Trạng thái phiên: 'idle' (chưa có ảnh), 'image_overview' (đã có ảnh), 'deep_dive', 'actionable'
    conversationStage: 'idle',
    // Gắn toàn bộ danh sách ảnh trong phiên hiện tại (phục vụ so sánh A/B đa ảnh)
    sessionImages: [],
    pendingRedesign: false,
    campaignGoal: (() => { try { return localStorage.getItem('adv_campaign_goal') || ""; } catch(e) { return ""; } })(),
    currentSessionId: 'sess-' + Date.now(),
    lastFailedRequest: null    // Lưu lại request để retry khi lỗi API
  },

  // Khởi động toàn bộ hệ thống
  init() {
    try {
      const currentUser = (window.SidebarController && window.SidebarController.getCurrentUser()) 
        || (window.StorageService ? window.StorageService.getCurrentUser() : null);
      const route = window.AppRouter.getCurrentRoute();

      // NẾU LÀ GUEST (CHƯA ĐĂNG NHẬP): Luôn làm mới hoàn toàn khi reload (F5) trang web!
      // Giúp hàng trăm Guest cùng dùng website hoàn toàn độc lập, không vướng rác cũ.
      if (!currentUser) {
        this.state.userName = "";
        this.state.userIndustry = "";
        this.state.userPlatform = "";
        this.state.campaignGoal = "";
        this.state.attachedImages = [];
        this.state.activeImageData = null;
        this.state.conversationHistory = [];
        this.state.conversationStage = 'idle';
        this.state.currentSessionId = 'sess-' + Date.now();
        this.clearAllAttachments();

        try {
          localStorage.removeItem(AdvConfig.STORAGE_KEYS.USER_NAME);
          localStorage.removeItem(AdvConfig.STORAGE_KEYS.USER_INDUSTRY);
          localStorage.removeItem(AdvConfig.STORAGE_KEYS.NAME_VARIATIONS);
          localStorage.removeItem('adv_user_platform');
          localStorage.removeItem('adv_campaign_goal');
        } catch(e) {}

      } else {
        this.state.userName = currentUser.name || "";
        if (/^(food|quán ăn|đồ ăn|shop|fb)$/i.test(this.state.userName.trim())) {
          this.state.userName = "";
        }
      }

      UIController.initModals();
      this.bindEvents();
      this.updateSystemStatus();
      // Server env có thể đã cấu hình sẵn AI key -> refresh trạng thái khi health check xong
      AdvConfig.refreshServerStatus().then(() => this.updateSystemStatus());

      if (route.name !== 'chat' && route.name !== 'share') {
        if (!currentUser) {
          this.playInitialGreeting();
        } else {
          const callName = (window.PersonaPrompt && PersonaPrompt.getDynamicCallName)
            ? PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName)
            : (this.state.userName || "bạn");

          const welcomeBack = [
            `Chào ${callName}, phiên chat mới rồi.`,
            "Bạn gửi ảnh cần thẩm định hoặc hỏi mình về thiết kế quảng cáo nhé."
          ];
          UIController.streamLines(welcomeBack);
        }
      }

      window.AppRouter.emitCurrent();
    } catch (err) {
      console.error("AdVision Init Error:", err);
      this.playInitialGreeting();
    }
  },

  // Đồng bộ trạng thái giao diện và API
  updateSystemStatus() {
    const key = AdvConfig.getEffectiveApiKey();
    if (UIController.elements.inputApiKey) {
      UIController.elements.inputApiKey.value = key;
    }
    const localUrlEl = document.getElementById('input-local-model-url');
    const localChkEl = document.getElementById('chk-use-local-model');
    const radioLocal = document.getElementById('radio-mode-local');
    const radioCloud = document.getElementById('radio-mode-cloud');
    const useLocal = AdvConfig.isLocalModelEnabled();
    if (localUrlEl) localUrlEl.value = AdvConfig.getLocalModelUrl();
    const localAdvanced = document.getElementById('local-model-advanced');
    const isLocalHost = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(location.hostname);
    if (localAdvanced) localAdvanced.classList.toggle('hidden', !(AdvConfig.isAdminUser() || isLocalHost));
    if (localChkEl) localChkEl.checked = useLocal;
    if (radioLocal) radioLocal.checked = useLocal;
    if (radioCloud) radioCloud.checked = !useLocal;
    const pillLabel = document.getElementById('engine-pill-label');
    const pillDot = document.getElementById('engine-pill-dot');
    if (pillLabel) pillLabel.textContent = useLocal ? 'Local AI' : 'Cloud API';
    if (pillDot) {
      pillDot.classList.toggle('bg-amber-500', useLocal);
      pillDot.classList.toggle('bg-emerald-500', !useLocal);
    }
    this._refreshLocalModelStatus();
    UIController.updateApiStatusIndicator(AdvConfig.hasAiAccess());
    UIController.updateUserBadge(this.state.userName, this.state.userIndustry, this.state.userPlatform);
    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);

    UIController.updateInputPlaceholder(
      this.state.userName, this.state.userIndustry, callName,
      this.state.attachedImages.length, this.state.conversationStage
    );

    // Hiển thị/ẩn thanh gợi ý cài đặt API Key trong toolbar nhập liệu
    const noKeyBar = document.getElementById('no-key-hint-bar');
    if (noKeyBar) {
      if (!AdvConfig.hasAiAccess()) {
        noKeyBar.classList.remove('hidden');
        // Gắn sự kiện cho nút inline một lần duy nhất
        const inlineBtn = document.getElementById('btn-inline-setup-key');
        if (inlineBtn && !inlineBtn.dataset.bound) {
          inlineBtn.dataset.bound = '1';
          inlineBtn.addEventListener('click', () => window.AppRouter.navigate('/settings/api'));
        }
      } else {
        noKeyBar.classList.add('hidden');
      }
    }
  },

  // Lời chào mở đầu (đa dạng ngẫu nhiên tự nhiên + Adaptive Delay)
  async playInitialGreeting() {
    this._isGreetingStreaming = true;
    try {
      UIController.cancelActiveStream?.();
      UIController.elements.chatContainer.innerHTML = '';
      UIController.showTypingIndicator();
      await UIController.waitAdaptiveDelay(0, 280);
      if (!this._isGreetingStreaming) return;
      UIController.hideTypingIndicator();
      const knownName = this.state.userName && !/^(food|quán ăn|đồ ăn|shop|fb)$/i.test(this.state.userName) ? this.state.userName : '';
      const greetingLines = (window.PersonaPrompt && PersonaPrompt.getInitialGreetingLines)
        ? PersonaPrompt.getInitialGreetingLines(knownName)
        : [
            knownName ? `Chào ${knownName}, mình là Hoàng An.` : "Chào bạn, mình là Hoàng An.",
            "Mình là chuyên gia thẩm định hình ảnh quảng cáo, đánh giá tổng thể, chỉ ra điểm cần cải thiện và gợi ý cách chỉnh sửa cụ thể.",
            "Bạn gửi ảnh cần thẩm định hoặc hỏi mình bất cứ điều gì về thiết kế quảng cáo nhé."
          ];
      await UIController.streamLines(greetingLines);
      if (!this._isGreetingStreaming) return;
      // Lưu lời chào vào lịch sử để phiên chat luôn đầy đủ từ đầu
      this.state.conversationHistory.push({ role: 'model', text: greetingLines.join('\n') });
    } finally {
      this._isGreetingStreaming = false;
    }

    // Hiển thị gợi ý cài đặt API Key nếu chưa có nguồn AI nào (user key hoặc server env)
    await AdvConfig.refreshServerStatus();
    if (!AdvConfig.hasAiAccess()) {
      const keyHintHtml = `
        <div class="my-3 mx-auto max-w-lg">
          <div class="flex items-start gap-3 p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50">
            <span class="text-amber-500 mt-0.5 shrink-0"><i class="fa-solid fa-key text-sm"></i></span>
            <div class="flex-1 min-w-0">
              <p class="text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">Cần cài đặt API Key để phân tích ảnh</p>
              <p class="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">Bạn cần một mã Gemini API Key miễn phí để AI hoạt động. Lấy mã tại <a href="https://aistudio.google.com/app/apikey" target="_blank" class="underline font-semibold">Google AI Studio</a>, rồi dán vào mục <strong>Cài đặt API Key</strong> trong menu góc dưới bên trái.</p>
              <button type="button" id="btn-setup-api-key-hint" class="mt-2 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold transition-all shadow-sm">
                <i class="fa-solid fa-sliders mr-1"></i>Mở cài đặt API Key ngay
              </button>
            </div>
          </div>
        </div>`;
      UIController.appendRawHtml(keyHintHtml);
      // Gắn sự kiện cho nút trong banner
      document.getElementById('btn-setup-api-key-hint')?.addEventListener('click', () => {
        window.AppRouter.navigate('/settings/api');
      });
    }
  },

  /**
   * Wrapper đo thời gian gọi API và áp dụng Adaptive Delay:
   * - Nếu API trả lời nhanh (hoặc Cache HIT 0ms) < minDelayMs -> chờ nốt phần bù.
   * - Nếu API trả lời chậm hơn minDelayMs -> bỏ qua delay, hiển thị ngay lập tức!
   */
  async _callWithAdaptiveDelay(asyncFn, minDelayMs = UIController.DEFAULT_MIN_THINK_MS) {
    const start = performance.now();
    const result = await asyncFn();
    await UIController.waitAdaptiveDelay(performance.now() - start, minDelayMs);
    return result;
  },

  // Đăng ký các sự kiện tương tác
  bindEvents() {
    const { chatForm, btnAttachImage, fileInput, btnClearAllAttachments, btnSaveKey, inputApiKey, apiModal } = UIController.elements;

    // Sự kiện đính kèm hình ảnh
    if (btnAttachImage && fileInput) {
      btnAttachImage.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          this.handleIncomingFiles(e.target.files);
        }
      });
    }

    if (btnClearAllAttachments) {
      btnClearAllAttachments.addEventListener('click', () => this.clearAllAttachments());
    }

    const enginePill = document.getElementById('btn-engine-pill');
    if (enginePill && !enginePill.dataset.bound) {
      enginePill.dataset.bound = '1';
      enginePill.addEventListener('click', () => {
        if (apiModal) apiModal.classList.remove('hidden');
        this.updateSystemStatus();
      });
    }
    document.querySelectorAll('input[name="ai-mode"]').forEach((r) => {
      if (r.dataset.bound) return;
      r.dataset.bound = '1';
      r.addEventListener('change', () => {
        const chk = document.getElementById('chk-use-local-model');
        if (chk) chk.checked = r.value === 'local' && r.checked;
        if (r.value === 'local' && r.checked) this._refreshLocalModelStatus();
      });
    });

    // Lưu cài đặt chế độ (Local AI hoặc Cloud API)
    if (btnSaveKey && inputApiKey) {
      btnSaveKey.addEventListener('click', () => {
        const key = inputApiKey.value.trim();
        if (key && !key.startsWith('AIza') && !key.startsWith('sk-')) {
          alert('Mã API Key không đúng định dạng (Gemini thường bắt đầu bằng AIza..., OpenAI bắt đầu bằng sk-...).');
          return;
        }
        if (key) {
          localStorage.setItem(AdvConfig.STORAGE_KEYS.API_KEY, key);
        } else {
          localStorage.removeItem(AdvConfig.STORAGE_KEYS.API_KEY);
        }
        const localUrlEl = document.getElementById('input-local-model-url');
        const localChkEl = document.getElementById('chk-use-local-model');
        const radioLocal = document.getElementById('radio-mode-local');
        const isLocalHost = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(location.hostname);
        if (localUrlEl && (AdvConfig.isAdminUser() || isLocalHost)) {
          const u = localUrlEl.value.trim().replace(/\/+$/, '');
          if (u) localStorage.setItem(AdvConfig.STORAGE_KEYS.LOCAL_MODEL_URL, u);
          else localStorage.removeItem(AdvConfig.STORAGE_KEYS.LOCAL_MODEL_URL);
        }
        const nextLocal = radioLocal ? radioLocal.checked : !!(localChkEl && localChkEl.checked);
        if (localChkEl) localChkEl.checked = nextLocal;
        localStorage.setItem(AdvConfig.STORAGE_KEYS.USE_LOCAL_MODEL, nextLocal ? '1' : '0');
        if (apiModal) apiModal.classList.add('hidden');
        window.AppRouter.navigate('/', { replace: true });
        this.updateSystemStatus();
        const toast = document.createElement('div');
        toast.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#181816] text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg z-[9999] border border-[#2C2B27]';
        toast.textContent = nextLocal ? 'Đã chuyển sang chế độ Local AI.' : (key ? 'Đã lưu Cloud API Key.' : 'Đang dùng chế độ Cloud API.');
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2600);
      });
    }

    // Sự kiện submit khung chat
    if (chatForm) {
      chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleChatSubmit();
      });
    }

    // Dán ảnh trực tiếp từ Clipboard (Ctrl + V)
    document.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length > 0) {
        this.handleIncomingFiles(imageFiles);
      }
    });

    // Kéo - thả hình ảnh trực tiếp vào giao diện
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        const imageFiles = Array.from(e.dataTransfer.files).filter(f => f.type && f.type.startsWith('image/'));
        if (imageFiles.length > 0) {
          this.handleIncomingFiles(imageFiles);
        }
      }
    });
  },

  // Nén/resize ảnh lớn (>1.2MB hoặc >1440px) bằng Canvas để tiết kiệm dung lượng IndexedDB & token
  _compressImageIfNeeded(dataUrl, mimeType, sizeBytes) {
    return new Promise((resolve) => {
      if (sizeBytes <= 1.2 * 1024 * 1024) {
        resolve({ dataUrl, mimeType, base64: dataUrl.split(',')[1], size: sizeBytes });
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 1440;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w <= maxDim && h <= maxDim && sizeBytes <= 1.5 * 1024 * 1024) {
          resolve({ dataUrl, mimeType, base64: dataUrl.split(',')[1], size: sizeBytes });
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(w, h));
        w = Math.round(w * scale);
        h = Math.round(h * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const outUrl = canvas.toDataURL('image/jpeg', 0.88);
        const outBase64 = outUrl.split(',')[1] || '';
        resolve({
          dataUrl: outUrl,
          mimeType: 'image/jpeg',
          base64: outBase64,
          size: Math.round((outBase64.length * 3) / 4)
        });
      };
      img.onerror = () => resolve({ dataUrl, mimeType, base64: dataUrl.split(',')[1], size: sizeBytes });
      img.src = dataUrl;
    });
  },

  // Xử lý nạp các file ảnh tải lên
  handleIncomingFiles(files) {
    const validFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (validFiles.length === 0) {
      alert('Vui lòng chọn các file hình ảnh hợp lệ (.png, .jpg, .jpeg, .webp)');
      return;
    }

    let loaded = 0;
    for (const file of validFiles) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const compressed = await this._compressImageIfNeeded(e.target.result, file.type, file.size);
        const rawImgObj = {
          fileName: file.name,
          mimeType: compressed.mimeType,
          size: compressed.size,
          base64: compressed.base64,
          dataUrl: compressed.dataUrl
        };

        // Trích xuất đặc trưng vật lý & tỷ lệ khung hình
        let features = null;
        if (window.ImageFeatureExtractor) {
          try {
            features = await window.ImageFeatureExtractor.extractFeatures(rawImgObj);
          } catch (err) {
            console.warn("Không trích xuất được metadata ảnh:", err);
          }
        }

        rawImgObj.features = features;
        this.state.attachedImages.push(rawImgObj);

        loaded++;
        if (loaded === validFiles.length) {
          UIController.renderAttachmentPreviews(this.state.attachedImages);
          const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);
          UIController.updateInputPlaceholder(this.state.userName, this.state.userIndustry, callName, this.state.attachedImages.length);
        }
      };
      reader.readAsDataURL(file);
    }
  },

  // Xóa 1 ảnh trong danh sách đính kèm
  removeAttachmentByIndex(index) {
    this.state.attachedImages.splice(index, 1);
    UIController.renderAttachmentPreviews(this.state.attachedImages);
    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);
    UIController.updateInputPlaceholder(this.state.userName, this.state.userIndustry, callName, this.state.attachedImages.length);
  },

  // Xóa toàn bộ ảnh đính kèm
  clearAllAttachments() {
    this.state.attachedImages = [];
    UIController.renderAttachmentPreviews(this.state.attachedImages);
    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);
    UIController.updateInputPlaceholder(this.state.userName, this.state.userIndustry, callName, 0);
  },

  // Kích hoạt phản hồi nhanh từ các nút gợi ý (hỗ trợ cả topic key lẫn free text)
  triggerQuickAction(actionKey) {
    if (actionKey === '__retry__') return; // legacy, không dùng nữa

    // Xử lý nút Thử lại động (ID bắt đầu bằng "retry-btn-")
    if (actionKey && actionKey.startsWith('retry-btn-')) {
      const retryFn = this._pendingRetryActions && this._pendingRetryActions[actionKey];
      if (typeof retryFn === 'function') {
        delete this._pendingRetryActions[actionKey];
        retryFn();
      }
      return;
    }

    if (actionKey === '__attach__') {
      const fileInput = UIController.elements.fileInput;
      if (fileInput) fileInput.click();
      return;
    }
    const chatInput = UIController.elements.chatInput;
    if (!chatInput) return;

    // Industry quick actions (Vòng 1 Onboarding)
    const industryMap = {
      'industry_fnb':     'Mình đang chuẩn bị chạy ads cho ngành đồ ăn thức uống',
      'industry_fashion': 'Mình đang chuẩn bị chạy ads thời trang',
      'industry_beauty':  'Mình đang chuẩn bị chạy ads mỹ phẩm làm đẹp',
      'industry_tech':    'Mình đang chuẩn bị chạy ads sản phẩm công nghệ'
    };
    if (industryMap[actionKey]) {
      chatInput.value = industryMap[actionKey];
      this.handleChatSubmit();
      return;
    }

    // Briefing quick actions: chọn kênh phân phối & mục tiêu
    const briefingPlatformMap = {
      'briefing_fb_sales':   'Mình chạy Facebook Feed, ảnh vuông, muốn đẩy mạnh ưu đãi combo giảm 30% để khách bấm đặt hàng luôn.',
      'briefing_fb_launch':  'Mình chạy Facebook Feed 1:1, mục tiêu ra mắt sản phẩm mới',
      'briefing_fb_feed':    'Mình chạy Facebook Feed, ảnh vuông 1:1',
      'briefing_ig_story':   'Mình chạy Instagram Story 9:16',
      'briefing_tiktok':     'Mình chạy TikTok 9:16 dạng video ngắn ưu đãi',
      'briefing_ecommerce':  'Mình chạy trên Shopee/Lazada'
    };
    if (briefingPlatformMap[actionKey]) {
      chatInput.value = briefingPlatformMap[actionKey];
      this.handleChatSubmit();
      return;
    }

    // Chấm điểm định lượng Rubric 6 tiêu chí
    if (actionKey === 'rubric_score') {
      this.handleRubricScore();
      return;
    }

    // So sánh đối đầu A/B giữa các hình ảnh
    if (actionKey === 'compare_ab' || actionKey === 'compare') {
      this.handleCompareAB();
      return;
    }

    // Xuất báo cáo thẩm định dạng PDF
    if (actionKey === 'export_pdf') {
      this.handleExportPdf();
      return;
    }

    // Actionable fix quick actions (Vòng 5)
    const actionableKeys = ['fix_cta_color', 'fix_typography', 'fix_layout', 'platform_specs'];
    if (actionableKeys.includes(actionKey)) {
      this.handleActionableFix(actionKey);
      return;
    }

    // Khi là topic key thì xử lý theo flow hội thoại chuyên sâu
    const topicKeys = [
      'first_impression', 'strengths', 'weaknesses', 'fix_order',
      'layout', 'typography', 'pros_cons', 'suggestions',
      'platform_fb', 'platform_tiktok', 'redesign_prompt', 'compare', 'regions'
    ];
    if (topicKeys.includes(actionKey)) {
      this.handleFollowUpTopic(actionKey);
      return;
    }

    // Free text: điền vào input và gửi bình thường
    chatInput.value = actionKey;
    this.handleChatSubmit();
  },

  // Hiển thị lỗi API với nút Thử lại trực quan
  showApiError(errorMsg, retryFn) {
    const isMissingKey = /chưa cấu hình API Key|API key not valid|API_KEY_INVALID/i.test(errorMsg || '');
    if (isMissingKey && UIController.elements.apiModal) {
      UIController.elements.apiModal.classList.remove('hidden');
    }
    const isHighDemand = /high demand|spikes in demand|503|overloaded|quota|resource exhausted/i.test(errorMsg);
    const isTimeout = /Hết thời gian chờ/i.test(errorMsg);
    const lines = isMissingKey ? [
      "Hệ thống chưa có mã **API Key** kết nối AI hợp lệ.",
      "Bạn hãy nhập khóa API trong cửa sổ vừa mở (lấy miễn phí tại Google AI Studio) rồi bấm **Thử lại ngay** nhé!"
    ] : isHighDemand ? [
      "Máy chủ AI của Google đang có lượng truy cập tăng đột biến.",
      "Hiện tượng này thường chỉ kéo dài vài giây. Bạn chờ một chút rồi bấm nút bên dưới để mình tiếp tục nhé!"
    ] : isTimeout ? [
      "Kết nối tới AI mất quá nhiều thời gian, có thể do mạng chậm hoặc máy chủ bận.",
      "Bạn thử lại ngay hoặc kiểm tra kết nối mạng nhé."
    ] : [
      "Mình gặp chút gián đoạn kết nối khi xử lý yêu cầu.",
      "Bạn vui lòng kiểm tra lại kết nối mạng hoặc mã API Key, rồi bấm Thử lại giúp mình nhé."
    ];

    // Tạo ID duy nhất cho nút Thử lại để gắn hàm retry đúng
    const retryId = 'retry-btn-' + Date.now();
    const retryActions = [{ text: '🔄 Thử lại ngay', action: retryId }];
    UIController.streamLines(lines, retryActions).then(() => {
      // Lưu hàm retry tạm vào AppController để triggerQuickAction tìm ra
      AppController._pendingRetryActions = AppController._pendingRetryActions || {};
      AppController._pendingRetryActions[retryId] = retryFn;
    });
  },

  // Helper đồng bộ lưu phiên hiện tại vào IndexedDB (dùng chung cho mọi luồng chat)
  _persistCurrentSession(firstUserText = '') {
    try {
      if (window.SidebarController) {
        const smartTitle = this.generateSmartTitle({
          activeImageData: this.state.activeImageData,
          conversationHistory: this.state.conversationHistory,
          firstUserText,
          userIndustry: this.state.userIndustry
        });
        window.SidebarController.addSession({
          id: this.state.currentSessionId,
          title: smartTitle,
          activeImageData: this.state.activeImageData,
          conversationHistory: this.state.conversationHistory,
          stage: this.state.conversationStage
        });
      }
    } catch (e) {}
  },

  // Helper tổng hợp Vision System Prompt kèm Agent Planner & Dynamic RAG.
  // Lưu ý kiến trúc: KHÔNG inject telemetry/audit đo cục bộ vào prompt — VLM
  // phải tự đánh giá ảnh trực tiếp; số đo cục bộ chỉ dùng cho UI card và
  // Claim Verification sau phản hồi (tránh neo kết quả & giữ provenance rõ ràng).
  _buildVisionSystemPromptWithRag(callName, features = null, userQuery = '') {
    let ragContext = '';
    this._lastRagMeta = null;
    if (window.RulesService && typeof window.RulesService.buildRagContext === 'function') {
      const ctx = {
        features: features || (this.state.activeImageData ? this.state.activeImageData.features : null),
        userQuery,
        platform: this.state.userPlatform,
        campaignGoal: this.state.campaignGoal
      };
      ragContext = window.RulesService.buildRagContext(ctx);
      try {
        const plan = window.RulesService.planAnalysis(ctx);
        const rules = window.RulesService.retrieveRelevantRules({ ...ctx, plan }, 4);
        this._lastRagMeta = {
          platform: this.state.userPlatform || '',
          totalRules: (window.RulesService.rules || []).length,
          rules
        };
      } catch (e) { }
    }
    return PersonaPrompt.getVisionSystemPrompt(
      callName, this.state.userIndustry, this.state.userPlatform, this.state.campaignGoal, ragContext
    );
  },

  // Claim Verification Layer: đối chiếu nhận xét định lượng của VLM với số đo
  // cục bộ SAU khi nhận response — chạy ngầm để lưu bằng chứng cho báo cáo.
  _verifyClaims(responseText, img) {
    if (!window.ClaimVerifier || !img || !img.features || !img.features.telemetry || !responseText) return null;
    const result = window.ClaimVerifier.verify(responseText, img.features, {
      platform: this.state.userPlatform,
      campaignGoal: this.state.campaignGoal
    });
    img.claimVerification = result;
    return result;
  },

  // Hành động tự chủ của Agent (Self-Correction):
  // Nếu ClaimVerifier phát hiện VLM nói mâu thuẫn với số đo thật & Sổ tay,
  // tự động yêu cầu VLM hiệu chỉnh 1 lần trước khi trả kết quả cho người dùng.
  async _verifyAndSelfCorrect(responseText, img, { apiKey, systemPrompt } = {}) {
    const initial = this._verifyClaims(responseText, img);
    const selfCorrection = { triggered: false, beforeContradicted: 0, afterContradicted: 0 };
    if (!initial || !initial.summary || initial.summary.contradicted === 0 || (!apiKey && !AdvConfig._serverAiConfigured) || AdvConfig.isLocalModelEnabled()) {
      return { text: responseText, verification: initial, selfCorrection };
    }

    const contradicted = (initial.claims || []).filter(c => c.verdict === 'contradicted').slice(0, 4);
    if (!contradicted.length) {
      return { text: responseText, verification: initial, selfCorrection };
    }

    selfCorrection.triggered = true;
    selfCorrection.beforeContradicted = initial.summary.contradicted;

    const mismatchBlock = contradicted.map((c, idx) =>
      `${idx + 1}. Nhận định vừa viết: "${c.sentence}" -> Mâu thuẫn với số đo thực tế & Sổ tay: ${c.detail}`
    ).join('\n');

    const fixInstruction = `[TỰ KIỂM CHỨNG AGENT - YÊU CẦU HIỆU CHỈNH]:
Phản hồi vừa tạo có ${contradicted.length} điểm mâu thuẫn với số đo pixel thực tế từ Local CV và Sổ tay quy chuẩn:
${mismatchBlock}

Hãy viết lại câu trả lời hoàn chỉnh cho người dùng:
- Sửa các điểm mâu thuẫn trên cho khớp đúng với số đo thực tế.
- Giữ nguyên các nhận xét đúng còn lại và giữ giọng điệu tự nhiên của Hoàng An.
- Không nhắc đến thông báo hệ thống này trong câu trả lời.`;

    try {
      const tempHistory = [...(this.state.conversationHistory || []), { role: 'model', text: responseText }];
      const corrected = await this._callWithAdaptiveDelay(() => ApiService.chatNextTurn({
        apiKey: apiKey || AdvConfig.getEffectiveApiKey(),
        text: fixInstruction,
        systemPrompt: systemPrompt || PersonaPrompt.getConversationalSystemPrompt(),
        conversationHistory: tempHistory,
        activeImageData: img
      }));
      if (corrected && corrected.trim()) {
        const after = this._verifyClaims(corrected, img);
        selfCorrection.afterContradicted = after && after.summary ? after.summary.contradicted : 0;
        return { text: corrected, verification: after, selfCorrection };
      }
    } catch (e) {
      console.warn('[Agent Self-Correction] Bỏ qua hiệu chỉnh do lỗi API:', e.message);
    }

    selfCorrection.afterContradicted = initial.summary.contradicted;
    return { text: responseText, verification: initial, selfCorrection };
  },

  _renderAdminPipelineIfAllowed(img, verification, selfCorrection) {
    if (!window.AdvConfig || !AdvConfig.isAdminUser || !AdvConfig.isAdminUser()) return;
    if (!window.AdminInspector || !UIController.appendRawHtml) return;
    const logs = (window.ApiService && ApiService.getTelemetryLogs) ? ApiService.getTelemetryLogs() : [];
    const apiLog = logs.length ? logs[logs.length - 1] : null;
    const html = window.AdminInspector.renderPipelineDrawer({
      img,
      ragMeta: this._lastRagMeta || null,
      apiLog,
      verification,
      selfCorrection
    });
    if (html) UIController.appendRawHtml(html);
  },

  // Nhận diện ý định người dùng muốn xem khoanh vùng lỗi trực quan trên ảnh
  _wantsRegionView(text = '') {
    const s = (text || '').normalize('NFC').toLowerCase();
    return /(?:khoanh(?:\s+vùng)?|đánh dấu|chỉ ra (?:vị trí|vùng|chỗ)|vị trí (?:lỗi|cần sửa|cần cải thiện|cần chú ý)|vùng (?:nào )?(?:lỗi|cần sửa|cần cải thiện|cần chú ý)|ở đâu (?:lỗi|sai|cần sửa)|trên ảnh (?:ở )?đâu|xem (?:các )?vùng)/u.test(s);
  },

  async _refreshLocalModelStatus() {
    const el = document.getElementById('local-model-status');
    if (!el) return;
    const enabled = AdvConfig.isLocalModelEnabled();
    const url = AdvConfig.getLocalModelUrl();
    const token = (this._localStatusToken || 0) + 1;
    this._localStatusToken = token;
    if (!enabled) { el.textContent = ''; return; }
    if (!url) { el.textContent = 'Mô hình tự huấn luyện chưa được kết nối.'; return; }
    el.textContent = 'Đang kiểm tra kết nối mô hình...';
    try {
      const res = await fetch(url + '/health', { signal: AbortSignal.timeout(5000), cache: 'no-store' });
      const data = res.ok ? await res.json() : null;
      if (this._localStatusToken === token) el.textContent = data && data.modelReady
        ? 'Mô hình tự huấn luyện đang sẵn sàng.'
        : 'Mô hình tự huấn luyện chưa sẵn sàng.';
    } catch (_) {
      if (this._localStatusToken === token) el.textContent = 'Mô hình tự huấn luyện chưa kết nối được.';
    }
  },

  _localModelUnavailableMessage() {
    return 'Mô hình tự huấn luyện hiện chưa kết nối được. Hãy kiểm tra máy chạy mô hình và địa chỉ kết nối, hoặc tắt chế độ này trong Cài đặt để dùng chế độ thông thường.';
  },

  // Gọi máy chủ mô hình tự huấn luyện (Local FastAPI / Tunnel) khi bật Chế độ 1.
  async _callLocalTrainedModel(img, mode = 'overview', userText = '') {
    const baseUrl = AdvConfig.getLocalModelUrl();
    if (!baseUrl) throw new Error(this._localModelUnavailableMessage());
    let resp;
    try {
      resp = await fetch(`${baseUrl}/analyze`, {
      method: 'POST',
      signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: img.base64, mode, userText, conf: 0.25 })
      });
    } catch (_) {
      throw new Error(this._localModelUnavailableMessage());
    }
    if (!resp.ok) {
      throw new Error(this._localModelUnavailableMessage());
    }
    const data = await resp.json();
    const meta = data.meta || {};
    img.localModelResult = {
      model: data.model || 'YOLOv8s-Big',
      latencyMs: data.latencyMs || 0,
      textPercent: meta.textPercent,
      logoCount: (meta.logoBoxes || []).length,
      underlayCount: (meta.underlayBoxes || []).length,
      detections: Array.isArray(meta.detections) ? meta.detections : [],
      classification: meta.classification || null
    };
    if (img.features && img.features.telemetry && typeof meta.textPercent === 'number') {
      img.features.telemetry.textDensity = {
        ...(img.features.telemetry.textDensity || {}),
        estimatedTextPercent: `${meta.textPercent}%`,
        passed: meta.textPercent <= 20,
        source: data.model || 'YOLOv8s-Big'
      };
    }
    if (mode === 'regions') {
      const regions = ComparisonContext.regionsFromDetections(img.localModelResult.detections);
      const lines = regions.map(r => 'REGION ' + JSON.stringify(r));
      return [
        regions.length ? 'Các thành phần mô hình phát hiện trên ảnh:' : 'Mô hình chưa phát hiện được thành phần phù hợp.',
        ...lines
      ].join('\n');
    }
    return data.result || '';
  },

  // Tách dòng REGION kỹ thuật khỏi văn bản hiển thị và lưu vùng lỗi vào ảnh
  _applyChatRegions(apiResponse, imageCount = 1) {
    const parsed = ComparisonContext.extractRegions(apiResponse, imageCount);
    if (!parsed.regions.length) return parsed.text;
    const imgs = (Array.isArray(this.state.sessionImages) && this.state.sessionImages.length > 1)
      ? this.state.sessionImages
      : (this.state.activeImageData ? [this.state.activeImageData] : []);
    parsed.regions.forEach(r => {
      const target = imgs[r.index] || imgs[0];
      if (!target) return;
      const rest = (target.visualRegions || []).filter(x => x.issue !== r.issue);
      target.visualRegions = rest.concat([{ ...r, index: 0 }]);
    });
    return parsed.text;
  },

  // Hiển thị bảng khoanh vùng lỗi trực quan trên ảnh (chỉ khi người dùng yêu cầu)
  _renderRegionBoards() {
    const imgs = (Array.isArray(this.state.sessionImages) && this.state.sessionImages.length)
      ? this.state.sessionImages
      : (this.state.activeImageData ? [this.state.activeImageData] : []);
    let html = '';
    let offset = 0;
    imgs.forEach(img => {
      const regs = img && Array.isArray(img.visualRegions) ? img.visualRegions : [];
      if (!regs.length) return;
      html += ComparisonContext.renderRegions(
        regs.map(r => ({ ...r, index: 0 })), [img], offset
      );
      offset++;
    });
    if (html) UIController.appendRawHtml(html);
  },

  async showRedesignGuide({ alreadyShown = false, userText = '', imageSpecified = false } = {}) {
    if (!alreadyShown) UIController.appendUserMessage('Tạo hướng dẫn chỉnh ảnh', []);
    const img = this.state.activeImageData;
    if (!img) {
      await UIController.streamLines(['Bạn gửi ảnh cần chỉnh trước nhé. Mình sẽ giúp chuẩn bị yêu cầu chỉnh sửa từ ảnh đó.']);
      return;
    }
    if (this.state.sessionImages.length > 1 && !imageSpecified) {
      this.state.pendingRedesign = true;
      await UIController.streamLines(['Bạn muốn chỉnh ảnh A hay ảnh B? Bạn có thể nhắn “tạo prompt cho ảnh A” nhé.']);
      return;
    }
    this.state.pendingRedesign = false;
    const prompt = RedesignGenerator.generateEditingBrief({
      regions: img.visualRegions || [],
      aspectRatio: img.features?.ratioKey || '',
      notes: userText,
      suggestions: (this.state.sessionImages.length > 1 ? '' : (this.state.conversationHistory.slice().reverse().find(turn => turn.role === 'model')?.text || ''))
        .split('\n').map(line => line.trim())
        .filter(line => /(?:tăng|giảm|đổi|dời|nới|căn|chỉnh|bớt|làm rõ)/iu.test(line))
    });
    const intro = 'Được, mình hiểu bạn muốn một yêu cầu để chỉnh sửa ảnh này. ' +
      'Mình đã chuẩn bị sẵn nội dung chỉnh sửa, bạn chỉ cần làm theo từng bước bên dưới. ' +
      'Sau khi tạo xong, bạn nhớ so sánh lại với ảnh gốc để chắc chắn chữ và logo vẫn hiển thị chuẩn nhé.';
    await UIController.streamLines([intro]);
    const id = 'edit-guide-' + Date.now();
    const validImage = /^image\/(?:jpeg|jpg|png|webp)$/i.test(img.mimeType || '') && /^[A-Za-z0-9+/=]+$/.test(img.base64 || '');
    const download = validImage
      ? `<a class="underline text-sm" download="anh-quang-cao.${img.mimeType.includes('png') ? 'png' : img.mimeType.includes('webp') ? 'webp' : 'jpg'}" href="data:${img.mimeType};base64,${img.base64}">Tải ảnh đã gửi</a>`
      : '';
    UIController.appendRawHtml(`<section id="${id}" class="my-3 p-4 rounded-2xl border border-claudeBorder dark:border-claudeDarkBorder max-w-xl">
      <p class="font-semibold text-sm mb-3">Hướng dẫn chỉnh ảnh từng bước</p>
      <ol class="text-sm space-y-2.5 list-none">
        <li class="flex gap-2.5"><span class="shrink-0 w-5 h-5 rounded-full bg-[#DA7756]/15 text-[#DA7756] text-[11px] font-bold flex items-center justify-center">1</span><span>Mở website chính thức của ChatGPT: <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer" class="underline font-medium">chatgpt.com</a></span></li>
        <li class="flex gap-2.5"><span class="shrink-0 w-5 h-5 rounded-full bg-[#DA7756]/15 text-[#DA7756] text-[11px] font-bold flex items-center justify-center">2</span><span>Tải ảnh của bạn lên${download ? ` — ${download}` : ''}</span></li>
        <li class="flex gap-2.5"><span class="shrink-0 w-5 h-5 rounded-full bg-[#DA7756]/15 text-[#DA7756] text-[11px] font-bold flex items-center justify-center">3</span><span>Bấm "Sao chép yêu cầu" bên dưới, dán vào thanh chat của ChatGPT rồi gửi.</span></li>
      </ol>
      <div class="flex flex-wrap gap-3 items-center mt-4">
        <button type="button" data-copy class="px-3.5 py-2 rounded-lg bg-claudeCoral text-white text-sm font-medium">Sao chép yêu cầu</button>
      </div><p data-status class="text-xs mt-2" role="status"></p>
    </section>`);
    const card = document.getElementById(id);
    card?.querySelector('[data-copy]')?.addEventListener('click', async () => {
      const status = card.querySelector('[data-status]');
      let ok = false;
      try {
        await navigator.clipboard.writeText(prompt);
        ok = true;
      } catch (_) {
        try {
          const ta = document.createElement('textarea');
          ta.value = prompt;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          ok = document.execCommand('copy');
          ta.remove();
        } catch (_) { ok = false; }
      }
      status.textContent = ok
        ? 'Đã sao chép yêu cầu. Bạn dán vào ChatGPT rồi gửi nhé.'
        : 'Chưa sao chép được. Bạn thử lại sau nhé.';
    });
    const stepsSummary = 'Hướng dẫn từng bước: 1) Mở chatgpt.com, 2) Tải ảnh lên, 3) Sao chép yêu cầu và dán vào ChatGPT.';
    this.state.conversationHistory.push({ role: 'user', text: userText || 'Tạo hướng dẫn chỉnh ảnh' });
    this.state.conversationHistory.push({ role: 'model', text: intro + '\n\n' + stepsSummary });
    this._persistCurrentSession();
  },

  // Xử lý khi người dùng chọn một topic cụ thể từ quick actions
  async handleFollowUpTopic(topic, options = {}) {
    if (UIController.isAiTyping) return;
    if (topic === 'redesign_prompt') {
      await this.showRedesignGuide(options);
      return;
    }
    const apiKey = AdvConfig.getEffectiveApiKey();

    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);
    const followUpText = PersonaPrompt.buildFollowUpPrompt(callName, topic);
    if (!followUpText) return;
    // Dùng Vision System Prompt kèm RAG để soi sâu chi tiết ảnh
    const systemPrompt = this._buildVisionSystemPromptWithRag(callName, null, followUpText) +
      (topic === 'regions' ? '\n' + ComparisonContext.regionInstruction() : '');

    // Hiển thị tin nhắn người dùng ngắn gọn
    const topicLabels = {
      first_impression: 'Người xem thấy gì trước tiên?',
      strengths: 'Chỗ nào làm tốt?',
      weaknesses: 'Chỉ cho mình các hạt sạn cần sửa trước đi',
      fix_order: 'Mình nên sửa gì trước?',
      platform_fb: 'Tối ưu cho Facebook & Instagram',
      platform_tiktok: 'Tối ưu cho TikTok',
      redesign_prompt: 'Tạo cho mình cái Prompt vẽ lại ảnh mới luôn đi',
      compare: 'So sánh ảnh nào tốt hơn',
      regions: 'Khoanh vùng các lỗi trên ảnh'
    };
    const displayUserText = (options.userText && options.userText.trim())
      ? options.userText.trim()
      : (topicLabels[topic] || topic);
    if (!options.alreadyShown) {
      UIController.appendUserMessage(displayUserText, []);
    }
    UIController.showTypingIndicator();

    let apiResponse = '';
    try {
      if (AdvConfig.isLocalModelEnabled() && topic !== 'regions') {
        UIController.hideTypingIndicator();
        await UIController.streamLines(['Mô hình tự huấn luyện hiện chỉ hỗ trợ nhận diện và khoanh vùng thành phần ảnh.']);
        return;
      }
      if (AdvConfig.isLocalModelEnabled() && this.state.activeImageData) {
        apiResponse = await this._callLocalTrainedModel(
          this.state.activeImageData,
          topic === 'regions' ? 'regions' : 'chat',
          displayUserText
        );
      } else {
        apiResponse = await this._callWithAdaptiveDelay(() => ApiService.chatNextTurn({
          apiKey, text: followUpText, systemPrompt,
          conversationHistory: this.state.conversationHistory,
          activeImageData: this.state.activeImageData
        }));
      }
    } catch (err) {
      UIController.hideTypingIndicator();
      if (AdvConfig.isLocalModelEnabled()) {
        await UIController.streamLines([this._localModelUnavailableMessage()]);
        return;
      }
      this.showApiError(err.message, () => this.handleFollowUpTopic(topic, { ...options, alreadyShown: true }));
      return;
    }

    UIController.hideTypingIndicator();
    apiResponse = this._applyChatRegions(apiResponse,
      this.state.sessionImages.length > 1 ? this.state.sessionImages.length : 1);
    const verifiedFollowUp = await this._verifyAndSelfCorrect(apiResponse, this.state.activeImageData, { apiKey, systemPrompt });
    apiResponse = verifiedFollowUp.text;
    this.state.conversationHistory.push({ role: 'user', text: displayUserText });
    this.state.conversationHistory.push({ role: 'model', text: apiResponse });
    this.state.conversationStage = 'deep_dive';

    const lines = apiResponse.split('\n')
      .map(l => UIController.sanitizeStrictRules(l)).filter(l => l.length > 0);
    await UIController.streamLines(lines, this.getNextActionsForTopic(topic));
    if (topic === 'regions') this._renderRegionBoards();
    this._renderAdminPipelineIfAllowed(this.state.activeImageData, verifiedFollowUp.verification, verifiedFollowUp.selfCorrection);

    this._persistCurrentSession(topicLabels[topic] || topic);
  },

  // Sinh tối đa 2 gợi ý câu hỏi tiếp theo
  getNextActionsForTopic(topic) {
    const map = {
      first_impression: [
        { text: '🔴 Hạt sạn cản trở chuyển đổi', action: 'weaknesses' },
        { text: '✨ Điểm sáng làm tốt', action: 'strengths' }
      ],
      strengths: [
        { text: '🔴 Hạt sạn cản trở chuyển đổi', action: 'weaknesses' },
        { text: '🎨 Chỉnh màu nút CTA', action: 'fix_cta_color' }
      ],
      weaknesses: [
        { text: '🎨 Chỉnh màu nút CTA bật sáng', action: 'fix_cta_color' },
        { text: '✍️ Sắp xếp lại bố cục chữ', action: 'fix_typography' }
      ],
      fix_order: [
        { text: '🎨 Chỉnh màu nút CTA', action: 'fix_cta_color' },
        { text: '🤖 Tạo Prompt AI vẽ lại ảnh', action: 'redesign_prompt' }
      ],
      platform_fb: [
        { text: '🤖 Tạo Prompt tái thiết kế', action: 'redesign_prompt' },
        { text: '🎵 Tối ưu cho TikTok', action: 'platform_tiktok' }
      ],
      platform_tiktok: [
        { text: '🤖 Tạo Prompt tái thiết kế', action: 'redesign_prompt' },
        { text: '📱 Tối ưu cho Facebook', action: 'platform_fb' }
      ],
      redesign_prompt: [
        { text: '🎨 Chỉnh màu nút CTA', action: 'fix_cta_color' },
        { text: '✍️ Chỉnh bố cục chữ', action: 'fix_typography' }
      ],
      compare: [
        { text: '🔴 Hạt sạn cản trở chuyển đổi', action: 'weaknesses' },
        { text: '✨ Điểm sáng làm tốt', action: 'strengths' }
      ]
    };
    return map[topic] || [];
  },

  // Cập nhật quick actions sau fix_order theo context kênh & mục tiêu (Vòng 4 → Vòng 5)
  getActionableActionsForContext() {
    const actions = [
      { text: '🎨 Hướng dẫn chỉnh màu nút CTA', action: 'fix_cta_color' },
      { text: '✍️ Chỉnh bố cục chữ & khoảng cách', action: 'fix_typography' }
    ];
    if (this.state.userPlatform) {
      actions.push({ text: `📐 Thông số chuẩn ${this.state.userPlatform}`, action: 'platform_specs' });
    }
    actions.push({ text: '🤖 Tạo Prompt AI vẽ lại ảnh mới', action: 'redesign_prompt' });
    return actions;
  },

  // Vòng 5: Xử lý hướng dẫn fix cụ thể (CTA màu, typography, layout, thông số kênh)
  async handleActionableFix(actionType, { alreadyShown = false } = {}) {
    if (AdvConfig.isLocalModelEnabled()) {
      await UIController.streamLines(['Chế độ tự huấn luyện chưa tạo được hướng dẫn chỉnh sửa theo ngữ cảnh. Bạn có thể xem vị trí thành phần ảnh đã phát hiện.']);
      return;
    }
    if (UIController.isAiTyping) return;
    const apiKey = AdvConfig.getEffectiveApiKey();

    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);
    const systemPrompt = PersonaPrompt.getSystemPrompt(callName, this.state.userIndustry, this.state.userPlatform);
    const fixPrompt = PersonaPrompt.buildActionableFixPrompt(
      callName, actionType, this.state.userPlatform, this.state.campaignGoal
    );
    if (!fixPrompt) return;

    const actionLabels = {
      fix_cta_color:   '🎨 Hướng dẫn chỉnh màu nút CTA',
      fix_typography:  '✍️ Chỉnh bố cục chữ & khoảng cách',
      fix_layout:      '📐 Chỉnh lại bố cục tổng thể',
      platform_specs:  '📋 Thông số kỹ thuật chuẩn kênh'
    };
    if (!alreadyShown) {
      UIController.appendUserMessage(actionLabels[actionType] || actionType, []);
    }
    UIController.showTypingIndicator("Đang chuẩn bị hướng dẫn chi tiết...");

    let apiResponse = '';
    try {
      apiResponse = await this._callWithAdaptiveDelay(() => ApiService.chatNextTurn({
        apiKey, text: fixPrompt, systemPrompt,
        conversationHistory: this.state.conversationHistory,
        activeImageData: this.state.activeImageData
      }));
    } catch (err) {
      UIController.hideTypingIndicator();
      this.showApiError(err.message, () => this.handleActionableFix(actionType, { alreadyShown: true }));
      return;
    }

    UIController.hideTypingIndicator();
    this.state.conversationHistory.push({ role: 'user', text: actionLabels[actionType] || actionType });
    this.state.conversationHistory.push({ role: 'model', text: apiResponse });
    this.state.conversationStage = 'actionable';
    this._verifyClaims(apiResponse, this.state.activeImageData);

    const lines = apiResponse.split('\n')
      .map(l => UIController.sanitizeStrictRules(l)).filter(l => l.length > 0);

    // Sau Vòng 5 → gợi ý Vòng 6 (Prompt AI)
    const nextActions = [
      { text: '🤖 Tạo Prompt AI vẽ lại ảnh mới', action: 'redesign_prompt' }
    ];
    if (actionType !== 'fix_cta_color') nextActions.unshift({ text: '🎨 Chỉnh màu nút CTA', action: 'fix_cta_color' });
    if (actionType !== 'fix_typography') nextActions.unshift({ text: '✍️ Chỉnh bố cục chữ', action: 'fix_typography' });

    await UIController.streamLines(lines, nextActions);
    this._persistCurrentSession();
  },

  // RUBRIC CHẤM ĐIỂM ĐỊNH LƯỢNG 6 TIÊU CHÍ (COMPOUND AI SYSTEM)
  async handleRubricScore({ alreadyShown = false, userText = '' } = {}) {
    if (UIController.isAiTyping) return;
    const apiKey = AdvConfig.getEffectiveApiKey();

    const img = this.state.activeImageData;
    if (!img || !img.base64) {
      await UIController.streamLines(["Bạn hãy gửi hình ảnh quảng cáo trước để mình chấm điểm theo Rubric 6 tiêu chí nhé!"]);
      return;
    }

    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);
    const displayPrompt = (userText && userText.trim()) ? userText.trim() : 'Chấm điểm ảnh này';
    if (!alreadyShown) {
      UIController.appendUserMessage(displayPrompt, []);
    }
    UIController.showTypingIndicator("Đang chấm điểm ảnh...");

    // Audit cục bộ deterministic vẫn chạy để lưu bằng chứng đo (UI card + báo cáo
    // + Claim Verification), nhưng KHÔNG đưa vào prompt — VLM chấm thuần trên ảnh.
    if (window.LocalAuditEngine && img.features) {
      img.localAudit = window.LocalAuditEngine.audit(img.features, {
        platform: this.state.userPlatform,
        campaignGoal: this.state.campaignGoal,
        userQuery: 'chấm điểm rubric 6 tiêu chí'
      });
    }

    const scoringPrompt = PersonaPrompt.buildScoringPrompt(
      '',
      this.state.userPlatform,
      this.state.userIndustry
    );

    let rawResponse = '';
    try {
      if (AdvConfig.isLocalModelEnabled()) {
        rawResponse = await this._callLocalTrainedModel(img, 'rubric', displayPrompt);
      } else {
        rawResponse = await this._callWithAdaptiveDelay(() => ApiService.analyzeImage({
          apiKey,
          base64: img.base64,
          mimeType: img.mimeType,
          prompt: scoringPrompt,
          systemPrompt: "Bạn là hệ thống chấm điểm định lượng hình ảnh quảng cáo chuyên nghiệp. Chỉ xuất định dạng JSON thuần theo schema được yêu cầu."
        }));
      }
    } catch (err) {
      UIController.hideTypingIndicator();
      if (AdvConfig.isLocalModelEnabled()) {
        await UIController.streamLines([this._localModelUnavailableMessage()]);
        return;
      }
      this.showApiError(err.message, () => this.handleRubricScore({ alreadyShown: true, userText: displayPrompt }));
      return;
    }

    UIController.hideTypingIndicator();

    // Parse score JSON bằng ScoringService
    let scoreData = null;
    if (window.ScoringService) {
      scoreData = window.ScoringService.parseScoreResponse(rawResponse);
    }

    if (scoreData && window.ScoringService) {
      // Lưu lại điểm vào activeImageData để persist
      img.scoreData = scoreData;
      const cardHtml = window.ScoringService.renderScoreCard(scoreData, img.fileName);
      if (cardHtml && UIController.appendRawHtml) {
        UIController.appendRawHtml(cardHtml);
      }

      const v = scoreData._verdictMeta || window.ScoringService.getVerdict(scoreData.total);
      const lines = [
        `Hoàn tất thẩm định định lượng cho ${callName}! Bức ảnh đạt **${scoreData.total.toFixed(1)}/10 điểm** (${v.label}).`,
        `Bạn có thể xem chi tiết từng tiêu chí ở thẻ điểm phía trên hoặc bấm vào các nút bên dưới để mình hướng dẫn sửa ngay nhé!`
      ];

      // Tự động đồng bộ cập nhật session
      try {
        if (window.SidebarController) {
          window.SidebarController.updateSessionData(this.state.currentSessionId, {
            activeImageData: this.state.activeImageData
          });
        }
      } catch (e) { }

      this.state.conversationHistory.push({ role: 'user', text: displayPrompt });
      this.state.conversationHistory.push({ role: 'model', text: lines.join('\n') });
      this._persistCurrentSession();

      const nextActions = [
        { text: '🔴 Hạt sạn cản trở chuyển đổi', action: 'weaknesses' },
        { text: '🎨 Hướng dẫn chỉnh màu nút CTA', action: 'fix_cta_color' },
        { text: '✍️ Chỉnh bố cục chữ', action: 'fix_typography' }
      ];

      await UIController.streamLines(lines, nextActions);
    } else {
      // Fallback
      const lines = [
        `Mình đã phân tích điểm định lượng cho ${callName}:`,
        rawResponse
      ];
      await UIController.streamLines(lines, [
        { text: '🔴 Hạt sạn cản trở chuyển đổi', action: 'weaknesses' }
      ]);
    }
  },

  // SO SÁNH ĐỐI ĐẦU A/B GIỮA CÁC ẢNH (A/B TESTING MODE)
  async handleCompareAB({ alreadyShown = false, userText = '' } = {}) {
    if (UIController.isAiTyping) return;
    const apiKey = AdvConfig.getEffectiveApiKey();

    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);
    const imgs = (this.state.sessionImages && this.state.sessionImages.length > 1)
      ? this.state.sessionImages
      : (this.state.activeImageData ? [this.state.activeImageData] : []);
    if (imgs.length < 2) {
      await UIController.streamLines(['Bạn gửi thêm một ảnh để mình so sánh nhé.']);
      return;
    }
    if (!alreadyShown) UIController.appendUserMessage(userText || 'So sánh hai ảnh', []);
    UIController.showTypingIndicator('Đang so sánh các ảnh...');

    // YOLO phát hiện từng ảnh, không tự so sánh ngữ nghĩa hai ảnh.
    if (AdvConfig.isLocalModelEnabled()) {
      try {
        for (const img of imgs) await this._callLocalTrainedModel(img, 'overview', userText);
        const lines = ['So sánh thành phần do mô hình phát hiện:'];
        imgs.forEach((img, i) => {
          const m = img.localModelResult;
          lines.push(`Ảnh ${String.fromCharCode(65 + i)}: vùng chữ ước tính ${m.textPercent}%, ${m.logoCount} vùng logo, ${m.underlayCount} khung nền.`);
        });
        lines.push('Các số liệu phụ thuộc độ chính xác phát hiện và chưa đủ để kết luận ảnh nào hiệu quả quảng cáo hơn.');
        const answer = lines.join('\n');
        this.state.conversationHistory.push({ role: 'user', text: userText || 'So sánh hai ảnh' });
        this.state.conversationHistory.push({ role: 'model', text: answer });
        UIController.hideTypingIndicator();
        await UIController.streamLines(lines);
        this._persistCurrentSession(userText || 'So sánh hai ảnh');
      } catch (_) {
        UIController.hideTypingIndicator();
        await UIController.streamLines([this._localModelUnavailableMessage()]);
      }
      return;
    }

    // Kiến trúc Claim Verification: KHÔNG inject số đo cục bộ vào prompt —
    // VLM so sánh trực tiếp trên ảnh; telemetry chỉ dùng cho UI/report/verify sau phản hồi.
    const promptText = `Hãy so sánh ${imgs.length} hình ảnh quảng cáo theo đúng thứ tự.
${ComparisonContext.describe(imgs)}
Ngành đã xác nhận: ${this.state.userIndustry || 'chưa rõ'}. Kênh: ${this.state.userPlatform || 'chưa rõ'}. Mục tiêu: ${this.state.campaignGoal || 'chưa rõ'}.
Chỉ nhận xét những gì nhìn thấy ở từng ảnh. Nếu thiếu mục tiêu, nêu giả định hoặc hỏi ngắn gọn. Không suy đoán CTR thực tế.

Đánh giá chi tiết trên 4 tiêu chí cốt lõi:
1. Sức hút thị giác trong 2 giây đầu (Bức nào giật mắt tốt hơn?)
2. Độ rõ ràng thông điệp chính (Bức nào truyền tải rõ hơn?)
3. Điểm rơi và độ tương phản nút CTA (Bức nào kích thích bấm mua hơn?)
4. Phân cấp chữ và khoảng thở bố cục (Bức nào thoáng mắt và chuyên nghiệp hơn?)

KẾT LUẬN:
- Nêu điểm mạnh và điểm cần sửa của từng ảnh theo cùng tiêu chí.
- Nghiêng về ảnh phù hợp hơn với mục tiêu nếu có đủ căn cứ. Cho phép hòa hoặc chưa đủ thông tin.
- Đề xuất tối đa 2 chỉnh sửa cụ thể, ghi rõ ảnh cần sửa. Dùng tên ảnh A, B nhất quán.
${ComparisonContext.regionInstruction()}`;

    let apiResponse = '';
    try {
      apiResponse = await this._callWithAdaptiveDelay(() => (
        imgs.length > 1
          ? ApiService.analyzeMultipleImages({
              apiKey,
              images: imgs,
              prompt: promptText,
              systemPrompt: this._buildVisionSystemPromptWithRag(callName, imgs[0].features, 'so sánh A/B') +
                '\nQuy chuẩn bổ sung theo từng ảnh (chỉ áp dụng khi phù hợp):\n' +
                imgs.slice(1).map((img, i) => 'Ảnh ' + String.fromCharCode(66 + i) + '\n' +
                  (window.RulesService?.buildRagContext({
                    features: img.features, userQuery: 'so sánh A/B',
                    platform: this.state.userPlatform, campaignGoal: this.state.campaignGoal
                  }, 4) || '')).join('\n')
            })
          : ApiService.chatNextTurn({
              apiKey,
              text: promptText,
              systemPrompt: PersonaPrompt.getSystemPrompt(callName, this.state.userIndustry, this.state.userPlatform),
              conversationHistory: this.state.conversationHistory.slice(-16),
              activeImageData: this.state.activeImageData
            })
      ));
    } catch (err) {
      UIController.hideTypingIndicator();
      this.showApiError(err.message, () => this.handleCompareAB());
      return;
    }

    UIController.hideTypingIndicator();
    const parsed = ComparisonContext.extractRegions(apiResponse, imgs.length);
    apiResponse = parsed.text;
    imgs.forEach((img, index) => {
      img.visualRegions = parsed.regions.filter(r => r.index === index).map(r => ({ ...r, index: 0 }));
    });
    this.state.sessionImages = imgs;
    this.state.conversationHistory.push({ role: 'user', text: userText || 'So sánh các ảnh đã gửi' });
    this.state.conversationHistory.push({ role: 'model', text: apiResponse });

    const lines = apiResponse.split('\n')
      .map(l => UIController.sanitizeStrictRules(l)).filter(l => l.length > 0);

    await UIController.streamLines(lines);
    this._renderRegionBoards();
    this._persistCurrentSession();
  },

  // TỔNG HỢP VÀ XUẤT BÁO CÁO THẨM ĐỊNH THỊ GIÁC QUA HỘI THOẠI
  async handleConversationalReport({ imageOnly = false } = {}) {
    if (AdvConfig.isLocalModelEnabled()) {
      await UIController.streamLines(['Chế độ tự huấn luyện chưa hỗ trợ báo cáo đánh giá ngữ nghĩa. Bạn vẫn có thể xuất dữ liệu kiểm tra hiện có.']);
      return;
    }
    if (UIController.isAiTyping) return;
    const apiKey = AdvConfig.getEffectiveApiKey();

    const img = this.state.activeImageData;
    if (!img) {
      await UIController.streamLines(["Bạn hãy gửi hình ảnh quảng cáo để mình tiến hành thẩm định và tổng hợp báo cáo chi tiết nhé!"]);
      return;
    }

    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);
    UIController.showTypingIndicator("Đang tổng hợp báo cáo thẩm định...");

    const comparisonImages = !imageOnly && this.state.sessionImages.length > 1 ? this.state.sessionImages : null;
    const promptText = comparisonImages
      ? `Tổng hợp báo cáo so sánh các ảnh đã gửi. ${ComparisonContext.describe(comparisonImages)}
Nêu điểm mạnh, điểm cần sửa của từng ảnh theo cùng tiêu chí và mục tiêu đã biết. Nêu lựa chọn có điều kiện hoặc kết luận chưa đủ dữ liệu. Đề xuất các chỉnh sửa cụ thể cho từng ảnh. Không bịa số đo hay tỷ lệ chuyển đổi.`
      : `Người dùng yêu cầu: "Xuất báo cáo thẩm định cho bức ảnh quảng cáo này."
Hãy tổng hợp một Báo cáo Thẩm định Thị giác Chuyên sâu có cấu trúc mạch lạc:
1. TỔNG QUAN CHIẾN DỊCH & THỊ GIÁC:
   - Ngành hàng và kênh phân phối dự kiến.
   - Điểm số đánh giá tổng thể (thang 1-10) và mức độ sẵn sàng chạy ads.
2. PHÂN TÍCH CHỈ SỐ KỸ THUẬT CỐT LÕI:
   - Phối màu & Tỷ lệ 60-30-10 (Nền - Nhận diện - Điểm nhấn CTA).
   - Nêu độ tương phản nếu có dữ liệu vùng chữ và nền phù hợp.
   - Mật độ văn bản chỉ là ước lượng nếu chưa có kết quả OCR.
3. 3 ĐIỂM NGHẼN CHUYỂN ĐỔI CHÍNH (CẦN KHẮC PHỤC NGAY).
4. KẾ HOẠCH HÀNH ĐỘNG 3 BƯỚC (ACTION PLAN CHO DESIGNER).
5. KẾT LUẬN & KHUYẾN NGHỊ CUỐI CÙNG.

Văn phong rõ ràng, tự nhiên, tập trung vào giải pháp thực tế.`;

    let apiResponse = '';
    try {
      apiResponse = await this._callWithAdaptiveDelay(() => ApiService.chatNextTurn({
        apiKey,
        text: promptText,
        systemPrompt: this._buildVisionSystemPromptWithRag(callName, img.features, "báo cáo thẩm định"),
        conversationHistory: this.state.conversationHistory,
        activeImageData: comparisonImages || this.state.activeImageData
      }));
    } catch (err) {
      UIController.hideTypingIndicator();
      this.showApiError(err.message, () => this.handleConversationalReport({ imageOnly }));
      return;
    }

    UIController.hideTypingIndicator();
    this.state.conversationHistory.push({ role: 'user', text: "Xuất báo cáo thẩm định" });
    this.state.conversationHistory.push({ role: 'model', text: apiResponse });
    this.state.lastReportText = apiResponse;

    const lines = apiResponse.split('\n')
      .map(l => UIController.sanitizeStrictRules(l)).filter(l => l.length > 0);

    // Stream nội dung báo cáo
    await UIController.streamLines(lines);

    // Hiển thị Card hành động in/lưu PDF thanh lịch ngay trong luồng chat
    const reportActionHtml = `
      <div class="my-3 p-3.5 rounded-2xl bg-white/80 dark:bg-[#20201D]/80 border border-claudeBorder dark:border-claudeDarkBorder shadow-sm flex items-center justify-between gap-3 max-w-lg">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-8 h-8 rounded-xl bg-claudeCoral/10 text-claudeCoral flex items-center justify-center shrink-0">
            <i class="fa-solid fa-file-pdf text-sm"></i>
          </div>
          <div class="min-w-0">
            <div class="text-xs font-bold text-claudeText dark:text-claudeDarkText truncate">Báo cáo Thẩm định Thị giác AdVision</div>
            <div class="text-[11px] text-claudeMuted dark:text-claudeDarkMuted">Sẵn sàng xuất file PDF hoặc in lưu trữ</div>
          </div>
        </div>
        <button onclick="window.AppController.downloadAuditReport()" class="px-3.5 py-1.5 rounded-xl bg-claudeCoral hover:bg-claudeCoralHover text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 shrink-0 cursor-pointer">
          <i class="fa-solid fa-file-arrow-down"></i>
          <span>Tải báo cáo HTML</span>
        </button>
      </div>
    `;
    if (UIController.appendRawHtml) {
      UIController.appendRawHtml(reportActionHtml);
    }
    this._persistCurrentSession('Xuất báo cáo thẩm định');
  },

  // VÒNG LẶP TỐI ƯU HÓA ẢNH MÔ PHỎNG & ĐÁNH GIÁ LẠI (OPTIMIZATION LOOP - PHẦN 4)
  async handleOptimizationLoop(userText = '') {
    if (UIController.isAiTyping) return;
    const img = this.state.activeImageData;
    if (!img || !img.dataUrl || !window.ImageFeatureExtractor) {
      await UIController.streamLines(["Bạn hãy gửi hình ảnh quảng cáo trước để mình chạy vòng lặp tối ưu và đối chứng Trước / Sau nhé!"]);
      return;
    }

    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);
    UIController.showTypingIndicator("Agent đang chạy Vòng lặp Tối ưu (Chỉnh Canvas + Đo lại WCAG)...");

    const lower = (userText || '').toLowerCase();
    let mode = 'auto';
    if (lower.includes('1:1') || lower.includes('cắt')) mode = 'crop_1_1';
    else if (lower.includes('tương phản')) mode = 'contrast';
    else if (lower.includes('sáng')) mode = 'brightness';

    let optResult = null;
    const useLocalOpt = AdvConfig.isLocalModelEnabled && AdvConfig.isLocalModelEnabled() && AdvConfig.getLocalModelUrl();
    if (useLocalOpt && img.base64) {
      const targetRatio = (lower.includes('9:16') || lower.includes('tiktok')) ? '9:16'
        : (lower.includes('4:5') ? '4:5' : ((lower.includes('1:1') || lower.includes('vuông') || lower.includes('cắt')) ? '1:1' : null));
      try {
        const resp = await fetch(`${AdvConfig.getLocalModelUrl()}/optimize`, {
          method: 'POST',
          signal: AbortSignal.timeout(30000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: img.base64, targetRatio, conf: 0.25 })
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.optimizedImage) {
            const b = data.beforeMetrics || {};
            const a = data.afterMetrics || {};
            const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            const html = `
              <div class="my-3 p-3.5 rounded-2xl bg-white dark:bg-[#20201D] border border-claudeBorder dark:border-claudeDarkBorder shadow-sm max-w-2xl text-xs space-y-2.5">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-claudeText dark:text-claudeDarkText">Kết quả tối ưu hình ảnh (Trước / Sau)</span>
                  <span class="text-[11px] text-claudeMuted">${esc(data.dimensionsAfter || '')} · ${esc(data.latencyMs || 0)}ms</span>
                </div>
                <div class="grid grid-cols-2 gap-2.5">
                  <div>
                    <p class="text-[10px] font-semibold text-claudeMuted mb-1">Ảnh gốc</p>
                    <img src="${esc(img.dataUrl)}" class="w-full rounded-xl border border-slate-200 dark:border-slate-700 object-contain max-h-60 bg-slate-50">
                  </div>
                  <div>
                    <p class="text-[10px] font-semibold text-emerald-600 mb-1">Sau tối ưu</p>
                    <img src="${esc(data.optimizedImage)}" class="w-full rounded-xl border border-emerald-300 dark:border-emerald-700 object-contain max-h-60 bg-slate-50">
                  </div>
                </div>
                <div class="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2">
                  <div><b>Tương phản:</b> ${b.wcagProxy ?? 'n/a'}:1 → ${a.wcagProxy ?? 'n/a'}:1</div>
                  <div><b>Độ nét:</b> ${b.sharpness ?? 'n/a'} → ${a.sharpness ?? 'n/a'}</div>
                  <div><b>Độ sáng:</b> ${b.brightness ?? 'n/a'} → ${a.brightness ?? 'n/a'}</div>
                </div>
                <ul class="list-disc pl-4 space-y-0.5 text-[11px] text-claudeMuted">${(data.actions || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
                <a href="${esc(data.optimizedImage)}" download="advision-optimized.jpg" class="inline-block px-3 py-1.5 rounded-lg bg-claudeCoral text-white font-semibold text-[11px]">Tải ảnh đã tối ưu</a>
              </div>`;
            if (UIController.appendRawHtml) UIController.appendRawHtml(html);
            UIController.hideTypingIndicator();
            const summaryLines = [
              `Đã tối ưu xong hình ảnh dựa trên vùng bố cục phát hiện được (${(data.actions || []).length} bước xử lý).`,
              `Độ tương phản ước lượng: ${b.wcagProxy ?? 'n/a'}:1 sang ${a.wcagProxy ?? 'n/a'}:1; độ nét: ${b.sharpness ?? 'n/a'} sang ${a.sharpness ?? 'n/a'}.`
            ];
            this.state.conversationHistory.push({ role: 'user', text: userText || 'Tối ưu ảnh' });
            this.state.conversationHistory.push({ role: 'model', text: summaryLines.join('\n') });
            await UIController.streamLines(summaryLines);
            this._persistCurrentSession();
            return;
          }
        }
      } catch (e) {
        console.warn('[Local Optimize] Fallback to Canvas:', e.message);
      }
    }

    try {
      optResult = await window.ImageFeatureExtractor.simulateOptimization(img, { mode });
    } catch (err) {
      UIController.hideTypingIndicator();
      await UIController.streamLines([`Rất tiếc, chưa thể mô phỏng chỉnh sửa trên ảnh này (${err.message}).`]);
      return;
    }

    // Hiển thị thẻ Before / After ngay trong luồng chat
    const comparisonHtml = window.ImageFeatureExtractor.renderOptimizationComparison(optResult);
    if (comparisonHtml && UIController.appendRawHtml) {
      UIController.appendRawHtml(comparisonHtml);
    }

    const apiKey = AdvConfig.getEffectiveApiKey();

    // Gọi VLM đánh giá lại bản sau tối ưu (Vòng 2)
    const reEvalPrompt = `Đây là hình ảnh SAU KHI chạy Vòng lặp Tối ưu tự động (${optResult.appliedActions.join(', ')}).
Số liệu đo đạc Trước -> Sau:
- Độ tương phản WCAG: ${optResult.delta.wcagBefore.toFixed(1)}:1 -> ${optResult.delta.wcagAfter.toFixed(1)}:1
- Độ sáng trung bình: ${optResult.before.telemetry?.environment?.brightness} -> ${optResult.after.telemetry?.environment?.brightness}
Hãy nhận xét ngắn gọn (3-4 câu) cho ${callName}: bản sau tối ưu đã cải thiện điểm gì về mặt thị giác và còn cần tinh chỉnh thêm nút CTA hay chữ trên Photoshop/Canva không.`;

    try {
      const apiResponse = await this._callWithAdaptiveDelay(() => ApiService.analyzeImage({
        apiKey,
        base64: optResult.optimizedImage.base64,
        mimeType: optResult.optimizedImage.mimeType,
        prompt: reEvalPrompt,
        systemPrompt: this._buildVisionSystemPromptWithRag(callName, optResult.after, userText)
      }));
      UIController.hideTypingIndicator();

      this.state.conversationHistory.push({ role: 'user', text: userText || 'Chạy vòng lặp tối ưu ảnh' });
      this.state.conversationHistory.push({ role: 'model', text: apiResponse });

      const lines = apiResponse.split('\n').map(l => UIController.sanitizeStrictRules(l)).filter(l => l.length > 0);
      await UIController.streamLines(lines, [
        { text: '🔴 Còn điểm nào cần sửa nữa?', action: 'weaknesses' },
        { text: '🤖 Tạo Prompt AI vẽ lại ảnh', action: 'redesign_prompt' }
      ]);
      this._persistCurrentSession();
    } catch (err) {
      UIController.hideTypingIndicator();
      await UIController.streamLines([
        `Mình đã chạy xong bước chỉnh ảnh cục bộ ở trên. Bạn có thể bấm "Tải bản tối ưu" để lưu về nhé!`
      ]);
    }
  },

  // XUẤT BÁO CÁO KIỂM ĐỊNH HTML ĐỘC LẬP (REPORT EXPORTER)
  async downloadAuditReport() {
    if (!window.ReportExporter) {
      await UIController.streamLines(['Mô-đun ReportExporter chưa sẵn sàng. Bạn tải lại trang rồi thử lại nhé.']);
      return;
    }

    const images = (this.state.sessionImages && this.state.sessionImages.length > 1)
      ? this.state.sessionImages
      : (this.state.activeImageData ? [this.state.activeImageData] : []);

    if (!images.length) {
      await UIController.streamLines(['Bạn hãy gửi ít nhất một ảnh quảng cáo trước khi xuất báo cáo kiểm định nhé.']);
      return;
    }

    const context = {
      userName: this.state.userName,
      userIndustry: this.state.userIndustry,
      userPlatform: this.state.userPlatform,
      campaignGoal: this.state.campaignGoal
    };

    const result = window.ReportExporter.downloadReport({
      images,
      context,
      scoreData: images[0] && images[0].scoreData ? images[0].scoreData : null,
      criteria: window.ScoringService ? window.ScoringService.CRITERIA : {},
      reportText: this.state.lastReportText || '',
      auditEngine: window.LocalAuditEngine || null
    });

    const toast = document.createElement('div');
    toast.className = 'fixed top-6 left-1/2 -translate-x-1/2 bg-[#181816] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl z-[9999] border border-[#2C2B27] flex items-center gap-2';
    toast.innerHTML = result && result.ok
      ? '<i class="fa-solid fa-file-arrow-down text-emerald-400"></i> Đã tải báo cáo kiểm định HTML về máy.'
      : '<i class="fa-solid fa-triangle-exclamation text-amber-400"></i> Không thể tạo báo cáo trên trình duyệt này.';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
  },

  // XUẤT BÁO CÁO THẨM ĐỊNH (PDF EXPORT TRỰC TIẾP)
  handleExportPdf() {
    const toast = document.createElement('div');
    toast.className = 'fixed top-6 left-1/2 -translate-x-1/2 bg-[#181816] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl z-[9999] border border-[#2C2B27] flex items-center gap-2';
    toast.innerHTML = '<i class="fa-solid fa-print text-[#DA7756]"></i> Đang mở hộp thoại In... Chọn "Save as PDF" để xuất báo cáo thẩm định.';
    document.body.appendChild(toast);
    setTimeout(() => {
      window.print();
      setTimeout(() => toast.remove(), 2000);
    }, 400);
  },

  // Xử lý gửi tin nhắn người dùng
  async handleChatSubmit() {
    if (this.state.viewOnly) return;
    if (this._isGreetingStreaming) {
      this._isGreetingStreaming = false;
      UIController.cancelActiveStream?.();
    } else if (UIController.isAiTyping) {
      return;
    }

    const chatInput = UIController.elements.chatInput;
    const text = chatInput.value.trim();
    if (!text && this.state.attachedImages.length === 0) return;

    const sentImages = [...this.state.attachedImages];
    this.clearAllAttachments();
    chatInput.value = '';

    UIController.appendUserMessage(text, sentImages);

    // Tự động nhận diện ngữ cảnh (tên, ngành hàng, nền tảng) từ tin nhắn của người dùng
    if (text) {
      const detected = ComparisonContext.contextUpdate(text, PersonaPrompt.detectContextFromText(text),
        clause => PersonaPrompt.detectContextFromText(clause));

      // Chỉ nhận diện tên khi có cấu trúc xưng hô rõ ràng (tránh nhầm từ ngữ ngành hàng thành tên)
      if (detected.userName && !this.state.userName) {
        this.state.userName = detected.userName;
        this.state.nameVariations = detected.nameVariations || [detected.userName];
        localStorage.setItem(AdvConfig.STORAGE_KEYS.USER_NAME, this.state.userName);
        localStorage.setItem(AdvConfig.STORAGE_KEYS.NAME_VARIATIONS, JSON.stringify(this.state.nameVariations));
      }

      // Nhận diện ngành hàng (cho phép cập nhật nếu người dùng đổi ngành giữa phiên)
      if (detected.userIndustry) {
        this.state.userIndustry = detected.userIndustry;
        localStorage.setItem(AdvConfig.STORAGE_KEYS.USER_INDUSTRY, this.state.userIndustry);
      }

      // Nhận diện kênh phân phối
      if (detected.userPlatform) {
        this.state.userPlatform = detected.userPlatform;
        localStorage.setItem('adv_user_platform', this.state.userPlatform);
      }

      // Nhận diện mục tiêu chiến dịch
      if (detected.campaignGoal) {
        this.state.campaignGoal = detected.campaignGoal;
        localStorage.setItem('adv_campaign_goal', this.state.campaignGoal);
      }

      this.updateSystemStatus();
    }

    // Nhận diện tên viết trần (vd: user chỉ trả lời "Tuấn" sau khi được hỏi tên)
    // -> lưu tên, chào lại thân mật rồi kết thúc lượt (không gọi API)
    if (!this.state.userName && !sentImages.length && text && window.PersonaPrompt?.detectBareName) {
      const bareName = PersonaPrompt.detectBareName(text);
      if (bareName) {
        this.state.userName = bareName;
        this.state.nameVariations = [bareName];
        localStorage.setItem(AdvConfig.STORAGE_KEYS.USER_NAME, bareName);
        localStorage.setItem(AdvConfig.STORAGE_KEYS.NAME_VARIATIONS, JSON.stringify([bareName]));
        this.updateSystemStatus();

        const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, bareName);
        const greetBack = [
          `Rất vui được gặp ${callName}!`,
          "Bạn gửi ảnh cần thẩm định hoặc hỏi mình về thiết kế quảng cáo nhé."
        ];
        this.state.conversationHistory.push({ role: 'user', text });
        this.state.conversationHistory.push({ role: 'model', text: greetBack.join('\n') });
        await UIController.streamLines(greetBack);
        this._persistCurrentSession();
        return;
      }
    }

    const apiKey = AdvConfig.getEffectiveApiKey();

    const callName = PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName);

    const referencedIndex = ComparisonContext.referencedIndex(text, this.state.sessionImages.length);
    if (referencedIndex >= 0 && sentImages.length === 0) {
      this.state.activeImageData = this.state.sessionImages[referencedIndex];
    }

    // Kiểm tra ý định người dùng muốn nhận Báo cáo thẩm định (Conversational Report Request)
    const isReportRequest = /\b(xuất báo cáo|cho mình xin báo cáo|lấy báo cáo|tổng hợp báo cáo|báo cáo thẩm định|tải báo cáo|in báo cáo|file pdf|xuất pdf|báo cáo chi tiết)\b/i.test(text);
    if (isReportRequest && this.state.activeImageData) {
      await this.handleConversationalReport({ imageOnly: referencedIndex >= 0 });
      return;
    }

    // Kiểm tra ý định chạy Vòng lặp tối ưu hóa ảnh mô phỏng Before/After (Optimization Loop)
    const isOptimizeRequest = /(?:^|\s)(tối ưu thử|chỉnh thử|mô phỏng chỉnh|vòng lặp tối ưu|xem ảnh sau khi sửa|tăng tương phản thử|cắt vuông 1:1 thử)(?:$|\s|[.,!?])/i.test(text);
    if (isOptimizeRequest && this.state.activeImageData && sentImages.length === 0) {
      await this.handleOptimizationLoop(text);
      return;
    }

    // Kiểm tra ý định chấm điểm Rubric 6 tiêu chí bằng ngôn ngữ tự nhiên
    const isScoreRequest = /\b(chấm điểm|6 tiêu chí|sáu tiêu chí|bảng điểm|điểm số|rubric)\b/i.test(text);
    if (isScoreRequest && this.state.activeImageData && sentImages.length === 0) {
      await this.handleRubricScore({ alreadyShown: true, userText: text });
      return;
    }

    // Kiểm tra ý định so sánh A/B khi đang có từ 2 ảnh trở lên trong phiên
    const isCompareRequest = ComparisonContext.isCompareRequest(text);
    if (isCompareRequest && this.state.sessionImages && this.state.sessionImages.length > 1 && sentImages.length === 0) {
      await this.handleCompareAB({ userText: text, alreadyShown: true });
      return;
    }

    // Kiểm tra ý định tạo Prompt tái thiết kế bằng ngôn ngữ tự nhiên
    const isPromptRequest = ComparisonContext.isRedesignRequest(text);
    if (this.state.pendingRedesign && referencedIndex >= 0 && sentImages.length === 0) {
      await this.showRedesignGuide({ alreadyShown: true, userText: text, imageSpecified: true });
      return;
    }
    if (isPromptRequest && this.state.activeImageData && sentImages.length === 0) {
      await this.handleFollowUpTopic('redesign_prompt', { alreadyShown: true, userText: text, imageSpecified: referencedIndex >= 0 });
      return;
    }

    if (!this.state.activeImageData && sentImages.length === 0) {
      const acknowledgement = ComparisonContext.briefAcknowledgement(text, this.state.userIndustry);
      if (acknowledgement) {
        this.state.conversationHistory.push({ role: 'user', text });
        this.state.conversationHistory.push({ role: 'model', text: acknowledgement });
        await UIController.streamLines([acknowledgement]);
        this._persistCurrentSession(text);
        return;
      }
    }

    // Chọn Prompt phân tầng linh hoạt theo ảnh và ngữ cảnh hiện tại.
    const systemPrompt = (sentImages.length > 0 || this.state.activeImageData)
      ? this._buildVisionSystemPromptWithRag(
          callName,
          sentImages.length > 0 ? sentImages[0].features : null,
          text
        )
      : PersonaPrompt.getConversationalSystemPrompt(callName, this.state.userIndustry, this.state.userPlatform, this.state.campaignGoal);

    // BƯỚC 3: NGƯỜI DÙNG GỬI ẢNH -> THẨM ĐỊNH TỪNG ẢNH MỘT
    if (sentImages.length > 0) {
      this.state.sessionImages = [...sentImages];
      if (sentImages.length === 2 && !/(?:phân tích riêng|xem riêng|từng ảnh|đánh giá riêng)/iu.test(text)) {
        this.state.activeImageData = sentImages[0];
        this.state.conversationStage = 'image_overview';
        await this.handleCompareAB({ alreadyShown: true, userText: text || 'Đã gửi hai ảnh để so sánh.' });
        return;
      }
      if (sentImages.length > 1) {
        UIController.showTypingIndicator(`Đang tiếp nhận ${sentImages.length} bức ảnh...`);
        await UIController.delay(600);
        UIController.hideTypingIndicator();
        await UIController.streamLines([
          `Chào ${callName}, mình đã nhận đủ ${sentImages.length} hình ảnh quảng cáo bạn vừa gửi.`,
          `Bây giờ mình sẽ quan sát và bóc tách đánh giá chi tiết cho từng bức ảnh một nhé.`
        ]);
        await UIController.delay(400);
      }

      for (let i = 0; i < sentImages.length; i++) {
        const currentImg = sentImages[i];
        this.state.activeImageData = currentImg;

        // Audit cục bộ deterministic vẫn chạy NGẦM để lưu bằng chứng đo cho
        // báo cáo xuất (reportExporter) — KHÔNG hiển thị thẻ trong chat.
        if (window.LocalAuditEngine && currentImg.features) {
          currentImg.localAudit = window.LocalAuditEngine.audit(currentImg.features, {
            platform: this.state.userPlatform,
            campaignGoal: this.state.campaignGoal,
            userQuery: text
          });
        }

        const indicatorText = sentImages.length > 1
          ? `Đang thẩm định ảnh ${i + 1}/${sentImages.length}...`
          : `Đang thẩm định ảnh...`;
        UIController.showTypingIndicator(indicatorText);

        const imgSystemPrompt = this._buildVisionSystemPromptWithRag(callName, currentImg.features, text);

        const userPromptText = PersonaPrompt.buildVisionUserPrompt(
          callName,
          this.state.userIndustry,
          currentImg,
          i,
          sentImages.length,
          text,
          '',
          this.state.userPlatform,
          this.state.campaignGoal
        ) + '\n' + ComparisonContext.regionInstruction();

        let apiResponse = "";
        try {
          if (AdvConfig.isLocalModelEnabled()) {
            apiResponse = await this._callLocalTrainedModel(currentImg, 'overview', text);
          } else {
            apiResponse = await this._callWithAdaptiveDelay(() => ApiService.analyzeImage({
              apiKey,
              base64: currentImg.base64,
              mimeType: currentImg.mimeType,
              prompt: userPromptText,
              systemPrompt: imgSystemPrompt
            }));
          }
        } catch (err) {
          console.error("Lỗi Vision API:", err);
          UIController.hideTypingIndicator();
          const retryImg = currentImg;
          const retryText = text;
          if (AdvConfig.isLocalModelEnabled()) {
            await UIController.streamLines([this._localModelUnavailableMessage()]);
            return;
          }
          this.showApiError(err.message, async () => {
            // Retry: gửi lại chính ảnh đó
            UIController.showTypingIndicator();
            try {
              const retryResp = await ApiService.analyzeImage({
                apiKey, base64: retryImg.base64, mimeType: retryImg.mimeType,
                prompt: userPromptText, systemPrompt: imgSystemPrompt
              });
              UIController.hideTypingIndicator();
              const retryParsed = ComparisonContext.extractRegions(retryResp, 1);
              retryImg.visualRegions = retryParsed.regions;
              this._verifyClaims(retryParsed.text, retryImg);
              const cleanRetryTurnText = retryText || `Đã gửi hình ảnh quảng cáo (${retryImg.fileName || 'ảnh'}) để thẩm định.`;
              this.state.conversationHistory.push({ role: 'user', text: cleanRetryTurnText });
              this.state.conversationHistory.push({ role: 'model', text: retryParsed.text });
              this.state.conversationStage = 'image_overview';
              const retryLines = retryParsed.text.split('\n')
                .map(l => UIController.sanitizeStrictRules(l)).filter(l => l.length > 0);
              await UIController.streamLines(retryLines, [
                { text: 'Người xem thấy gì trước?', action: 'first_impression' },
                { text: 'Chỗ nào làm tốt?', action: 'strengths' },
                { text: 'Chỗ nào chưa ổn?', action: 'weaknesses' }
              ]);
              this._persistCurrentSession(cleanRetryTurnText);
            } catch (e2) {
              UIController.hideTypingIndicator();
              await UIController.streamLines([`Vẫn gặp lỗi (${e2.message}). Bạn thử kiểm tra API Key nhé.`]);
            }
          });
          return;
        }

        UIController.hideTypingIndicator();

        const parsedImage = ComparisonContext.extractRegions(apiResponse, 1);
        apiResponse = parsedImage.text;
        currentImg.visualRegions = parsedImage.regions;
        const verifiedImg = await this._verifyAndSelfCorrect(apiResponse, currentImg, { apiKey, systemPrompt: imgSystemPrompt });
        apiResponse = verifiedImg.text;
        const cleanUserTurnText = text || `Đã gửi hình ảnh quảng cáo (${currentImg.fileName || 'ảnh'}) để thẩm định.`;
        this.state.conversationHistory.push({ role: 'user', text: cleanUserTurnText });
        this.state.conversationHistory.push({ role: 'model', text: apiResponse });

        const lines = apiResponse.split('\n')
          .map(l => UIController.sanitizeStrictRules(l))
          .filter(l => l.length > 0);

        const isLast = (i === sentImages.length - 1);

        // Gợi ý đối thoại sau overview: Chuẩn kịch bản Art Director tự nhiên (tối đa 2 gợi ý, không spam nút)
        let quickActions = null;
        if (isLast) {
          if (sentImages.length > 1) {
            quickActions = [
              { text: '⚖️ So sánh A/B ảnh nào tốt hơn', action: 'compare_ab' },
              { text: '🔴 Hạt sạn cản trở chuyển đổi', action: 'weaknesses' }
            ];
          } else {
            // Sinh gợi ý thông minh dựa trên telemetry cục bộ của ảnh
            const tel = currentImg.features?.telemetry;
            if (tel && !tel.wcag.passed) {
              // WCAG thất bại → ưu tiên hướng dẫn chỉnh CTA
              quickActions = [
                { text: '🎨 Chỉnh màu nút CTA bật sáng', action: 'fix_cta_color' },
                { text: '🔴 Hạt sạn cản trở chuyển đổi', action: 'weaknesses' }
              ];
            } else if (tel && !tel.textDensity.passed) {
              // Mật độ chữ cao → ưu tiên sắp xếp lại bố cục chữ
              quickActions = [
                { text: '✍️ Sắp xếp lại bố cục chữ', action: 'fix_typography' },
                { text: '🔴 Hạt sạn cản trở chuyển đổi', action: 'weaknesses' }
              ];
            } else if (tel && tel.saliency && !tel.saliency.ruleOfThirdsAligned) {
              // Tâm nhìn lệch khỏi Quy tắc 1/3 → ưu tiên sắp xếp bố cục
              quickActions = [
                { text: '📐 Chỉnh lại bố cục tổng thể', action: 'fix_layout' },
                { text: '✨ Điểm sáng làm tốt', action: 'strengths' }
              ];
            } else {
              // Mặc định khi không có cảnh báo telemetry rõ ràng
              quickActions = [
                { text: '🔴 Hạt sạn cản trở chuyển đổi', action: 'weaknesses' },
                { text: '✨ Điểm sáng làm tốt', action: 'strengths' }
              ];
            }
          }
        }

        if (sentImages.length > 1) {
          lines.unshift(`📸 BỨC ẢNH ${i + 1}/${sentImages.length}: ${currentImg.fileName}`);
        }

        await UIController.streamLines(lines, quickActions);
        this._renderAdminPipelineIfAllowed(currentImg, verifiedImg.verification, verifiedImg.selfCorrection);
        if (this._wantsRegionView(text)) this._renderRegionBoards();
        // Cập nhật giai đoạn sau khi hiển thị overview
        if (isLast) {
          this.state.conversationStage = 'image_overview';
          try {
            if (window.SidebarController) {
              const smartTitle = this.generateSmartTitle({
                activeImageData: this.state.activeImageData,
                conversationHistory: this.state.conversationHistory,
                userIndustry: this.state.userIndustry
              });
              window.SidebarController.addSession({
                id: this.state.currentSessionId,
                title: smartTitle,
                activeImageData: this.state.activeImageData,
                conversationHistory: this.state.conversationHistory,
                stage: this.state.conversationStage
              });
            }
          } catch(e) {}
        }

        if (!isLast) {
          await UIController.delay(700);
        }
      }
      return;
    }

    // BƯỚC 4: HỘI THOẠI ĐA LƯỢT (MULTI-TURN CHAT)
    if (text && AdvConfig.isLocalModelEnabled()) {
      const norm = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
      if ((this._wantsRegionView(text) || /khoanh\s*vung|vi\s*tri\s*loi|loi\s*o\s*dau|chi\s*(?:ra\s*)?loi/.test(norm)) && this.state.activeImageData) {
        await this.handleFollowUpTopic('regions', { alreadyShown: true, userText: text });
        return;
      }
      if (/cham\s*diem|rubric|cho\s*diem|may\s*diem/.test(norm) && this.state.activeImageData) {
        await this.handleRubricScore({ alreadyShown: true, userText: text });
        return;
      }
      if (/toi\s*uu|optimize|cat\s*khung|safe[\s-]*crop|\b(1:1|4:5|9:16|16:9)\b/.test(norm) && this.state.activeImageData) {
        await this.handleOptimizationLoop(text);
        return;
      }
      await UIController.streamLines(['Mô hình tự huấn luyện hỗ trợ phát hiện thành phần, chấm điểm Rubric, khoanh vùng lỗi và tối ưu ảnh trực tiếp (kể cả gõ không dấu). Với hội thoại tự do ngoài các tác vụ này, bạn tắt chế độ này trong Cài đặt để dùng Cloud VLM API.']);
      return;
    }
    if (text) {
      UIController.showTypingIndicator();

      // Khi người dùng yêu cầu khoanh vùng, bổ sung hướng dẫn REGION để mô hình
      // trả kèm tọa độ vùng lỗi — hệ thống sẽ render khung đánh dấu trực quan.
      const wantsRegions = this._wantsRegionView(text);
      const chatSystemPrompt = wantsRegions
        ? systemPrompt + '\n' + ComparisonContext.regionInstruction()
        : systemPrompt;
      const regionImageCount = (Array.isArray(this.state.sessionImages) && this.state.sessionImages.length > 1)
        ? this.state.sessionImages.length : 1;

      let apiResponse = "";
      try {
        apiResponse = await this._callWithAdaptiveDelay(() => ApiService.chatNextTurn({
          apiKey, text, systemPrompt: chatSystemPrompt,
          conversationHistory: this.state.conversationHistory.slice(-16),
          activeImageData: ComparisonContext.imagesForChat(this.state.sessionImages, this.state.activeImageData)
        }));
      } catch (err) {
        console.error("Lỗi Chat API:", err);
        UIController.hideTypingIndicator();
        const savedText = text;
        this.showApiError(err.message, async () => {
          UIController.showTypingIndicator();
          try {
            const r = await ApiService.chatNextTurn({
              apiKey, text: savedText, systemPrompt: chatSystemPrompt,
              conversationHistory: this.state.conversationHistory.slice(-16),
              activeImageData: ComparisonContext.imagesForChat(this.state.sessionImages, this.state.activeImageData)
            });
            UIController.hideTypingIndicator();
            const rClean = this._applyChatRegions(r, regionImageCount);
            this.state.conversationHistory.push({ role: 'user', text: savedText });
            this.state.conversationHistory.push({ role: 'model', text: rClean });
            const rLines = rClean.split('\n').map(l => UIController.sanitizeStrictRules(l)).filter(l => l.length > 0);
            await UIController.streamLines(rLines);
            if (wantsRegions) this._renderRegionBoards();
            this._persistCurrentSession(savedText);
          } catch (e2) {
            UIController.hideTypingIndicator();
            await UIController.streamLines([`Vẫn lỗi (${e2.message}). Bạn thử lại sau nhé.`]);
          }
        });
        return;
      }

      UIController.hideTypingIndicator();

      apiResponse = this._applyChatRegions(apiResponse, regionImageCount);

      this.state.conversationHistory.push({ role: 'user', text });
      this.state.conversationHistory.push({ role: 'model', text: apiResponse });

      const lines = apiResponse.split('\n')
        .map(l => UIController.sanitizeStrictRules(l))
        .filter(l => l.length > 0);

      let nextActions = null;
      if (!this.state.activeImageData) {
        nextActions = null;
      } else {
        // Sinh quick actions theo nội dung câu hỏi tự nhập của người dùng khi đã có ảnh
        const lower = text.toLowerCase();
        if (lower.includes('nhìn') || lower.includes('mắt') || lower.includes('thấy gì') || lower.includes('trước')) {
          nextActions = [
            { text: 'Chỗ nào làm tốt?', action: 'strengths' },
            { text: 'Chỗ nào chưa ổn?', action: 'weaknesses' }
          ];
        } else if (lower.includes('tốt') || lower.includes('ưu điểm') || lower.includes('mạnh')) {
          nextActions = [
            { text: 'Chỗ nào chưa ổn?', action: 'weaknesses' },
            { text: 'Mình nên sửa gì trước?', action: 'fix_order' }
          ];
        } else if (lower.includes('chưa ổn') || lower.includes('hạn chế') || lower.includes('điểm yếu') || lower.includes('sai')) {
          nextActions = [
            { text: 'Mình nên sửa gì trước?', action: 'fix_order' },
            { text: 'Chỗ nào làm tốt?', action: 'strengths' }
          ];
        } else if (lower.includes('sửa') || lower.includes('đề xuất') || lower.includes('chỉnh')) {
          nextActions = [
            { text: '🎨 Hướng dẫn chỉnh màu nút CTA', action: 'fix_cta_color' },
            { text: '✍️ Chỉnh bố cục chữ', action: 'fix_typography' },
            { text: '🤖 Tạo Prompt AI vẽ lại ảnh', action: 'redesign_prompt' }
          ];
        } else if (this.state.conversationStage === 'image_overview') {
          nextActions = [
            { text: 'Người xem thấy gì trước?', action: 'first_impression' },
            { text: 'Chỗ nào làm tốt?', action: 'strengths' },
            { text: 'Chỗ nào chưa ổn?', action: 'weaknesses' }
          ];
        }
      }

      await UIController.streamLines(lines, nextActions);
      if (wantsRegions) this._renderRegionBoards();
      if (this.state.activeImageData) {
        this._renderAdminPipelineIfAllowed(
          this.state.activeImageData,
          this.state.activeImageData.claimVerification || null,
          { triggered: false }
        );
      }

      // Cập nhật session vào Database sau mỗi lượt trao đổi
      try {
        if (window.SidebarController) {
          const smartTitle = this.generateSmartTitle({
            activeImageData: this.state.activeImageData,
            conversationHistory: this.state.conversationHistory,
            firstUserText: text,
            userIndustry: this.state.userIndustry
          });
          window.SidebarController.addSession({
            id: this.state.currentSessionId,
            title: smartTitle,
            activeImageData: this.state.activeImageData,
            conversationHistory: this.state.conversationHistory,
            stage: this.state.conversationStage
          });
        }
      } catch (e) {}
    }
  },

  // Quy luật đặt tên tự động cho đoạn chat
  // Tên được sinh từ NỘI DUNG hội thoại (chủ thể ảnh AI đã phân tích), không lấy
  // tên tệp ảnh hoặc mẫu câu hỏi theo chủ đề.
  generateSmartTitle(sessionData = {}) {
    const { activeImageData, conversationHistory, firstUserText, userIndustry } = sessionData;

    // Quy luật 1 (ưu tiên): Chủ đề trích từ nội dung chat -> tên dạng "Đánh giá ảnh quảng cáo món X"
    const subject = (this._extractChatSubject(conversationHistory, firstUserText, userIndustry) || '').toLowerCase();
    if (subject) {
      const templates = [
        `Đánh giá ảnh quảng cáo ${subject}`,
        `Thẩm định ảnh quảng cáo ${subject}`,
        `Phân tích ảnh quảng cáo ${subject}`,
        `Kiểm tra thiết kế ảnh quảng cáo ${subject}`,
        `Tối ưu ảnh quảng cáo ${subject}`,
        `Nhận xét ảnh quảng cáo ${subject}`
      ];
      // Chọn mẫu ổn định theo chủ đề để tên không đổi mỗi lần lưu phiên
      const idx = [...subject].reduce((a, c) => a + c.charCodeAt(0), 0) % templates.length;
      return templates[idx];
    }

    // Quy luật 1b: Tin nhắn đầu chỉ là tên riêng -> "Làm quen {Tên}-san"
    if (firstUserText && window.PersonaPrompt?.detectBareName) {
      const bare = PersonaPrompt.detectBareName(firstUserText);
      if (bare) return `Làm quen ${PersonaPrompt.getDynamicCallName([bare], bare)}`;
    }

    // Quy luật 2: Nếu có câu hỏi text của người dùng -> Trích xuất ý chính súc tích
    const firstText = firstUserText || (conversationHistory && conversationHistory.find(m => m.role === 'user')?.text);
    if (firstText && typeof firstText === 'string') {
      let clean = firstText.trim();
      clean = clean.replace(/^(hãy|bạn|hoàng an|ơi|xem giùm|xem giúp|phân tích|cho mình hỏi|đánh giá|thẩm định|kiểm tra|nhờ bạn|tư vấn)\s+/i, '');
      clean = clean.replace(/^(giúp mình|giúp tôi|hộ mình|với)\s+/i, '');
      clean = clean.replace(/[?.!]+$/, '').trim();
      if (clean.length >= 2) {
        clean = clean.charAt(0).toUpperCase() + clean.slice(1);
        return clean.length > 30 ? clean.substring(0, 30) + '...' : clean;
      }
    }

    // Quy luật 3: Nếu có ảnh nhưng chưa có nội dung -> dùng ngành hàng
    if (activeImageData && userIndustry) {
      const now = new Date();
      return `Ảnh ${userIndustry} ${now.getDate()}/${now.getMonth() + 1}`;
    }

    // Quy luật 4: Fallback theo ngành hàng hoặc tên chung
    if (userIndustry) {
      return `Chiến dịch ${userIndustry}`;
    }
    return 'Phân tích hình ảnh quảng cáo';
  },

  // Trích xuất chủ thể (tên sản phẩm/món/đối tượng trong ảnh) từ nội dung chat
  // để đặt tên đoạn chat — ưu tiên tên riêng trong ngoặc kép, sau đó danh từ
  // sản phẩm, cuối cùng fallback theo ngành hàng.
  _extractChatSubject(conversationHistory, firstUserText, userIndustry) {
    const texts = [];
    if (firstUserText) texts.push(firstUserText);
    (conversationHistory || []).forEach(m => {
      if (m && m.role === 'model' && m.text) texts.push(m.text);
    });
    const corpus = texts.join('\n');
    if (!corpus.trim()) return this._industrySubject(userIndustry);

    // Chủ thể hợp lệ không được là cụm mô tả/kỹ thuật (bố cục, màu, chữ...)
    const isDescriptor = (cand) => /bố cục|thiết kế|hình ảnh|quảng cáo|tương phản|mật độ|chuyển đổi|nhận xét|đánh giá|gợi ý|khoảng cách|cỡ chữ|màu nền|điểm số|thị giác|kích thước|tỷ lệ|font|khoảng thở|điểm mạnh|điểm yếu|hạt sạn/i.test(cand || '');
    const accept = (cand) => (cand && !isDescriptor(cand)) ? cand : '';

    // Từ chỉ loại sản phẩm — đưa vào tên chat để rõ nghĩa ("món gỏi cá", "kem chống nắng")
    const CLASSIFIERS = '(món|sản phẩm|thực phẩm|đồ uống|mỹ phẩm|trang sức|son môi|kem|váy|đầm|giày|laptop|điện thoại|phụ kiện|son)';
    const CLS_START = /^(?:món|sản phẩm|thực phẩm|đồ uống|mỹ phẩm|trang sức|son môi|kem|váy|đầm|giày|laptop|điện thoại|phụ kiện|son)\s+/iu;

    // 1) Tên riêng trong ngoặc kép — ưu tiên kèm từ chỉ loại phía trước ("món "Gỏi Cá..."")
    let m = corpus.match(new RegExp(`(^|[^\\p{L}])${CLASSIFIERS}\\s*(?:quảng cáo\\s+|của\\s+|cho\\s+)?["“]([^"”\\n]{3,50})["”]`, 'iu'));
    if (m) {
      const cand = accept(this._trimSubject(m[3]));
      if (cand) return `${m[2]} ${cand}`.toLowerCase().replace(/\s+/g, ' ').trim();
    }
    m = corpus.match(/["“]([^"”\n]{3,50})["”]/);
    if (m) {
      const cand = accept(this._trimSubject(m[1]));
      if (cand) return cand.toLowerCase();
    }

    // 2) Danh từ sản phẩm sau các từ chỉ loại — duyệt mọi vị trí, chọn cụm gọn nhất
    //    (vd: "mỹ phẩm này có kem chống nắng" -> "kem chống nắng" chứ không phải "mỹ phẩm kem chống nắng")
    const clsRe = new RegExp(`(^|[^\\p{L}])${CLASSIFIERS}\\s+(?:quảng cáo\\s+|của\\s+|cho\\s+|hiệu\\s+)?([\\p{L}][\\p{L}0-9&\\s]{1,45})`, 'giu');
    let best = null;
    for (const mm of corpus.matchAll(clsRe)) {
      const cand = accept(this._trimSubject(mm[3]));
      if (!cand) continue;
      // Nếu cụm sau đã tự mang từ chỉ loại (vd: "kem chống nắng") thì dùng chính nó
      const full = (CLS_START.test(cand) ? cand : `${mm[2]} ${cand}`)
        .toLowerCase().replace(/\s+/g, ' ').trim();
      if (!best || full.length < best.length) best = full;
    }
    if (best) return best;

    // 3) Cụm danh từ viết hoa đứng sau "ảnh/mẫu/hình" (bỏ qua từ đệm phía trước)
    m = corpus.match(/(?:ảnh|hình|mẫu)\s+(?:(?:này|đó|kia|ấy|quảng cáo|của|cho|được|có|là|với|về|trong|trên|đang|sẽ|đã)\s+)*([A-ZÀ-ỸĐ][\p{L}]+(?:\s+[A-ZÀ-ỸĐa-zà-ỹ][\p{L}]*){0,3})/u);
    if (m) {
      const cand = accept(this._trimSubject(m[1]));
      if (cand) return cand.toLowerCase();
    }

    return this._industrySubject(userIndustry);
  },

  // Map ngành hàng -> danh từ chủ thể ngắn gọn dùng cho tên chat
  _industrySubject(userIndustry) {
    const map = {
      'F&B / Ẩm thực': 'món ăn',
      'Thời trang': 'thời trang',
      'Mỹ phẩm & Làm đẹp': 'mỹ phẩm',
      'Công nghệ': 'công nghệ',
      'Bất động sản': 'bất động sản'
    };
    return map[userIndustry] || '';
  },

  // Làm sạch cụm chủ thể: bỏ dấu câu, cắt tối đa 5 từ, loại từ đệm cuối câu
  _trimSubject(raw) {
    const STOP = /^(?:và|của|cho|với|trên|trong|theo|như|một|các|những|rất|khá|hơi|được|bị|cần|nên|sẽ|đã|đang|thì|mà|vẫn|còn|cũng|đều|vừa|mới|chính|này|đó|kia|ấy|nào|gì|ai|bao|sao|vậy|rồi|nữa|luôn|ngay|cực|siêu|quá|lắm|từ|đến|về|ra|vào|lên|xuống|qua|lại|đi|làm|thấy|nhìn|biết|có|là|ở|hay|hoặc|nhưng|vì|nên|màu|chữ|nền|giá|size|khuyến|mãi|ưu|đãi|freeship|ship|hot|đẹp|xinh|ngon|tươi|mát|lạnh|nóng|chất|lượng|texture|mỏng|nhẹ|đậm|đặc|bảo|quản|chế|biến)$/iu;
    let s = String(raw || '')
      .replace(/[.,!?;:"'“”‘’()\[\]{}<>]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    let words = s.split(' ').filter(Boolean).slice(0, 6);
    // Bỏ từ đệm ở đầu (vd: "này có bố cục...")
    while (words.length && STOP.test(words[0])) words.shift();
    // Cắt cụm tại từ đệm đầu tiên bên trong (danh từ sản phẩm thường liền mạch)
    const cutIdx = words.findIndex(w => STOP.test(w));
    if (cutIdx > 0) words = words.slice(0, cutIdx);
    while (words.length && STOP.test(words[words.length - 1])) words.pop();
    words = words.slice(0, 5);
    s = words.join(' ').trim();
    if (s.length > 30) s = s.slice(0, 30).trim();
    return s.length >= 2 ? s : '';
  },

  // Bắt đầu một phiên trò chuyện mới
  startNewChat(updateUrl = true) {
    UIController.cancelActiveStream?.();
    this.state.currentSessionId = 'sess-' + Date.now();
    this.state.conversationHistory = [];
    this.state.activeImageData = null;
    this.state.sessionImages = [];
    this.state.pendingRedesign = false;
    this.state.attachedImages = [];
    this.state.lastFailedRequest = null;
    this.state.userIndustry = '';
    this.state.userPlatform = '';
    this.state.campaignGoal = '';
    this.clearAllAttachments();
    if (UIController.elements.chatInput) UIController.elements.chatInput.value = '';
    localStorage.removeItem(AdvConfig.STORAGE_KEYS.USER_INDUSTRY);
    localStorage.removeItem('adv_user_platform');
    localStorage.removeItem('adv_campaign_goal');

    // Bỏ chọn highlight ở sidebar
    document.querySelectorAll('.sidebar-session-item').forEach(el => {
      el.classList.remove('bg-[#E5E2D9]', 'dark:bg-[#2C2B27]', 'active');
    });

    if (updateUrl) {
      window.AppRouter.navigate('/', { skipNewChat: true });
    }

    // Xóa sạch khung chat
    if (UIController.elements.chatContainer) {
      UIController.elements.chatContainer.innerHTML = '';
    }

    const currentUser = window.SidebarController?.getCurrentUser();
    if (currentUser) {
      this.state.userName = currentUser.name || "";
      this.state.conversationStage = 'idle';
      const callName = (window.PersonaPrompt && PersonaPrompt.getDynamicCallName) 
        ? PersonaPrompt.getDynamicCallName(this.state.nameVariations, this.state.userName)
        : (this.state.userName || "bạn");
      
      const welcomeLines = (window.PersonaPrompt && PersonaPrompt.getNewChatGreeting)
        ? PersonaPrompt.getNewChatGreeting(callName)
        : [
            `Chào ${callName}, phiên chat mới rồi.`,
            "Bạn gửi ảnh cần thẩm định hoặc hỏi mình về thiết kế quảng cáo nhé."
          ];
      UIController.streamLines(welcomeLines);
      // Lưu lời chào vào lịch sử để phiên chat luôn đầy đủ từ đầu
      this.state.conversationHistory.push({ role: 'model', text: welcomeLines.join('\n') });
      this.updateSystemStatus();
    } else {
      this.state.conversationStage = 'idle';
      this.playInitialGreeting();
    }
  },

  // Khôi phục một phiên trò chuyện cũ từ Database (IndexedDB) để chat tiếp
  async restoreSession(session) {
    if (!session) return;
    UIController.cancelActiveStream?.();

    this.state.currentSessionId = session.id;
    this.state.activeImageData = session.activeImageData || null;
    this.state.sessionImages = Array.isArray(session.sessionImages) ? session.sessionImages : [];
    this.state.conversationHistory = session.conversationHistory || [];
    this.state.conversationStage = session.stage || 'image_overview';

    // Xóa khung chat và hiển thị skeleton khi khôi phục phiên
    UIController.elements.chatContainer.innerHTML = `
      <div class="flex gap-3.5 items-start animate-pulse">
        <div class="mt-1 w-8 h-8 rounded-full bg-[#E5E2D9] dark:bg-[#2C2B27] shrink-0"></div>
        <div class="flex-1 space-y-2.5 pt-1">
          <div class="h-3.5 w-2/5 rounded-full bg-[#E5E2D9] dark:bg-[#2C2B27]"></div>
          <div class="h-3.5 w-4/5 rounded-full bg-[#E5E2D9] dark:bg-[#2C2B27]"></div>
          <div class="h-3.5 w-3/5 rounded-full bg-[#E5E2D9] dark:bg-[#2C2B27]"></div>
        </div>
      </div>`;
    await UIController.delay(420);
    UIController.elements.chatContainer.innerHTML = '';

    // Khôi phục thẻ điểm Rubric 6 tiêu chí nếu phiên đã từng chấm điểm
    if (this.state.activeImageData?.scoreData && window.ScoringService) {
      const scoreHtml = window.ScoringService.renderScoreCard(
        this.state.activeImageData.scoreData,
        this.state.activeImageData.fileName
      );
      if (scoreHtml && UIController.appendRawHtml) {
        UIController.appendRawHtml(scoreHtml);
      }
    }

    // Render lại toàn bộ lịch sử trò chuyện
    const history = this.state.conversationHistory;
    for (let i = 0; i < history.length; i++) {
      const turn = history[i];
      if (turn.role === 'user') {
        const restored = this.state.sessionImages.length ? this.state.sessionImages
          : (this.state.activeImageData ? [this.state.activeImageData] : []);
        const attached = i === 0 ? restored.map(img => ({
          dataUrl: `data:${img.mimeType};base64,${img.base64}`, fileName: img.fileName || 'ảnh_quảng_cáo'
        })) : [];
        UIController.appendUserMessage(turn.text, attached);
      } else if (turn.role === 'model') {
        UIController.renderStaticAiMessage(turn.text);
      }
    }

    // Hiển thị thông báo nhẹ
    const noticeHtml = `
      <div class="my-4 text-center">
        <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#E5E2D9]/70 dark:bg-[#2C2B27]/70 text-[#6E6D69] dark:text-[#9A9892] border border-[#E5E2D9] dark:border-[#2C2B27]">
          <i class="fa-solid fa-clock-rotate-left text-[#DA7756]"></i>
          Đã khôi phục đoạn chat: <strong>${UIController.escapeHtml(session.title || 'Phiên chat')}</strong>. Bạn có thể tiếp tục nhắn tin với Hoàng An!
        </span>
      </div>
    `;
    UIController.elements.chatContainer.insertAdjacentHTML('beforeend', noticeHtml);
    UIController.scrollToBottom();

    // Cập nhật trạng thái và placeholder
    this.updateSystemStatus();
  }
};

window.AppController = AppController;

// Khởi tạo ứng dụng khi DOM sẵn sàng
if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => {
    AppController.init();
  });
} else {
  AppController.init();
}
