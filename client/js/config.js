/**
 * =============================================================================
 * ADVISION AI - CẤU HÌNH HỆ THỐNG & ĐẶC TẢ MÔ HÌNH VLM (SYSTEM CONFIGURATION)
 * =============================================================================
 * 1. CÔNG CỤ VLM (VISION-LANGUAGE MODEL):
 *    - Mô hình chính: Google Gemini 2.5 Flash (API Multimodal thế hệ mới nhất).
 *    - Công nghệ thị giác: Vision Encoder tích hợp sẵn dựa trên kiến trúc Vision Transformer (ViT).
 *    - Mô hình dự phòng: OpenAI GPT-4o-mini Vision.
 * 2. ĐỊNH HƯỚNG CHỦ ĐỀ CHUYÊN SÂU:
 *    - Trọng tâm: Thẩm định & tối ưu hình ảnh quảng cáo F&B và Thương mại điện tử.
 */

const AdvConfig = {
  // THÔNG TIN KIẾN TRÚC MÔ HÌNH VLM (THEO YÊU CẦU ĐỒ ÁN TỐT NGHIỆP)
  VLM_SPECIFICATION: {
    ENGINE_TYPE: "Vision-Language Model (VLM) Multimodal",
    PRIMARY_MODEL: "gemini-3.5-flash-lite",
    VISION_ENCODER_TECH: "Vision Transformer (ViT) kết hợp Multimodal Joint Embedding",
    SECONDARY_MODEL: "gpt-4o-mini",
    FOCUS_DOMAIN: "Hình ảnh quảng cáo thương mại (F&B, E-commerce, Retail)"
  },

  // Danh sách các model Gemini thử tuần tự (nhanh/ổn định nhất đặt đầu)
  // Lưu ý: key API mới (post-2025) không còn truy cập được nhánh gemini-2.x/1.5
  // (trả 404 "no longer available to new users") — ưu tiên nhánh gemini-3.x.
  // Hai model cuối giữ lại cho API key thế hệ cũ vẫn còn quyền truy cập.
  GEMINI_MODELS: [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-2.5-flash',
    'gemini-2.0-flash'
  ],

  // Cấu hình mô hình OpenAI Vision
  OPENAI_MODEL: 'gpt-4o-mini',
  OPENAI_API_URL: 'https://api.openai.com/v1/chat/completions',
  OPENAI_MAX_TOKENS: 2500,

  // Không nhúng API key trong mã client công khai.
  DEFAULT_API_KEY: '',

  // Google OAuth Client ID chính thức từ Google Cloud Console (Loại Web application)
  GOOGLE_CLIENT_ID: "748430716195-hk1kn197r5cdm18vs0vafsmv24532mrg.apps.googleusercontent.com",

  // Supabase backend cho lịch sử chat (publishable key — an toàn cho client).
  // Secret key KHÔNG BAO GIỜ được nhúng vào frontend.
  SUPABASE_URL: "https://vjmdoksjonzmhppqhrtl.supabase.co",
  SUPABASE_KEY: "sb_publishable_3rpY0HEMW-LjBs43kw5nRw_attr-63A",
  SUPABASE_TABLE: "chat_sessions",

  // Các định danh lưu trữ trong LocalStorage
  STORAGE_KEYS: {
    API_KEY: 'GEMINI_API_KEY',
    GOOGLE_CLIENT_ID: 'ADVISION_GOOGLE_CLIENT_ID',
    USER_NAME: 'ADVISION_USER_NAME',
    USER_INDUSTRY: 'ADVISION_USER_INDUSTRY',
    NAME_VARIATIONS: 'ADVISION_NAME_VARIATIONS',
    LOCAL_MODEL_URL: 'ADVISION_LOCAL_MODEL_URL',
    USE_LOCAL_MODEL: 'ADVISION_USE_LOCAL_MODEL'
  },

  _publicLocalModelUrl: '',

  getLocalModelUrl() {
    const isLocalHost = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(location.hostname);
    const saved = localStorage.getItem(this.STORAGE_KEYS.LOCAL_MODEL_URL);
    return (((this.isAdminUser() || isLocalHost) && saved) || this._publicLocalModelUrl || (isLocalHost ? 'http://localhost:8000' : '')).trim().replace(/\/+$/, '');
  },

  isLocalModelEnabled() {
    return localStorage.getItem(this.STORAGE_KEYS.USE_LOCAL_MODEL) === '1';
  },

  getGoogleClientId() {
    return localStorage.getItem(this.STORAGE_KEYS.GOOGLE_CLIENT_ID) || this.GOOGLE_CLIENT_ID;
  },

  // Cờ server-side AI key (env GEMINI_API_KEY/OPENAI_API_KEY) — set qua /api/health.
  // Khi true, client không cần tự nhập key: request đi qua gateway /api/analyze*.
  _serverAiConfigured: false,
  _serverStatusPromise: null,

  // Lấy API Key khả dụng (ưu tiên key người dùng tự nhập, nếu không dùng key hệ thống)
  getEffectiveApiKey() {
    const customKey = localStorage.getItem(this.STORAGE_KEYS.API_KEY);
    if (customKey && customKey.trim().length > 0) {
      return customKey.trim();
    }
    return this.DEFAULT_API_KEY;
  },

  // Kiểm tra server gateway có sẵn AI key trong env không (cache 1 lần/session)
  refreshServerStatus() {
    if (this._serverStatusPromise) return this._serverStatusPromise;
    this._serverStatusPromise = (async () => {
      try {
        const resp = await fetch('/api/health', { cache: 'no-store' });
        const json = await resp.json();
        this._serverAiConfigured = !!json.aiConfigured;
        this._publicLocalModelUrl = typeof json.localModelUrl === 'string' ? json.localModelUrl : '';
      } catch (e) {
        this._serverAiConfigured = false;
      }
      return this._serverAiConfigured;
    })();
    return this._serverStatusPromise;
  },

  // Tài khoản Admin được phép xem chi tiết quy trình xử lý Agent (ẩn với user thường)
  ADMIN_EMAILS: ['imindinoteam@gmail.com'],

  isAdminUser() {
    try {
      const user = (window.SidebarController && window.SidebarController.getCurrentUser && window.SidebarController.getCurrentUser())
        || (window.StorageService && window.StorageService.getCurrentUser && window.StorageService.getCurrentUser());
      const email = String((user && user.email) || '').trim().toLowerCase();
      return !!email && this.ADMIN_EMAILS.includes(email);
    } catch (e) {
      return false;
    }
  },

  // AI có sẵn sàng không: user tự nhập key HOẶC server env đã cấu hình
  hasAiAccess() {
    return !!this.getEffectiveApiKey() || this._serverAiConfigured;
  }
};

window.AdvConfig = AdvConfig;
