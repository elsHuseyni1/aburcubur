// STORE_PROFILES -> ./js/shared-config.js
const $ = id => document.getElementById(id);

function getActivePassword() {
  return localStorage.getItem('kassa_custom_password') || '';
}

function getActiveProfileId() {
  // 1. İstifadəçi tərəfindən seçilmiş aktiv profil (localStorage / sessionStorage)
  const sessionSelected = sessionStorage.getItem('kassa_session_profile');
  if (sessionSelected && (STORE_PROFILES[sessionSelected] || sessionSelected === 'custom')) {
    return sessionSelected;
  }

  const localSelected = localStorage.getItem('kassa_active_profile');
  if (localSelected && (STORE_PROFILES[localSelected] || localSelected === 'custom')) {
    return localSelected;
  }

  // 2. Yaddaşda saxlanılan mağaza adı və ya URL-i
  const savedStoreName = (localStorage.getItem('kassa_store_name') || '').toLowerCase();
  if (savedStoreName.includes('papatya')) return 'papatya2';
  if (savedStoreName.includes('abur')) return 'aburcubur';

  const savedUrl = (localStorage.getItem('kassa_supabase_url') || '').toLowerCase();
  if (savedUrl.includes('ijnbsuupwwyqohysrjlc')) return 'papatya2';
  if (savedUrl.includes('zcjthobakvppowerkxmv')) return 'aburcubur';

  // 3. Əgər linkdə və ya fayl adında birbaşa göstərilibsə
  const currentHref = (window.location.href || '').toLowerCase();
  if (currentHref.includes('papatya2') || currentHref.includes('papatya')) return 'papatya2';
  if (currentHref.includes('aburcubur')) return 'aburcubur';

  // 4. Default olaraq Papatya 2 (index.html ilə eyni)
  return 'papatya2';
}

function getActiveSupabaseUrl() {
  const pid = getActiveProfileId();
  if (STORE_PROFILES[pid]) return STORE_PROFILES[pid].url;
  const saved = (localStorage.getItem('kassa_supabase_url') || '').trim().replace(/\/+$/, '');
  return saved || STORE_PROFILES['papatya2'].url;
}

function getActiveSupabaseKey() {
  const pid = getActiveProfileId();
  if (STORE_PROFILES[pid]) return STORE_PROFILES[pid].key;
  const saved = (localStorage.getItem('kassa_supabase_key') || '').trim();
  return saved || STORE_PROFILES['aburcubur'].key;
}

function getActiveStoreName() {
  const pid = getActiveProfileId();
  if (STORE_PROFILES[pid]) return STORE_PROFILES[pid].name;
  const saved = localStorage.getItem('kassa_store_name');
  if (saved && saved !== 'Papatya' && saved !== 'Satış İdarəetmə Paneli' && saved !== 'Papatya — Anbar İdarəetməsi') return saved;
  return 'Abur Çubur';
}

function updateStoreTitle() {
  const name = getActiveStoreName();
  const pid = getActiveProfileId();
  const titleEl = $('appStoreTitle');
  if (titleEl) titleEl.textContent = `${name} — Anbar İdarəetməsi`;
  const loginTitle = $('loginStoreTitle');
  if (loginTitle) loginTitle.textContent = `${name} Paneli`;
  const pwaName = localStorage.getItem(`kassa_pwa_name_${pid}`) || localStorage.getItem('kassa_pwa_name') || `${name} — Anbar Paneli`;
  document.title = pwaName;
  const manifestLink = $('manifestLink');
  if (manifestLink) {
    manifestLink.href = `./manifest.json?pwa_name=${encodeURIComponent(pwaName)}&t=${Date.now()}`;
  }
}

function syncStoreSelectUI() {
  const pid = getActiveProfileId();
  const sel = $('headerStoreSelect');
  if (sel) sel.value = pid;

  const cardA = $('cardAburCubur');
  const cardP = $('cardPapatya2');
  if (cardA) cardA.classList.toggle('active', pid === 'aburcubur');
  if (cardP) cardP.classList.toggle('active', pid === 'papatya2');
}

// Səhifə oxunan kimi mağaza adını dərhal tətbiq edirik
try { updateStoreTitle(); syncStoreSelectUI(); } catch(e) {}

function switchStoreProfile(profileId, triggerReload = true) {
  if (!STORE_PROFILES[profileId] && profileId !== 'custom') {
    profileId = 'papatya2';
  }

  sessionStorage.setItem('kassa_session_profile', profileId);
  if (typeof PRODUCTS_CACHE !== 'undefined') PRODUCTS_CACHE.clear();
  localStorage.setItem('kassa_active_profile', profileId);

  if (STORE_PROFILES[profileId]) {
    localStorage.setItem('kassa_supabase_url', STORE_PROFILES[profileId].url);
    localStorage.setItem('kassa_supabase_key', STORE_PROFILES[profileId].key);
    localStorage.setItem('kassa_store_name', STORE_PROFILES[profileId].name);
  }

  syncStoreSelectUI();
  updateStoreTitle();

  const profName = STORE_PROFILES[profileId] ? STORE_PROFILES[profileId].name : 'Fərdi Baza';
  showToast("🏪 Baza Dəyişdirildi", `${profName} bazasına qoşulur...`, 'insert');

  if (triggerReload) {
    initApp();
  }
}

