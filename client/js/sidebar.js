/**
 * =============================================================================
 * ADVISION SIDEBAR & USER CONTROLLER — client/js/sidebar.js
 * =============================================================================
 * Thiết kế theo phong cách Claude.ai:
 *   - Nút con mắt cố định ở góc trái để ẩn/hiện Sidebar.
 *   - Quản lý trạng thái User: mặc định là Guest.
 *   - Popover Menu:
 *       ├─ Đổi Theme 3 chế độ: Hệ thống / Sáng / Tối
 *       └─ Đăng nhập (Google OAuth / Gmail OTP) / Đăng xuất
 *   - Quản lý Lịch sử trò chuyện: Hiển thị cho cả Guest (lưu cục bộ IndexedDB)
 *     và người dùng đã đăng nhập.
 *   - Kết nối StorageService (IndexedDB) để tải lại phiên cũ và chat tiếp.
 * =============================================================================
 */

const SidebarController = (() => {

  // State
  let _currentUser = null;
  let _currentThemeMode = localStorage.getItem('adv_theme_mode') || 'system';
  let _sessions = [];
  let _systemThemeListenerAttached = false;
  let _activeRoute = null;

  // DOM Elements cache
  let eyeBtn = null;
  let sidebar = null;
  let historySection = null;
  let sessionList = null;
  let noHistoryMsg = null;
  let userTrigger = null;
  let userAvatar = null;
  let userNameEl = null;
  let userSubtitleEl = null;
  let userPopover = null;
  let themeBtns = {};
  let btnGoogleLogin = null;
  let btnLogout = null;
  let logoutConfirmModal = null;
  let btnCancelLogout = null;
  let btnConfirmLogout = null;

  // ---------------------------------------------------------------------------
  // 1. QUẢN LÝ THEME GIAO DIỆN (SYSTEM / LIGHT / DARK - PHONG CÁCH CLAUDE.AI)
  // ---------------------------------------------------------------------------
  function applyTheme(mode) {
    _currentThemeMode = mode;
    try { localStorage.setItem('adv_theme_mode', mode); } catch (e) { }

    const html = document.documentElement;

    if (mode === 'system') {
      const isSystemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (isSystemDark) {
        html.classList.add('dark');
      } else {
        html.classList.remove('dark');
      }

      if (!_systemThemeListenerAttached && window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
          if (_currentThemeMode === 'system') {
            if (e.matches) html.classList.add('dark');
            else html.classList.remove('dark');
          }
        });
        _systemThemeListenerAttached = true;
      }
    } else if (mode === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }

    // Cập nhật giao diện nút chọn theme trong popover
    updateThemeSelectorUi(mode);
  }

  function updateThemeSelectorUi(activeMode) {
    ['system', 'light', 'dark'].forEach(m => {
      const btn = themeBtns[m];
      if (!btn) return;
      if (m === activeMode) {
        btn.classList.add('bg-[#E5E2D9]', 'dark:bg-[#2C2B27]', 'font-semibold', 'text-[#DA7756]');
        btn.classList.remove('text-[#6E6D69]', 'dark:text-[#9A9892]');
      } else {
        btn.classList.remove('bg-[#E5E2D9]', 'dark:bg-[#2C2B27]', 'font-semibold', 'text-[#DA7756]');
        btn.classList.add('text-[#6E6D69]', 'dark:text-[#9A9892]');
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 2. SIDEBAR TOGGLE BẰNG NÚT CON MẮT
  // ---------------------------------------------------------------------------
  // Mobile: sidebar là overlay fixed -> đồng bộ class backdrop trên body
  function _syncMobileBackdrop() {
    const isMobile = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
    const open = !!(sidebar && !sidebar.classList.contains('sidebar-collapsed'));
    document.body.classList.toggle('sidebar-open-mobile', !!(isMobile && open));
  }

  function openSidebar() {
    if (!sidebar) return;
    sidebar.classList.remove('sidebar-collapsed');
    try { localStorage.setItem('adv_sidebar_open', 'true'); } catch (e) { }
    _syncMobileBackdrop();
  }

  function closeSidebar() {
    if (!sidebar) return;
    sidebar.classList.add('sidebar-collapsed');
    try { localStorage.setItem('adv_sidebar_open', 'false'); } catch (e) { }
    _syncMobileBackdrop();
  }

  function toggleSidebar() {
    if (!sidebar) return;
    if (sidebar.classList.contains('sidebar-collapsed')) {
      openSidebar();
    } else {
      closeSidebar();
    }
  }

  // ---------------------------------------------------------------------------
  // 3. USER POPOVER MENU
  // ---------------------------------------------------------------------------
  function toggleUserPopover(e) {
    if (e) e.stopPropagation();
    if (!userPopover) return;
    if (userPopover.classList.contains('hidden')) {
      window.AppRouter.navigate('/account');
    } else {
      closeUserPopover();
    }
  }

  function hideUserPopover() {
    if (userPopover && !userPopover.classList.contains('hidden')) {
      userPopover.classList.add('hidden');
    }
  }

  function closeUserPopover() {
    hideUserPopover();
    if (window.AppRouter.getCurrentRoute().name === 'account') {
      window.AppRouter.navigate('/', { replace: true, skipNewChat: true });
    }
  }

  function openLogoutConfirm() {
    closeUserPopover();
    logoutConfirmModal?.classList.remove('hidden');
    btnCancelLogout?.focus();
  }

  function closeLogoutConfirm() {
    if (logoutConfirmModal) logoutConfirmModal.classList.add('hidden');
    btnLogout?.focus();
  }

  // ---------------------------------------------------------------------------
  // 4. QUẢN LÝ TRẠNG THÁI NGƯỜI DÙNG & ĐĂNG NHẬP GMAIL (EMAIL OTP)
  // ---------------------------------------------------------------------------
  function renderUserState() {
    if (_currentUser) {
      // Đã đăng nhập
      if (userNameEl) userNameEl.textContent = _currentUser.name || _currentUser.email || 'Người dùng';
      if (userSubtitleEl) userSubtitleEl.textContent = _currentUser.email || 'Tài khoản';
      if (userAvatar) {
        if (_currentUser.picture) {
          userAvatar.innerHTML = `<img src="${_currentUser.picture}" alt="Avatar" class="w-full h-full rounded-full object-cover">`;
        } else {
          userAvatar.innerHTML = `<span class="text-xs font-bold text-white">${(_currentUser.name || 'U').charAt(0).toUpperCase()}</span>`;
          userAvatar.className = 'w-8 h-8 rounded-full bg-[#DA7756] flex items-center justify-center shrink-0 shadow-sm';
        }
      }

      // Ẩn nút đăng nhập, hiện nút Đăng xuất
      if (btnGoogleLogin) btnGoogleLogin.classList.add('hidden');
      if (btnLogout) btnLogout.classList.remove('hidden');

      // Hiện khu vực lịch sử trò chuyện
      if (historySection) historySection.classList.remove('hidden');

      // Tải danh sách lịch sử từ IndexedDB
      loadSessionsFromDb();
    } else {
      // Chưa đăng nhập (Guest)
      if (userNameEl) userNameEl.textContent = 'Guest';
      if (userSubtitleEl) userSubtitleEl.textContent = 'Nhấn để tùy chỉnh & đăng nhập';
      if (userAvatar) {
        userAvatar.className = 'w-8 h-8 rounded-full bg-[#E5E2D9] dark:bg-[#2C2B27] flex items-center justify-center shrink-0 text-[#6E6D69] dark:text-[#9A9892]';
        userAvatar.innerHTML = '<i class="fa-regular fa-user text-xs"></i>';
      }

      // Hiện nút Đăng nhập bằng Gmail, ẩn nút Đăng xuất
      if (btnGoogleLogin) btnGoogleLogin.classList.remove('hidden');
      if (btnLogout) btnLogout.classList.add('hidden');

      // Guest vẫn xem được lịch sử phiên đã lưu cục bộ trên trình duyệt này
      if (historySection) historySection.classList.remove('hidden');
      loadSessionsFromDb();
    }
  }

  // ---------------------------------------------------------------------------
  // 4. QUẢN LÝ TRẠNG THÁI NGƯỜI DÙNG & ĐĂNG NHẬP GMAIL (EMAIL OTP)
  // ---------------------------------------------------------------------------
  let _pendingEmail = '';

  // DOM refs cho modal đăng nhập (khai báo cùng cấp với các ref khác)
  let emailLoginModal = null, emailStepEl = null, otpStepEl = null;
  let loginEmailInput = null, loginOtpInput = null, otpTargetEl = null;
  let btnSendOtp = null, btnVerifyOtp = null, btnResendOtp = null, btnCloseEmailLogin = null;
  let btnGoogleSignin = null;
  let emailLoginErrorEl = null, emailOtpErrorEl = null;

  function openEmailLoginModal() {
    closeUserPopover();
    if (!emailLoginModal) return;
    emailLoginModal.classList.remove('hidden');
    emailStepEl?.classList.remove('hidden');
    otpStepEl?.classList.add('hidden');
    emailLoginErrorEl?.classList.add('hidden');
    emailOtpErrorEl?.classList.add('hidden');
    loginEmailInput?.focus();
  }

  function closeEmailLoginModal() {
    emailLoginModal?.classList.add('hidden');
  }

  function _setStepError(el, msg) {
    if (!el) return;
    if (msg) { el.textContent = msg; el.classList.remove('hidden'); }
    else { el.textContent = ''; el.classList.add('hidden'); }
  }

  async function _postAuth(endpoint, body) {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(json.error || `HTTP ${resp.status}`);
    return json;
  }

  async function handleSendOtp() {
    const email = (loginEmailInput?.value || '').trim().toLowerCase();
    _setStepError(emailLoginErrorEl, '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      _setStepError(emailLoginErrorEl, 'Nhập địa chỉ Gmail hợp lệ (vd: example@gmail.com)');
      return;
    }
    const originalHtml = btnSendOtp?.innerHTML;
    if (btnSendOtp) { btnSendOtp.disabled = true; btnSendOtp.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin text-[10px]"></i><span>Đang gửi mã...</span>'; }
    try {
      const json = await _postAuth('/api/auth/send-otp', { email });
      _pendingEmail = email;
      if (otpTargetEl) otpTargetEl.textContent = email;
      emailStepEl?.classList.add('hidden');
      otpStepEl?.classList.remove('hidden');
      if (loginOtpInput) { loginOtpInput.value = ''; loginOtpInput.focus(); }
      // Dev mode: server echo mã khi chạy local chưa cấu hình Gmail
      if (json.devCode) console.info('[Auth DEV] Mã OTP:', json.devCode);
    } catch (err) {
      _setStepError(emailLoginErrorEl, err.message || 'Không gửi được mã, thử lại sau');
    } finally {
      if (btnSendOtp) { btnSendOtp.disabled = false; btnSendOtp.innerHTML = originalHtml || '<span>Lấy mã đăng nhập</span><i class="fa-solid fa-paper-plane text-[10px]"></i>'; }
    }
  }

  async function handleVerifyOtp() {
    const code = (loginOtpInput?.value || '').trim();
    _setStepError(emailOtpErrorEl, '');
    if (!/^\d{6}$/.test(code)) {
      _setStepError(emailOtpErrorEl, 'Mã gồm đúng 6 chữ số');
      return;
    }
    const originalHtml = btnVerifyOtp?.innerHTML;
    if (btnVerifyOtp) { btnVerifyOtp.disabled = true; btnVerifyOtp.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin text-[10px]"></i>'; }
    try {
      const json = await _postAuth('/api/auth/verify-otp', { email: _pendingEmail, code });
      closeEmailLoginModal();
      await completeSignIn(json.user);
    } catch (err) {
      _setStepError(emailOtpErrorEl, err.message || 'Xác thực thất bại');
      if (btnVerifyOtp) { btnVerifyOtp.disabled = false; btnVerifyOtp.innerHTML = originalHtml || 'Đăng nhập'; }
    }
  }

  async function handleResendOtp() {
    if (!_pendingEmail) return;
    _setStepError(emailOtpErrorEl, '');
    const originalHtml = btnResendOtp?.innerHTML;
    if (btnResendOtp) { btnResendOtp.disabled = true; btnResendOtp.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin text-[10px]"></i>'; }
    try {
      const json = await _postAuth('/api/auth/send-otp', { email: _pendingEmail });
      if (loginOtpInput) { loginOtpInput.value = ''; loginOtpInput.focus(); }
      if (json.devCode) console.info('[Auth DEV] Mã OTP mới:', json.devCode);
    } catch (err) {
      _setStepError(emailOtpErrorEl, err.message || 'Gửi lại mã thất bại');
    } finally {
      if (btnResendOtp) { btnResendOtp.disabled = false; btnResendOtp.innerHTML = originalHtml || 'Gửi lại mã'; }
    }
  }

  // Hiển thị toast lỗi đăng nhập
  function _showLoginError(msg) {
    const toast = document.createElement('div');
    toast.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 bg-rose-500 text-white text-sm font-medium px-4 py-2.5 rounded-xl shadow-lg z-[9999] transition-opacity duration-300';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 400); }, 4000);
  }

  // ---------------------------------------------------------------------------
  // 4b. ĐĂNG NHẬP GOOGLE OAUTH (GIS Token Client + Redirect fallback)
  // ---------------------------------------------------------------------------
  let _tokenClient = null;
  let _gisInitAttempts = 0;

  function _googleClientId() {
    return (window.AdvConfig && AdvConfig.getGoogleClientId)
      ? AdvConfig.getGoogleClientId()
      : "748430716195-hk1kn197r5cdm18vs0vafsmv24532mrg.apps.googleusercontent.com";
  }

  async function fetchGoogleUserInfo(accessToken) {
    try {
      const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const userInfo = await resp.json();
      if (userInfo && (userInfo.email || userInfo.sub)) {
        await completeSignIn({
          name: userInfo.name || userInfo.given_name || '',
          email: userInfo.email || '',
          picture: userInfo.picture || null,
          provider: 'google'
        });
      } else {
        _showLoginError('Không lấy được thông tin tài khoản Google');
      }
    } catch (err) {
      console.error('[Google OAuth] Lỗi fetch userinfo:', err);
      _showLoginError('Đăng nhập Google thất bại, thử lại sau');
    }
  }

  function initGoogleIdentity() {
    if (typeof google === 'undefined' || !google.accounts) {
      _gisInitAttempts++;
      if (_gisInitAttempts < 25) setTimeout(initGoogleIdentity, 400);
      return;
    }
    if (google.accounts.oauth2) {
      try {
        _tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: _googleClientId(),
          scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
          callback: async (tokenResponse) => {
            if (tokenResponse && tokenResponse.access_token) {
              await fetchGoogleUserInfo(tokenResponse.access_token);
            } else if (tokenResponse && tokenResponse.error) {
              console.error('[Google OAuth] Token error:', tokenResponse.error);
              _showLoginError('Đăng nhập thất bại: ' + tokenResponse.error);
            }
          },
          error_callback: (err) => {
            console.error('[Google OAuth] GIS error:', err);
            if (err && (err.type === 'popup_blocked_by_browser' || err.type === 'popup_failed_to_open' || err.type === 'unknown')) {
              _fallbackToRedirect();
            } else {
              _showLoginError('Popup bị chặn. Đang chuyển hướng…');
              setTimeout(_fallbackToRedirect, 800);
            }
          }
        });
      } catch (err) {
        console.warn('[Google OAuth Token Client]', err);
      }
    }
  }

  function _fallbackToRedirect() {
    const redirectUri = window.location.origin + '/';
    const params = new URLSearchParams({
      client_id: _googleClientId(),
      redirect_uri: redirectUri,
      response_type: 'token',
      scope: 'openid profile email',
      prompt: 'select_account'
    });
    window.location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + params.toString();
  }

  function checkGoogleRedirectToken() {
    try {
      const hash = window.location.hash;
      if (hash && hash.includes('access_token=')) {
        const params = new URLSearchParams(hash.substring(1));
        const token = params.get('access_token');
        if (token) {
          history.replaceState(null, null, window.location.pathname + window.location.search);
          fetchGoogleUserInfo(token);
        }
      }
    } catch (e) { }
  }

  function handleGoogleLogin() {
    closeUserPopover();
    closeEmailLoginModal();

    if (_tokenClient) {
      try {
        _tokenClient.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (e) {
        _fallbackToRedirect();
        return;
      }
    }

    if (typeof google !== 'undefined' && google.accounts && google.accounts.oauth2) {
      try {
        _tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: _googleClientId(),
          scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
          callback: async (tokenResponse) => {
            if (tokenResponse && tokenResponse.access_token) {
              await fetchGoogleUserInfo(tokenResponse.access_token);
            } else if (tokenResponse && tokenResponse.error) {
              _showLoginError('Đăng nhập thất bại: ' + tokenResponse.error);
            }
          },
          error_callback: () => _fallbackToRedirect()
        });
        _tokenClient.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (err) {
        console.warn('[Google OAuth] Inline init thất bại, fallback redirect:', err);
      }
    }

    _fallbackToRedirect();
  }

  // ---------------------------------------------------------------------------
  // 4c. UNIFIED SIGN-IN — canonical user id theo EMAIL
  //     Đăng nhập Google hay Gmail OTP cùng email -> cùng tài khoản, cùng data.
  // ---------------------------------------------------------------------------
  function canonicalUserId(email) {
    return 'u-' + String(email || '').trim().toLowerCase();
  }

  // Gộp sessions của các id cũ (gmail-<email>, google sub id, guest) về canonical id
  async function _migrateAccountSessions(canonicalId, email) {
    if (!window.StorageService || !canonicalId) return;
    const legacyIds = new Set(['guest']);
    if (email) {
      legacyIds.add('gmail-' + email);
      legacyIds.add('google-' + email);
    }
    try {
      const prev = window.StorageService.getCurrentUser?.();
      if (prev && prev.id && prev.id !== canonicalId && (!prev.email || prev.email.toLowerCase() === email)) {
        legacyIds.add(prev.id);
      }
    } catch (e) { }

    for (const lid of legacyIds) {
      if (!lid || lid === canonicalId) continue;
      try {
        const sessions = await window.StorageService.getSessions(lid, 0);
        for (const s of sessions) {
          await window.StorageService.saveSession({ ...s, userId: canonicalId });
        }
      } catch (e) { }
    }
  }

  // Hoàn tất đăng nhập (Google OAuth hoặc Gmail OTP — userProfile có email + provider)
  async function completeSignIn(userProfile) {
    const email = String(userProfile.email || '').trim().toLowerCase();
    const canonicalId = canonicalUserId(email);
    const provider = userProfile.provider || 'gmail';

    // Merge hồ sơ với tài khoản cùng email đã lưu trên trình duyệt này:
    // - Google login: ưu tiên tên/avatar Google mới nhất
    // - Gmail OTP: giữ tên/avatar đã có (Google) nếu có, vì OTP không cung cấp
    let prev = null;
    try { prev = window.StorageService?.getCurrentUser?.() || null; } catch (e) { }
    const sameAccount = prev && prev.email && prev.email.toLowerCase() === email ? prev : null;

    _currentUser = {
      id: canonicalId,
      name: provider === 'google'
        ? (userProfile.name || sameAccount?.name || email)
        : (sameAccount?.name || userProfile.name || email),
      email,
      picture: userProfile.picture || sameAccount?.picture || null,
      provider,
      signedInAt: Date.now()
    };

    if (window.StorageService) {
      await window.StorageService.saveUser(_currentUser);
      await _migrateAccountSessions(canonicalId, email);
    }

    // Đồng bộ tên với AdVision để Hoàng An xưng hô đúng tên
    try {
      if (window.AdvConfig) {
        localStorage.setItem(AdvConfig.STORAGE_KEYS.USER_NAME, _currentUser.name);
        if (window.AppController && window.AppController.state) {
          window.AppController.state.userName = _currentUser.name;
        }
      }
    } catch (e) { }

    window.location.replace(new URL('/', window.location.origin).toString());
  }

  // Đăng xuất
  function handleLogout() {
    closeLogoutConfirm();
    closeUserPopover();
    _currentUser = null;
    _sessions = [];
    if (window.StorageService) {
      window.StorageService.clearCurrentUser();
    }
    localStorage.removeItem(AdvConfig.STORAGE_KEYS.USER_NAME);
    localStorage.removeItem(AdvConfig.STORAGE_KEYS.USER_INDUSTRY);
    localStorage.removeItem(AdvConfig.STORAGE_KEYS.NAME_VARIATIONS);
    localStorage.removeItem('adv_user_platform');
    localStorage.removeItem('adv_campaign_goal');

    if (window.AppController?.state) {
      window.AppController.state.userName = '';
      window.AppController.state.userIndustry = '';
      window.AppController.state.userPlatform = '';
      window.AppController.state.nameVariations = [];
      window.AppController.state.campaignGoal = '';
    }

    renderUserState();
    window.location.replace(new URL('/', window.location.origin).toString());
  }

  // ---------------------------------------------------------------------------
  // 5. QUẢN LÝ LỊCH SỬ PHIÊN TRÒ CHUYỆN (SESSIONS & CHAT TIẾP)
  // ---------------------------------------------------------------------------
  async function loadSessionsFromDb() {
    if (!window.StorageService) return;

    try {
      const ownerId = _currentUser ? _currentUser.id : 'guest';
      _sessions = await window.StorageService.getSessions(ownerId);
      renderSessionList();
    } catch (e) {
      console.warn('Lỗi tải session:', e);
    }
  }

  function renderSessionList() {
    if (!sessionList) return;

    // Xóa các item cũ
    const items = sessionList.querySelectorAll('.sidebar-session-item');
    items.forEach(el => el.remove());

    if (_sessions.length === 0) {
      if (noHistoryMsg) noHistoryMsg.classList.remove('hidden');
      return;
    }

    if (noHistoryMsg) noHistoryMsg.classList.add('hidden');

    _sessions.forEach((session) => {
      const item = document.createElement('div');
      item.className = 'sidebar-session-item group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs text-[#1F1E1D] dark:text-[#EDECE8] hover:bg-[#E5E2D9]/60 dark:hover:bg-[#2C2B27]/60 transition-colors cursor-pointer';
      item.dataset.sessionId = session.id;

      const rawTitle = session.title || 'Phiên thẩm định';
      const safeTitle = (window.UIController && window.UIController.escapeHtml)
        ? window.UIController.escapeHtml(rawTitle)
        : rawTitle.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      item.innerHTML = `
        <div class="flex items-center gap-2 min-w-0 flex-1">
          <i class="fa-regular fa-message text-[#DA7756] text-[11px] shrink-0"></i>
          <span class="truncate font-medium" title="${safeTitle}">${safeTitle}</span>
        </div>
        <button class="btn-copy-session opacity-0 group-hover:opacity-100 p-1 hover:text-[#DA7756] text-[#6E6D69] dark:text-[#9A9892] transition-opacity" title="Sao chép liên kết phiên">
          <i class="fa-regular fa-link text-[10px]"></i>
        </button>
        <button class="btn-delete-session opacity-0 group-hover:opacity-100 p-1 hover:text-rose-500 text-[#6E6D69] dark:text-[#9A9892] transition-opacity" title="Xóa đoạn chat">
          <i class="fa-regular fa-trash-can text-[10px]"></i>
        </button>
      `;

      // Click vào phiên -> Khôi phục cuộc hội thoại để chat tiếp
      item.addEventListener('click', (e) => {
        if (e.target.closest('.btn-delete-session')) return;
        selectSession(session);
      });

      // Nút sao chép liên kết phiên (/c/{id})
      const btnCopy = item.querySelector('.btn-copy-session');
      btnCopy?.addEventListener('click', async (e) => {
        e.stopPropagation();
        const url = `${window.location.origin}/c/${encodeURIComponent(session.id)}`;
        try {
          await navigator.clipboard.writeText(url);
          btnCopy.innerHTML = '<i class="fa-solid fa-check text-emerald-500 text-[10px]"></i>';
          btnCopy.title = 'Đã sao chép liên kết!';
          setTimeout(() => {
            btnCopy.innerHTML = '<i class="fa-regular fa-link text-[10px]"></i>';
            btnCopy.title = 'Sao chép liên kết phiên';
          }, 1800);
        } catch (err) {
          prompt('Sao chép liên kết phiên:', url);
        }
      });

      // Nút xóa phiên
      const btnDel = item.querySelector('.btn-delete-session');
      btnDel?.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (window.StorageService) {
          await window.StorageService.deleteSession(session.id);
          _sessions = _sessions.filter(s => s.id !== session.id);
          renderSessionList();
        }
      });

      sessionList.appendChild(item);
    });
  }

  // Chọn 1 phiên để chat tiếp.
  async function selectSession(session, updateUrl = true) {
    if (!session) return;

    document.querySelectorAll('.sidebar-session-item').forEach(el => {
      el.classList.remove('bg-[#E5E2D9]', 'dark:bg-[#2C2B27]', 'active', 'ring-1', 'ring-[#DA7756]/30');
    });

    const activeEl = sessionList?.querySelector(`[data-session-id="${session.id}"]`);
    if (activeEl) activeEl.classList.add('bg-[#E5E2D9]', 'dark:bg-[#2C2B27]', 'active', 'ring-1', 'ring-[#DA7756]/30');

    if (updateUrl) {
      window.AppRouter.navigate(`/c/${encodeURIComponent(session.id)}`);
      return;
    }

    // Chuyển sang AppController để khôi phục tin nhắn & ảnh vào khung chat
    if (window.AppController && typeof window.AppController.restoreSession === 'function') {
      window.AppController.restoreSession(session);
    }
  }

  async function handleRouteChange(event) {
    const { route, state = {} } = event.detail;
    const previousRoute = _activeRoute;
    _activeRoute = route;

    if (route.name === 'notFound') {
      window.AppRouter.navigate('/', { replace: true, skipNewChat: true });
      return;
    }

    if (route.name === 'account') {
      userPopover?.classList.remove('hidden');
    } else {
      hideUserPopover();
    }

    if (route.name === 'chat') {
      // Mobile: chọn phiên xong tự trượt sidebar vào để xem chat (kiểu ChatGPT)
      if (window.matchMedia && window.matchMedia('(max-width: 767px)').matches) {
        closeSidebar();
      }
      if (!window.StorageService || !route.sessionId) {
        window.AppRouter.navigate('/', { replace: true, skipNewChat: true });
        window.AppController?.startNewChat(false);
        return;
      }

      const session = await window.StorageService.getSessionById(route.sessionId);
      const currentRoute = window.AppRouter.getCurrentRoute();
      if (currentRoute.name !== 'chat' || currentRoute.sessionId !== route.sessionId) return;

      const ownerId = _currentUser ? _currentUser.id : 'guest';
      if (!session || session.userId !== ownerId) {
        window.AppRouter.navigate('/', { replace: true, skipNewChat: true });
        window.AppController?.startNewChat(false);
        return;
      }

      if (route.legacy) {
        window.AppRouter.navigate(`/c/${encodeURIComponent(session.id)}`, { replace: true, skipNewChat: true });
        return;
      }
      selectSession(session, false);
      return;
    }

    if (previousRoute?.name === 'chat' && route.name === 'home' && _currentUser && !state.skipNewChat) {
      window.AppController?.startNewChat(false);
    }
  }

  // Thêm hoặc cập nhật session (Guest lưu cục bộ dưới userId 'guest')
  async function addSession(sessionData) {
    if (!window.StorageService || !sessionData || !sessionData.id) return;

    const ownerId = _currentUser ? _currentUser.id : 'guest';
    const saved = await window.StorageService.saveSession({
      ...sessionData,
      sessionImages: window.AppController?.state?.currentSessionId === sessionData.id
        ? window.AppController.state.sessionImages || [] : sessionData.sessionImages || [],
      userId: ownerId
    });

    if (saved) {
      const existingIdx = _sessions.findIndex(s => s.id === saved.id);
      if (existingIdx >= 0) {
        _sessions[existingIdx] = saved;
      } else {
        _sessions.unshift(saved);
      }
      // Giới hạn tối đa 10 bản chat
      if (_sessions.length > window.StorageService.MAX_SESSIONS) {
        _sessions = _sessions.slice(0, window.StorageService.MAX_SESSIONS);
      }
      renderSessionList();
    }
  }

  // Cập nhật một phần dữ liệu của phiên đang mở (vd: lưu thêm scoreData)
  async function updateSessionData(sessionId, patch = {}) {
    if (!window.StorageService || !sessionId) return null;
    const existing = await window.StorageService.getSessionById(sessionId);
    if (!existing) return null;
    const merged = { ...existing, ...patch, id: sessionId };
    return addSession(merged);
  }

  // ---------------------------------------------------------------------------
  // 6. KHỞI TẠO BỘ ĐIỀU KHIỂN
  // ---------------------------------------------------------------------------
  function init() {
    // Cache DOM
    eyeBtn = document.getElementById('btn-eye-logo');
    sidebar = document.getElementById('sidebar');
    historySection = document.getElementById('sidebar-history-section');
    sessionList = document.getElementById('sidebar-session-list');
    noHistoryMsg = document.getElementById('sidebar-no-history');
    userTrigger = document.getElementById('sidebar-user-trigger');
    userAvatar = document.getElementById('user-avatar-slot');
    userNameEl = document.getElementById('sidebar-user-name');
    userSubtitleEl = document.getElementById('sidebar-user-subtitle');
    userPopover = document.getElementById('user-popover-menu');
    btnGoogleLogin = document.getElementById('btn-google-login');
    btnLogout = document.getElementById('btn-logout');
    logoutConfirmModal = document.getElementById('logout-confirm-modal');
    btnCancelLogout = document.getElementById('btn-cancel-logout');
    btnConfirmLogout = document.getElementById('btn-confirm-logout');

    // DOM refs modal đăng nhập Gmail (OTP)
    emailLoginModal = document.getElementById('email-login-modal');
    emailStepEl = document.getElementById('email-login-step-email');
    otpStepEl = document.getElementById('email-login-step-otp');
    loginEmailInput = document.getElementById('input-login-email');
    loginOtpInput = document.getElementById('input-login-otp');
    otpTargetEl = document.getElementById('email-login-target');
    btnSendOtp = document.getElementById('btn-send-otp');
    btnVerifyOtp = document.getElementById('btn-verify-otp');
    btnResendOtp = document.getElementById('btn-resend-otp');
    btnCloseEmailLogin = document.getElementById('btn-close-email-login');
    btnGoogleSignin = document.getElementById('btn-google-signin');
    emailLoginErrorEl = document.getElementById('email-login-error');
    emailOtpErrorEl = document.getElementById('email-otp-error');

    themeBtns = {
      system: document.getElementById('theme-btn-system'),
      light: document.getElementById('theme-btn-light'),
      dark: document.getElementById('theme-btn-dark')
    };

    // Áp dụng Theme đã lưu
    applyTheme(_currentThemeMode);

    // Khôi phục User nếu đã lưu
    if (window.StorageService) {
      _currentUser = window.StorageService.getCurrentUser();
    }
    renderUserState();

    // Google OAuth: khởi tạo GIS + kiểm tra redirect token (nếu vừa quay về từ Google)
    initGoogleIdentity();
    checkGoogleRedirectToken();

    // Thiết lập mở sidebar trên màn hình rộng
    if (window.innerWidth < 768) {
      closeSidebar();
    } else {
      openSidebar();
    }
    _syncMobileBackdrop();

    // Backdrop mobile: chạm ra ngoài sidebar để đóng
    document.getElementById('sidebar-backdrop')?.addEventListener('click', closeSidebar);
    window.matchMedia?.('(max-width: 767px)')?.addEventListener?.('change', _syncMobileBackdrop);

    // Sự kiện Nút Con Mắt cố định
    eyeBtn?.addEventListener('click', toggleSidebar);

    // Sự kiện Nút New Chat (Tương tự Claude & ChatGPT)
    document.getElementById('btn-new-chat-sidebar')?.addEventListener('click', () => {
      window.AppController?.startNewChat();
    });

    window.addEventListener('app:routechange', (event) => {
      void handleRouteChange(event);
    });

    // Sự kiện User Popover
    userTrigger?.addEventListener('click', toggleUserPopover);
    document.addEventListener('click', (e) => {
      if (!userPopover || userPopover.classList.contains('hidden')) return;
      if (!userPopover.contains(e.target) && !userTrigger?.contains(e.target)) {
        closeUserPopover();
      }
    });

    // Sự kiện nút chọn theme
    themeBtns.system?.addEventListener('click', () => applyTheme('system'));
    themeBtns.light?.addEventListener('click', () => applyTheme('light'));
    themeBtns.dark?.addEventListener('click', () => applyTheme('dark'));

    // Sự kiện Cài đặt API Key từ menu người dùng — đóng popover VÀ mở modal cài đặt
    document.getElementById('btn-api-key-modal')?.addEventListener('click', () => {
      hideUserPopover();
      window.AppRouter.navigate('/settings/api');
    });

    // Sự kiện Đăng nhập (Google OAuth trong modal + Gmail OTP)
    btnGoogleLogin?.addEventListener('click', openEmailLoginModal);
    btnGoogleSignin?.addEventListener('click', handleGoogleLogin);
    btnSendOtp?.addEventListener('click', handleSendOtp);
    btnVerifyOtp?.addEventListener('click', handleVerifyOtp);
    btnResendOtp?.addEventListener('click', handleResendOtp);
    btnCloseEmailLogin?.addEventListener('click', closeEmailLoginModal);
    emailLoginModal?.addEventListener('click', (e) => {
      if (e.target === emailLoginModal) closeEmailLoginModal();
    });
    loginOtpInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleVerifyOtp();
    });
    loginEmailInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleSendOtp();
    });
    btnLogout?.addEventListener('click', openLogoutConfirm);
    btnCancelLogout?.addEventListener('click', closeLogoutConfirm);
    btnConfirmLogout?.addEventListener('click', handleLogout);
    logoutConfirmModal?.addEventListener('click', (e) => {
      if (e.target === logoutConfirmModal) closeLogoutConfirm();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && logoutConfirmModal && !logoutConfirmModal.classList.contains('hidden')) {
        closeLogoutConfirm();
      }
      if (e.key === 'Escape' && emailLoginModal && !emailLoginModal.classList.contains('hidden')) {
        closeEmailLoginModal();
      }
    });
  }

  return {
    init,
    toggleSidebar,
    openSidebar,
    closeSidebar,
    addSession,
    updateSessionData,
    completeSignIn,
    getCurrentUser: () => _currentUser
  };
})();

// Khởi chạy khi DOM sẵn sàng
document.addEventListener('DOMContentLoaded', () => SidebarController.init());
window.SidebarController = SidebarController;
