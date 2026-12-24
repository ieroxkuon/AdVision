/**
 * =============================================================================
 * ADVISION STORAGE SERVICE — client/js/storageService.js (SOA Data Client)
 * =============================================================================
 * Chịu trách nhiệm lưu trữ và quản lý dữ liệu người dùng & lịch sử trò chuyện:
 *   - Sử dụng IndexedDB để lưu trữ dung lượng lớn (chứa cả hình ảnh base64).
 *   - QUY TẮC GIỚI HẠN AN TOÀN (Token & Quota Optimization):
 *       ├─ MAX_SESSIONS: Tối đa 10 phiên chat gần nhất (tự dọn dẹp phiên cũ)
 *       ├─ MAX_TURNS_PER_SESSION: Tối đa 12 lượt hội thoại gần nhất mỗi phiên
 *   - Hỗ trợ khôi phục đầy đủ tin nhắn và hình ảnh để người dùng tiếp tục chat.
 * =============================================================================
 */

const StorageService = (() => {
  const DB_NAME = 'AdVision_ClientDB';
  const DB_VERSION = 1;
  const STORE_SESSIONS = 'sessions';
  const STORE_USERS = 'users';

  // Giới hạn tiết kiệm token free
  const MAX_SESSIONS = 10;
  const MAX_TURNS_PER_SESSION = 12;

  let _dbPromise = null;

  // ---------------------------------------------------------------------------
  // REMOTE BACKEND — Supabase (PostgREST). IndexedDB chỉ làm cache/fallback offline.
  // Publishable key an toàn cho client; secret key không bao giờ dùng ở đây.
  // ---------------------------------------------------------------------------
  const _remoteEnabled = () => !!(window.AdvConfig && AdvConfig.SUPABASE_URL && AdvConfig.SUPABASE_KEY);
  const _remoteUrl = (qs = '') => `${AdvConfig.SUPABASE_URL}/rest/v1/${AdvConfig.SUPABASE_TABLE}${qs}`;
  const _remoteHeaders = (extra = {}) => ({
    'apikey': AdvConfig.SUPABASE_KEY,
    'Authorization': `Bearer ${AdvConfig.SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    ...extra
  });

  async function _remoteUpsert(record) {
    const row = {
      id: record.id,
      user_id: record.userId,
      title: record.title,
      pinned: !!record.pinned,
      updated_at: record.updatedAt || Date.now(),
      payload: record
    };
    const res = await fetch(_remoteUrl(), {
      method: 'POST',
      headers: _remoteHeaders({ 'Prefer': 'resolution=merge-duplicates' }),
      body: JSON.stringify(row)
    });
    if (!res.ok) throw new Error('remote upsert HTTP ' + res.status);
  }

  async function _remoteList(userId) {
    const qs = `?user_id=eq.${encodeURIComponent(userId)}&select=payload&order=updated_at.desc`;
    const res = await fetch(_remoteUrl(qs), { headers: _remoteHeaders() });
    if (!res.ok) throw new Error('remote list HTTP ' + res.status);
    const rows = await res.json();
    return (rows || []).map(r => r.payload).filter(Boolean);
  }

  async function _remoteGetById(id) {
    const qs = `?id=eq.${encodeURIComponent(id)}&select=payload&limit=1`;
    const res = await fetch(_remoteUrl(qs), { headers: _remoteHeaders() });
    if (!res.ok) throw new Error('remote get HTTP ' + res.status);
    const rows = await res.json();
    return rows && rows[0] ? rows[0].payload : null;
  }

  async function _remoteDelete(id) {
    const res = await fetch(_remoteUrl(`?id=eq.${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers: _remoteHeaders()
    });
    if (!res.ok) throw new Error('remote delete HTTP ' + res.status);
  }

  // ID chủ sở hữu phiên: tài khoản đăng nhập -> user.id; guest -> ID riêng per trình duyệt
  function getOwnerId() {
    const u = getCurrentUser();
    if (u && u.id) return String(u.id);
    try {
      let gid = localStorage.getItem('ADVISION_GUEST_ID');
      if (!gid) {
        gid = 'guest-' + (window.crypto?.randomUUID
          ? crypto.randomUUID()
          : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10));
        localStorage.setItem('ADVISION_GUEST_ID', gid);
      }
      return gid;
    } catch (e) {
      return 'guest';
    }
  }

  // ---------------------------------------------------------------------------
  // CHẾ ĐỘ KHÁCH (chưa đăng nhập) — giống ChatGPT:
  // phiên chat chỉ tồn tại trong bộ nhớ tab hiện tại, KHÔNG lưu IndexedDB,
  // KHÔNG đồng bộ Supabase; mất khi tải lại trang. Đăng nhập -> flush lên cloud.
  // ---------------------------------------------------------------------------
  const _guestStore = new Map(); // id -> record
  const _isGuest = () => !(getCurrentUser() && getCurrentUser().id);

  function _guestList(limit = MAX_SESSIONS) {
    const list = [..._guestStore.values()].sort((a, b) =>
      ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || (b.updatedAt || 0) - (a.updatedAt || 0));
    return limit && limit > 0 ? list.slice(0, limit) : list;
  }

  // Khởi tạo và kết nối IndexedDB
  function getDb() {
    if (_dbPromise) return _dbPromise;

    _dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          const sessionStore = db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
          sessionStore.createIndex('updatedAt', 'updatedAt', { unique: false });
          sessionStore.createIndex('userId', 'userId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_USERS)) {
          db.createObjectStore(STORE_USERS, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    return _dbPromise;
  }

  // ---------------------------------------------------------------------------
  // QUẢN LÝ PHIÊN TRÒ CHUYỆN (SESSIONS)
  // ---------------------------------------------------------------------------

  /**
   * Lưu hoặc cập nhật phiên trò chuyện (Chỉ lưu với người dùng đã đăng nhập)
   * @param {Object} session { id, title, userId, activeImageData, conversationHistory, stage, updatedAt }
   */
  async function saveSession(session) {
    try {
      if (!session) {
        return null;
      }

      const db = await getDb();

      // Giới hạn số lượng tin nhắn trong phiên để tránh tràn context token
      const history = session.conversationHistory || [];
      const trimmedHistory = history.length > MAX_TURNS_PER_SESSION
        ? history.slice(history.length - MAX_TURNS_PER_SESSION)
        : history;

      const record = {
        id: session.id || ('sess-' + Date.now()),
        title: session.title || 'Thẩm định hình ảnh quảng cáo',
        userId: session.userId || 'guest',
        activeImageData: session.activeImageData || null,
        sessionImages: Array.isArray(session.sessionImages) ? session.sessionImages : [],
        conversationHistory: trimmedHistory,
        stage: session.stage || 'image_overview',
        pinned: !!session.pinned,
        updatedAt: Date.now(),
        dateString: new Date().toLocaleDateString('vi-VN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      };

      // Guest: chỉ lưu trong bộ nhớ tab, không chạm IndexedDB/Supabase
      if (_isGuest()) {
        _guestStore.set(record.id, record);
        await cleanupOldSessions(record.userId);
        return record;
      }

      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        const store = tx.objectStore(STORE_SESSIONS);
        store.put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });

      // Đồng bộ lên cloud (IndexedDB chỉ là cache — remote lỗi thì bỏ qua, không chặn lưu)
      if (_remoteEnabled()) {
        try {
          await _remoteUpsert(record);
        } catch (e) {
          console.warn('[StorageService] remote upsert lỗi, giữ bản local:', e.message);
        }
      }

      // Tự động dọn dẹp các phiên cũ nếu vượt quá MAX_SESSIONS (10 phiên)
      await cleanupOldSessions(record.userId);

      return record;
    } catch (err) {
      console.warn('[StorageService] Không thể lưu IndexedDB:', err);
      return null;
    }
  }

  /**
   * Lấy danh sách phiên của người dùng (sắp xếp mới nhất lên đầu)
   * @param {string} userId ID của người dùng
   * @param {number} limit Giới hạn số lượng (mặc định 10 phiên, 0 là lấy hết)
   */
  async function getSessions(userId, limit = MAX_SESSIONS) {
    try {
      if (!userId) return [];

      // Guest: trả danh sách phiên tạm trong bộ nhớ tab hiện tại
      if (_isGuest()) return _guestList(limit);

      // Ưu tiên cloud; lỗi mạng -> fallback IndexedDB cache
      if (_remoteEnabled()) {
        try {
          const remote = await _remoteList(userId);
          remote.sort((a, b) => ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || (b.updatedAt || 0) - (a.updatedAt || 0));
          return limit && limit > 0 ? remote.slice(0, limit) : remote;
        } catch (e) {
          console.warn('[StorageService] remote list lỗi, dùng cache local:', e.message);
        }
      }

      const db = await getDb();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_SESSIONS, 'readonly');
        const store = tx.objectStore(STORE_SESSIONS);
        const request = (userId && userId !== 'all' && store.indexNames.contains('userId'))
          ? store.index('userId').getAll(userId)
          : store.getAll();

        request.onsuccess = () => {
          let list = request.result || [];
          if (userId && userId !== 'all') {
            list = list.filter(item => item.userId === userId);
          }
          // Sắp xếp: phiên ghim lên đầu, còn lại mới nhất lên trước
          list.sort((a, b) => ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || (b.updatedAt || 0) - (a.updatedAt || 0));
          if (limit && limit > 0) {
            resolve(list.slice(0, limit));
          } else {
            resolve(list);
          }
        };

        request.onerror = () => resolve([]);
      });
    } catch (err) {
      return [];
    }
  }

  /**
   * Lấy chi tiết 1 phiên để tiếp tục trò chuyện
   */
  async function getSessionById(id) {
    try {
      if (_isGuest()) return _guestStore.get(id) || null;
      if (_remoteEnabled()) {
        try {
          const remote = await _remoteGetById(id);
          if (remote) return remote;
        } catch (e) {
          console.warn('[StorageService] remote get lỗi, dùng cache local:', e.message);
        }
      }
      const db = await getDb();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_SESSIONS, 'readonly');
        const store = tx.objectStore(STORE_SESSIONS);
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (err) {
      return null;
    }
  }

  /**
   * Xóa 1 phiên trò chuyện
   */
  async function deleteSession(id) {
    try {
      if (_isGuest()) {
        _guestStore.delete(id);
        return true;
      }
      if (_remoteEnabled()) {
        try { await _remoteDelete(id); } catch (e) {
          console.warn('[StorageService] remote delete lỗi:', e.message);
        }
      }
      const db = await getDb();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        tx.objectStore(STORE_SESSIONS).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (err) {
      return false;
    }
  }

  /**
   * Dọn dẹp phiên cũ khi vượt quá giới hạn (Chỉ giữ đúng 10 phiên mới nhất)
   */
  async function cleanupOldSessions(userId) {
    try {
      // Giữ phiên ghim + mới nhất; xóa qua deleteSession để dọn cả cloud lẫn local
      const allSessions = await getSessions(userId, 0); // Lấy toàn bộ không giới hạn
      if (allSessions.length > MAX_SESSIONS) {
        const sorted = [...allSessions].sort((a, b) =>
          ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || (b.updatedAt || 0) - (a.updatedAt || 0));
        const toDelete = sorted.slice(MAX_SESSIONS);
        for (const s of toDelete) {
          await deleteSession(s.id);
        }
      }
    } catch (e) {}
  }

  // ---------------------------------------------------------------------------
  // QUẢN LÝ DỮ LIỆU NGƯỜI DÙNG (USER PROFILE)
  // ---------------------------------------------------------------------------

  async function saveUser(user) {
    try {
      const db = await getDb();
      const tx = db.transaction(STORE_USERS, 'readwrite');
      tx.objectStore(STORE_USERS).put(user);
      localStorage.setItem('adv_current_user', JSON.stringify(user));
    } catch (e) {
      localStorage.setItem('adv_current_user', JSON.stringify(user));
    }

    // Đăng nhập xong -> chuyển các phiên chat tạm của guest sang tài khoản
    // (ghi IndexedDB + đồng bộ Supabase như phiên bình thường)
    if (_guestStore.size > 0 && user && user.id) {
      const pending = [..._guestStore.values()];
      _guestStore.clear();
      for (const rec of pending) {
        try {
          await saveSession({ ...rec, userId: String(user.id) });
        } catch (e) {}
      }
    }
  }

  function getCurrentUser() {
    try {
      const str = localStorage.getItem('adv_current_user');
      return str ? JSON.parse(str) : null;
    } catch (e) {
      return null;
    }
  }

  function clearCurrentUser() {
    localStorage.removeItem('adv_current_user');
  }

  return {
    MAX_SESSIONS,
    MAX_TURNS_PER_SESSION,
    getOwnerId,
    saveSession,
    getSessions,
    getSessionById,
    deleteSession,
    saveUser,
    getCurrentUser,
    clearCurrentUser
  };
})();

window.StorageService = StorageService;