function onHeaderStoreChange(val) {
  if (val === 'custom') {
    openSettingsModal();
    return;
  }
  switchStoreProfile(val, true);
}

function selectProfileInModal(profileId) {
  if (STORE_PROFILES[profileId]) {
    $('settingStoreName').value = STORE_PROFILES[profileId].name;
    if ($('settingPwaName')) {
      $('settingPwaName').value = localStorage.getItem(`kassa_pwa_name_${profileId}`) || `${STORE_PROFILES[profileId].name} Kassa`;
    }
    $('settingSupabaseUrl').value = STORE_PROFILES[profileId].url;
    $('settingSupabaseKey').value = STORE_PROFILES[profileId].key;
  }
  localStorage.setItem('kassa_active_profile', profileId);
  syncStoreSelectUI();
}

const pad = n => (n < 10 ? '0' + n : '' + n);
const nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('ru-RU');
const money = n => nf2.format(n || 0) + ' ₼';
function formatShortDateAz(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return '';
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

let isSoundMuted = false;
let supabaseClient = null;
let realtimeChannel = null;
let PRODUCTS = [];
const PRODUCTS_CACHE = new Map();
let filteredProducts = [];
let currentFilter = 'all';
let currentSortKey = 'total_profit';
let currentSortDir = -1; // -1: azalan, 1: artan
let visibleLimit = 50;
let notifications = [];

/* ============ SAAT VƏ SƏS SİSTEMİ ============ */
function initClock() {
  const update = () => {
    if (!document.hidden) {
      const d = new Date();
      const el = $('clock');
      if (el) el.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    }
  };
  update();
  setInterval(update, 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) update();
  });
}

function initSound() {
  isSoundMuted = localStorage.getItem('kassa_sound_muted') === 'true';
  updateSoundIcon();
}

function toggleSound() {
  isSoundMuted = !isSoundMuted;
  localStorage.setItem('kassa_sound_muted', isSoundMuted ? 'true' : 'false');
  updateSoundIcon();
  if (!isSoundMuted) playChime('insert');
}

function updateSoundIcon() {
  const icon = $('soundIcon');
  if (isSoundMuted) {
    icon.className = 'fa-solid fa-volume-xmark';
    icon.style.color = '#fda4af';
  } else {
    icon.className = 'fa-solid fa-volume-high';
    icon.style.color = '#67e8f9';
  }
}

function playChime(type = 'insert') {
  if (isSoundMuted) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    if (type === 'insert') {
      // Zəngin qələbə akkordu (Yeni məhsul gəldi)
      const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime + idx * 0.07);
        gain.gain.setValueAtTime(0.2, ctx.currentTime + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.07 + 0.35);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.07);
        osc.stop(ctx.currentTime + idx * 0.07 + 0.35);
      });
    } else if (type === 'update') {
      // Zərif iki tonlu bildiriş (Stok yeniləndi)
      const freqs = [440, 659.25];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime + idx * 0.1);
        gain.gain.setValueAtTime(0.18, ctx.currentTime + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.1 + 0.28);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.1);
        osc.stop(ctx.currentTime + idx * 0.1 + 0.28);
      });
    } else {
      // Silinmə xəbərdarlığı
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(329.63, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(220, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch (e) {
    console.warn("Audio xətası:", e);
  }
}

/* ============ TEMA DƏYİŞMƏ ============ */
function initTheme() {
  const saved = localStorage.getItem('kassa_theme');
  if (saved === 'light') {
    document.body.classList.add('light-theme');
    $('themeIcon').className = 'fa-solid fa-moon';
    $('themeIcon').style.color = '#6366f1';
  }
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-theme');
  localStorage.setItem('kassa_theme', isLight ? 'light' : 'dark');
  $('themeIcon').className = isLight ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
  $('themeIcon').style.color = isLight ? '#6366f1' : '#fbbf24';
  renderTable();
  renderAnalytics();
}

/* ============ AUTH & GİRİŞ ============ */
function checkAuth() {
  const currentPassword = getActivePassword();
  const savedAuth = localStorage.getItem('kassa_auth_token');
  const remembered = localStorage.getItem('kassa_remember_login') === 'true';
  const storeName = getActiveStoreName();
  if ($('appStoreTitle')) $('appStoreTitle').textContent = storeName + " — Anbar İdarəetməsi";
  if ($('loginStoreTitle')) $('loginStoreTitle').textContent = storeName;
  document.title = storeName + " — Anbar & Məhsullar";

  const isAuthOk = (savedAuth && (savedAuth.indexOf('session_') === 0 || (currentPassword && savedAuth === currentPassword) || remembered)) || window.__IS_AUTH_PRECHECKED;

  if (isAuthOk) {
    if ($('authScreen')) $('authScreen').classList.add('hidden');
    $('passwordInput')?.blur();
    if ($('passwordInput')) $('passwordInput').disabled = true;
    initApp();
  } else {
    if ($('authScreen')) {
      $('authScreen').classList.remove('hidden');
      if ($('passwordInput')) $('passwordInput').disabled = false;
      setTimeout(() => $('passwordInput')?.focus(), 150);
    } else {
      initApp();
    }
  }
}

async function verifyPassword() {
  const entered = ($('passwordInput')?.value || '').trim();
  const currentPassword = getActivePassword();
  let ok = false;

  if (currentPassword && entered === currentPassword) {
    ok = true;
  } else if (entered && window.supabase) {
    try {
      const sb = window.supabase.createClient(getActiveSupabaseUrl(), getActiveSupabaseKey());
      const { data: sess } = await sb.auth.getSession();
      if (sess?.session?.user?.email) {
        const { error } = await sb.auth.signInWithPassword({ email: sess.session.user.email, password: entered });
        if (!error) ok = true;
      }
    } catch (e) {}
  }

  if (ok) {
    localStorage.setItem('kassa_auth_token', 'session_authenticated');
    if ($('rememberPasswordChk')?.checked) {
      localStorage.setItem('kassa_remember_login', 'true');
    }
    if ($('authScreen')) $('authScreen').classList.add('hidden');
    $('passwordInput')?.blur();
    if ($('passwordInput')) $('passwordInput').disabled = true;
    initApp();
  } else {
    if ($('authError')) {
      $('authError').style.display = 'block';
      if (!currentPassword) {
        $('authError').textContent = '❌ Zəhmət olmasa əvvəlcə Əsas Paneldən (index.html) daxil olun.';
      }
    }
  }
}

function logout() {
  if (confirm("Paneldən çıxmaq istəyirsiniz?")) {
    try { if (supabaseClient && supabaseClient.auth) supabaseClient.auth.signOut().catch(() => {}); } catch (e) {}
    localStorage.removeItem('kassa_auth_token');
    localStorage.removeItem('kassa_remember_login');
    Object.keys(localStorage).forEach(k => { if (k.startsWith('sb-')) localStorage.removeItem(k); });
    location.reload();
  }
}

/* ============ FLOATING TOAST VƏ BİLDİRİŞ TARİXÇƏSİ ============ */
let toastTimer = null;
function showToast(title, msg, type = 'insert') {
  const toast = $('toastNotification');
  const tTitle = $('toastTitle');
  const tMsg = $('toastMsg');
  const tIco = $('toastIco');
  const tTime = $('toastTime');

  tTitle.textContent = title;
  tMsg.textContent = msg;

  const d = new Date();
  tTime.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());

  tIco.className = 'toast-ico ' + type;
  if (type === 'insert') tIco.innerHTML = '<i class="fa-solid fa-box-open"></i>';
  else if (type === 'update') tIco.innerHTML = '<i class="fa-solid fa-pen-to-square"></i>';
  else if (type === 'info') tIco.innerHTML = '<i class="fa-solid fa-circle-info"></i>';
  else tIco.innerHTML = '<i class="fa-solid fa-trash-can"></i>';

  if (type !== 'info') {
    playChime(type);
    addNotification(title, msg, type);
  }

  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 5000);
}

function loadNotifications() {
  try {
    const raw = localStorage.getItem('anbar_notifications');
    notifications = raw ? JSON.parse(raw) : [];
  } catch (e) { notifications = []; }
  updateNotifBadge();
}

function saveNotifications() {
  try {
    if (notifications.length > 40) notifications = notifications.slice(0, 40);
    localStorage.setItem('anbar_notifications', JSON.stringify(notifications));
  } catch (e) {}
  updateNotifBadge();
}

function addNotification(title, msg, type) {
  const d = new Date();
  notifications.unshift({
    id: Date.now(),
    title, msg, type,
    time: pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
  });
  saveNotifications();
}

function updateNotifBadge() {
  const badge = $('notifBadge');
  if (notifications.length > 0) {
    badge.style.display = 'block';
    badge.textContent = notifications.length;
  } else {
    badge.style.display = 'none';
  }
}

function toggleNotificationsModal() {
  const m = $('notifModal');
  const isHidden = m.classList.toggle('hidden');
  if (!isHidden) renderNotificationList();
}

function renderNotificationList() {
  const list = $('notifList');
  if (!notifications.length) {
    list.innerHTML = `<div style="text-align:center;padding:24px;color:var(--muted);font-size:13px"><i class="fa-regular fa-bell-slash" style="font-size:24px;margin-bottom:8px;display:block"></i>Heç bir bildiriş yoxdur</div>`;
    return;
  }
  const escNotif = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  list.innerHTML = notifications.map(n => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid var(--line-2)">
      <div>
        <div style="font-size:13px;font-weight:700">${escNotif(n.title)}</div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:2px">${escNotif(n.msg)}</div>
      </div>
      <div style="font-size:10.5px;color:var(--muted);flex:none">${escNotif(n.time)}</div>
    </div>
  `).join('');
}

function clearAllNotifications() {
  notifications = [];
  saveNotifications();
  renderNotificationList();
}

