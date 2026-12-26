/* =====================================================================
   1) KONFİQURASİYA VƏ DEFOLT DƏYƏRLƏR
   ===================================================================== */
const STORE_PROFILES = {
  'aburcubur': {
    id: 'aburcubur',
    name: 'Abur Çubur',
    email: '',
    url: 'https://zcjthobakvppowerkxmv.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjanRob2Jha3ZwcG93ZXJreG12Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MTQyNzMsImV4cCI6MjEwNTI5MDI3M30.ZLaSVPvowhwv50cv6W6d8AFYmPpPZ7oS5eZAxZzHI1U'
  },
  'papatya2': {
    id: 'papatya2',
    name: 'Papatya 2',
    email: '',
    url: 'https://ijnbsuupwwyqohysrjlc.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlqbmJzdXVwd3d5cW9oeXNyamxjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MjA1NDUsImV4cCI6MjEwNTI5NjU0NX0.ZjiHo2gOzFdHHK4d7CXYfXrjDcwTyGG9oyQ-E6YtGKY'
  }
};

let supabaseClient = null;

function getActiveStoreEmail() {
  return '';
}

function getActiveProfileId() {
  // 1. Əgər istifadəçi cari sessiyada ekrandakı menyudan xüsusi seçim edibsə:
  const sessionSelected = sessionStorage.getItem('kassa_session_profile');
  if (sessionSelected && (STORE_PROFILES[sessionSelected] || sessionSelected === 'custom')) {
    return sessionSelected;
  }

  // 2. Link / URL əsasında avtomatik mağaza təyini (DƏQİQ VƏ BİRBAŞA)
  const href = (window.location.href || '').toLowerCase();
  const path = (window.location.pathname || '').toLowerCase();

  // Məsələn: https://elsenhuseynov2015.github.io/papatya2/
  if (href.includes('papatya2') || path.includes('papatya2') || href.includes('store=papatya2')) {
    return 'papatya2';
  }
  // Məsələn: https://elshuseyni1.github.io/aburcubur/
  if (href.includes('aburcubur') || path.includes('aburcubur') || href.includes('store=aburcubur')) {
    return 'aburcubur';
  }

  // 3. Əgər fərdi server və ya test mühitidirsə, yaddaşdan oxu
  let p = localStorage.getItem('kassa_active_profile');
  if (p && (STORE_PROFILES[p] || p === 'custom')) return p;

  const savedUrl = (localStorage.getItem('kassa_supabase_url') || '').toLowerCase();
  if (savedUrl.includes('ijnbsuupwwyqohysrjlc')) return 'papatya2';
  if (savedUrl.includes('zcjthobakvppowerkxmv')) return 'aburcubur';

  // 4. Default olaraq PC və yerli mühitdə Papatya 2 (əsas aktiv baza)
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
  return saved || STORE_PROFILES['papatya2'].key;
}

function getActivePassword() {
  return localStorage.getItem('kassa_custom_password') || '';
}

function getActiveStoreName() {
  const pid = getActiveProfileId();
  if (STORE_PROFILES[pid]) return STORE_PROFILES[pid].name;
  const saved = localStorage.getItem('kassa_store_name');
  if (saved && saved !== 'Satış İdarəetmə Paneli' && saved !== 'Papatya' && saved !== 'Papatya — Anbar İdarəetməsi') return saved;
  return 'Papatya 2';
}

function getActivePwaName() {
  const pid = getActiveProfileId();
  const profilePwa = localStorage.getItem(`kassa_pwa_name_${pid}`);
  if (profilePwa && profilePwa.trim()) return profilePwa.trim();

  const saved = localStorage.getItem('kassa_pwa_name');
  if (saved && saved.trim()) return saved.trim();

  const storeName = getActiveStoreName();
  return storeName ? `${storeName} Kassa` : 'Papatya Kassa';
}

function updateManifest() {
  const pwaName = getActivePwaName();
  const shortName = pwaName.length > 15 ? pwaName.substring(0, 15) : pwaName;

  // 1. Browser Title & Apple PWA Title
  document.title = `${pwaName} — Satış Paneli`;
  let appleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (!appleMeta) {
    appleMeta = document.createElement('meta');
    appleMeta.name = 'apple-mobile-web-app-title';
    document.head.appendChild(appleMeta);
  }
  appleMeta.content = shortName;

  // 2. Service Worker mesajı (Dinamik PWA manifest)
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    try {
      navigator.serviceWorker.controller.postMessage({
        type: 'SET_PWA_NAME',
        name: pwaName,
        shortName: shortName
      });
    } catch (e) {}
  }

  // 3. Manifest linkini dinamik parametr ilə yeniləyirik
  const manifestLink = $('manifestLink') || document.querySelector('link[rel="manifest"]');
  if (manifestLink) {
    manifestLink.href = `./manifest.json?pwa_name=${encodeURIComponent(pwaName)}&t=${Date.now()}`;
  }
}

function updateStoreTitle() {
  const name = getActiveStoreName();
  const titleEl = $('appStoreTitle');
  if (titleEl) titleEl.textContent = `${name} — Satış Paneli`;
  const loginTitle = $('loginStoreTitle');
  if (loginTitle) loginTitle.textContent = name;
  const storeBadge = $('authStoreName');
  if (storeBadge) storeBadge.textContent = name;
  updateManifest();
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

function switchStoreProfile(profileId, triggerReload = true) {
  if (!STORE_PROFILES[profileId] && profileId !== 'custom') {
    profileId = 'papatya2';
  }

  supabaseClient = null;
  if (typeof SALES_CACHE !== 'undefined') SALES_CACHE.clear();
  sessionStorage.setItem('kassa_session_profile', profileId);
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
  sessionStorage.setItem('kassa_session_profile', val);
  switchStoreProfile(val, true);
}

function selectProfileInModal(profileId) {
  if (STORE_PROFILES[profileId]) {
    $('settingStoreName').value = STORE_PROFILES[profileId].name;
    if ($('settingPwaName')) {
      const savedProfPwa = localStorage.getItem(`kassa_pwa_name_${profileId}`);
      $('settingPwaName').value = savedProfPwa || `${STORE_PROFILES[profileId].name} Kassa`;
    }
    $('settingSupabaseUrl').value = STORE_PROFILES[profileId].url;
    $('settingSupabaseKey').value = STORE_PROFILES[profileId].key;
  }
  localStorage.setItem('kassa_active_profile', profileId);
  syncStoreSelectUI();
}

/* =====================================================================
   2) KÖMƏKÇİ FUNKSİYALAR VƏ FORMATTER
   ===================================================================== */
const pad = n => (n < 10 ? '0' + n : '' + n);
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('ru-RU');
const money  = n => nf2.format(n || 0) + ' ₼';
const money0 = n => {
  const val = parseFloat(n) || 0;
  if (Math.abs(val) > 0 && Math.abs(val) < 1) {
    return nf2.format(val) + ' ₼';
  }
  if (val % 1 !== 0) {
    return nf2.format(val) + ' ₼';
  }
  return nf0.format(Math.round(val)) + ' ₼';
};
const $ = id => document.getElementById(id) || (id === 'chartSub' ? document.getElementById('mainSliderSubtitle') : null);

/* =====================================================================
   3) SƏS SİSTEMİ (Web Audio API Synthesizer)
   ===================================================================== */
let isSoundMuted = false;

function initSound() {
  isSoundMuted = localStorage.getItem('kassa_sound_muted') === 'true';
  updateSoundIcon();
}

function toggleSound() {
  isSoundMuted = !isSoundMuted;
  localStorage.setItem('kassa_sound_muted', isSoundMuted ? 'true' : 'false');
  updateSoundIcon();
  if (!isSoundMuted) playChime(true);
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

function playChime(isSale = true) {
  if (isSoundMuted) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    if (isSale) {
      // Kassada qazanclı "Ka-ching / Ding" akkordu
      const notes = [587.33, 880, 1174.66]; // D5, A5, D6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);

        gain.gain.setValueAtTime(0.22, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.38);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.38);
      });
    } else {
      // Qaytarılma və ya silinmə xəbərdarlıq tonu
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(329.63, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(261.63, ctx.currentTime + 0.26);

      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.32);
    }
  } catch (e) {
    console.warn("Audio play error:", e);
  }
}

function testSoundInSettings() {
  playChime(true);
}

/* =====================================================================
   4) FLOATING TOAST BİLDİRİŞİ
   ===================================================================== */
let toastTimer = null;
function showToast(title, msg, isSale = true, customDate = null) {
  const toast = $('toastNotification');
  const tTitle = $('toastTitle');
  const tMsg = $('toastMsg');
  const tIco = $('toastIco');
  const tTime = $('toastTime');
  if (!toast || !tTitle) return;

  tTitle.textContent = title;
  if (tMsg) tMsg.textContent = msg;

  const d = customDate ? new Date(customDate) : new Date();
  const dateStr = pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear();
  const timeStr = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());

  if (tTime) {
    tTime.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px"><i class="fa-regular fa-calendar-days"></i> ${dateStr}</span> <span style="opacity:0.4">•</span> <span style="display:inline-flex;align-items:center;gap:4px"><i class="fa-regular fa-clock"></i> ${timeStr}</span>`;
  }

  if (isSale) {
    tIco.className = 'toast-ico';
    tIco.innerHTML = '<i class="fa-solid fa-cart-shopping"></i>';
  } else {
    tIco.className = 'toast-ico ret';
    tIco.innerHTML = '<i class="fa-solid fa-arrow-rotate-left"></i>';
  }

  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 4500);
}

/* =====================================================================
   4.1) BİLDİRİŞLƏR SİSTEMİ (Tarixçə, Yaddaş və İdarəetmə)
   ===================================================================== */
let notifications = [];

function notifEscape(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/\//g, '&#x2F;');
}

function loadNotifications() {
  try {
    const raw = localStorage.getItem('kassa_notifications');
    notifications = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(notifications)) notifications = [];
  } catch(e) {
    notifications = [];
  }
  updateNotifBadge();
}

function saveNotifications() {
  try {
    if (notifications.length > 50) {
      notifications = notifications.slice(0, 50);
    }
    localStorage.setItem('kassa_notifications', JSON.stringify(notifications));
  } catch(e) {
    console.error("Bildirişlər yaddaşa yazıla bilmədi:", e);
  }
  updateNotifBadge();
}

function addNotification(title, msg, isSale = true, customDate = null) {
  const d = customDate ? new Date(customDate) : new Date();
  const dateStr = pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear();
  const timeStr = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  const notifItem = {
    id: Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    title: title || 'Bildiriş',
    msg: msg || '',
    isSale: !!isSale,
    date: dateStr,
    time: timeStr,
    timestamp: d.getTime()
  };

  notifications.unshift(notifItem);
  saveNotifications();

  const modal = $('notifModal');
  if (modal && !modal.classList.contains('hidden')) {
    renderNotificationList();
  }
}

function updateNotifBadge() {
  const badge = $('notifBadge');
  const count = notifications.length;
  const mobDot = $('mobNotifDot');
  if (mobDot) { mobDot.classList.toggle('has-unread', count > 0); }
  if (badge) {
    if (count > 0) {
      badge.style.display = 'inline-flex';
      badge.textContent = count > 99 ? '99+' : count;
    } else {
      badge.style.display = 'none';
      badge.textContent = '0';
    }
  }

  const sub = $('notifSubText');
  if (sub) {
    sub.textContent = count > 0 ? `${count} ədəd bildiriş qeydə alınıb` : '0 bildiriş qeydə alınıb';
  }
}

function renderNotificationList() {
  const container = $('notifListContainer');
  if (!container) return;

  if (notifications.length === 0) {
    container.innerHTML = `
      <div style="text-align:center;padding:34px 10px;color:#707c96">
        <i class="fa-regular fa-bell-slash" style="font-size:32px;margin-bottom:10px;display:block;opacity:0.4"></i>
        <span style="font-size:12.5px;font-weight:600">Hələ heç bir bildiriş yoxdur</span>
      </div>`;
    return;
  }

  let html = '';
  notifications.forEach(n => {
    const icoClass = n.isSale ? 'sale' : 'ret';
    const icoSymbol = n.isSale ? 'fa-cart-shopping' : 'fa-arrow-rotate-left';

    // Tarix və Saat: mövcud deyilsə timestamp və ya bugünkü tarixdən çıxarılır
    let dateStr = n.date || '';
    let timeStr = n.time || '';
    if (!dateStr && n.timestamp) {
      const td = new Date(n.timestamp);
      dateStr = pad(td.getDate()) + '.' + pad(td.getMonth() + 1) + '.' + td.getFullYear();
    } else if (!dateStr) {
      const td = new Date();
      dateStr = pad(td.getDate()) + '.' + pad(td.getMonth() + 1) + '.' + td.getFullYear();
    }

    html += `
      <div class="notif-item" id="notif-${n.id}">
        <div class="notif-item-ico ${icoClass}">
          <i class="fa-solid ${icoSymbol}"></i>
        </div>
        <div class="notif-item-body">
          <div class="notif-item-title">${notifEscape(n.title)}</div>
          <div class="notif-item-desc">${notifEscape(n.msg)}</div>
          <div class="notif-item-time">
            <span class="notif-date"><i class="fa-regular fa-calendar-days"></i> ${dateStr}</span>
            <span class="notif-sep">•</span>
            <span class="notif-clock"><i class="fa-regular fa-clock"></i> ${timeStr}</span>
          </div>
        </div>
        <button type="button" class="notif-item-del" onclick="deleteSingleNotification('${n.id}')" title="Bu bildirişi sil">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    `;
  });
  container.innerHTML = html;
}

function toggleNotificationsModal() {
  const modal = $('notifModal');
  if (!modal) return;
  const isHidden = modal.classList.contains('hidden');
  if (isHidden) {
    renderNotificationList();
    modal.classList.remove('hidden');
  } else {
    modal.classList.add('hidden');
  }
}

function closeNotificationsModal() {
  const modal = $('notifModal');
  if (modal) modal.classList.add('hidden');
}

function clearAllNotifications() {
  if (notifications.length === 0) return;
  notifications = [];
  saveNotifications();
  renderNotificationList();
  showToast("🗑️ Bildirişlər Təmizləndi", "Bütün bildirişlər silindi", false);
}

function deleteSingleNotification(id) {
  notifications = notifications.filter(n => n.id !== id);
  saveNotifications();
  renderNotificationList();
}

/* =====================================================================
   5) AUTH & ŞİFRƏ PANELİ (SUPABASE AUTH & TƏHLÜKƏSİZ GİRİŞ)
   ===================================================================== */
function getSupabaseClient() {
  if (typeof supabaseClient !== 'undefined' && supabaseClient) return supabaseClient;
  if (typeof window !== 'undefined' && typeof window.supabase !== 'undefined' && window.supabase.createClient) {
    const url = getActiveSupabaseUrl();
    const key = getActiveSupabaseKey();
    if (!url || !key) return null;
    try {
      supabaseClient = window.supabase.createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true
        }
      });
    } catch (e) {
      console.warn("getSupabaseClient xətası:", e);
    }
  }
  return supabaseClient;
}

async function checkAuth() {
  updateStoreTitle();
  const emailInput = $('authEmailInput');
  // Kiber təhlükəsizlik və məxfilik: Email avtomatik yazılmır, xana həmişə təmiz saxlanılır
  if (emailInput) {
    emailInput.value = '';
  }

  const savedAuth = localStorage.getItem('kassa_auth_token');
  const isRemembered = localStorage.getItem('kassa_remember_login') === 'true';

  // Əgər istifadəçi çıxış edibsə və ya yadda saxlamayıbsa, mütləq giriş ekranını göstər
  if (!savedAuth || !isRemembered) {
    document.documentElement.classList.remove('is-authenticated');
    const authScr = $('authScreen');
    if (authScr) authScr.classList.remove('hidden');
    const pInput = $('passwordInput');
    if (pInput) pInput.disabled = false;
    if (emailInput) emailInput.value = '';
    return;
  }

  const client = getSupabaseClient();
  let hasValidSession = false;

  if (client && client.auth) {
    try {
      const { data } = await client.auth.getSession();
      if (data && data.session) {
        hasValidSession = true;
      }
    } catch (e) {
      console.warn("Supabase Auth session yoxlanışı:", e);
    }
  }

  const currentPassword = getActivePassword();

  // Əgər Supabase Auth sessiyası aktivdirsə və ya lokal fərdi şifrə yadda saxlanılıbsa
  if (hasValidSession || (isRemembered && currentPassword && savedAuth === 'session_' + currentPassword)) {
    const authScr = $('authScreen');
    if (authScr) authScr.classList.add('hidden');
    const pInput = $('passwordInput');
    if (pInput) {
      pInput.blur();
      pInput.disabled = true;
    }
    document.documentElement.classList.add('is-authenticated');
    initApp();
  } else {
    document.documentElement.classList.remove('is-authenticated');
    const authScr = $('authScreen');
    if (authScr) authScr.classList.remove('hidden');
    const pInput = $('passwordInput');
    if (pInput) pInput.disabled = false;
    if (emailInput) emailInput.value = '';
    setTimeout(() => {
      const pInput = $('passwordInput');
      if (pInput) pInput.focus();
    }, 150);
  }
}

async function verifyPassword() {
  const pInput = $('passwordInput');
  const emailInput = $('authEmailInput');
  const entered = (pInput ? pInput.value : '').trim();
  const email = (emailInput ? emailInput.value : '').trim();
  const errorEl = $('authError');
  const box = $('authBox');
  const currentPassword = getActivePassword();
  const rememberChk = $('rememberPasswordChk');
  const shouldRemember = rememberChk ? rememberChk.checked : true;

  if (errorEl) {
    errorEl.style.display = 'none';
    errorEl.innerHTML = '';
  }

  if (!email) {
    if (errorEl) {
      errorEl.style.display = 'block';
      errorEl.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> Zəhmət olmasa email ünvanınızı daxil edin!';
    }
    if (emailInput) emailInput.focus();
    return;
  }

  if (!entered) {
    if (errorEl) {
      errorEl.style.display = 'block';
      errorEl.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> Zəhmət olmasa şifrəni daxil edin!';
    }
    if (pInput) pInput.focus();
    return;
  }

  const btn = document.querySelector('#authScreen .cyber-btn-primary');
  const origBtnHtml = '<span>Daxil Ol</span> <i class="fa-solid fa-arrow-right"></i>';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Yoxlanılır...';
  }

  let authSuccess = false;
  let authType = 'local';
  let serverErrorMessage = '';

  try {
    let client = getSupabaseClient();
    if (!client && typeof window !== 'undefined' && typeof window.supabase === 'undefined') {
      await new Promise(resolve => setTimeout(resolve, 800));
      client = getSupabaseClient();
    }

    // 1. Supabase Server Auth (Email daxil edilibsə)
    if (client && client.auth && email) {
      try {
        // 5 saniyəlik timeout qoruyucusu (heç vaxt fırlanıb ilişib qala bilməz)
        const authPromise = client.auth.signInWithPassword({
          email: email,
          password: entered
        });
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Supabase serveri cavab vermədi (Timeout)")), 5000)
        );

        const res = await Promise.race([authPromise, timeoutPromise]);
        const data = res ? res.data : null;
        const error = res ? res.error : null;

        if (!error && data && data.session) {
          authSuccess = true;
          authType = 'supabase_auth';
        } else if (error) {
          console.warn("Supabase Auth cavabı:", error);
          if (error.message === 'Invalid login credentials') {
            serverErrorMessage = 'Email və ya şifrə yanlışdır!';
          } else if (error.message.includes('Email not confirmed')) {
            serverErrorMessage = 'Supabase: Email təsdiqlənməyib!';
          } else {
            serverErrorMessage = error.message;
          }
        }
      } catch (authErr) {
        console.warn("Supabase Auth sorğu xətası:", authErr);
        serverErrorMessage = authErr.message;
      }
    }

    // 2. Lokal ehtiyat şifrə yoxlanışı (Yalnız istifadəçi əvvəlcədən fərdi şifrə təyin edibsə)
    if (!authSuccess && currentPassword && entered === currentPassword) {
      authSuccess = true;
      authType = 'local_fallback';
    }

    if (authSuccess) {
      // Kiber Təhlükəsizlik: Açıq şifrə heç vaxt localStorage-də saxlanılmır!
      localStorage.setItem('kassa_auth_token', 'session_authenticated');
      localStorage.setItem('kassa_auth_mode', authType);
      // Təhlükəsizlik: Email avtomatik yaddaşa yazılmır
      localStorage.removeItem('kassa_auth_email');

      if (shouldRemember) {
        localStorage.setItem('kassa_remember_login', 'true');
      } else {
        localStorage.removeItem('kassa_remember_login');
      }

      const authScr = $('authScreen');
      if (authScr) authScr.classList.add('hidden');
      if (pInput) {
        pInput.blur();
        pInput.disabled = true;
        pInput.value = '';
      }
      if (emailInput) {
        emailInput.value = '';
      }
      document.documentElement.classList.add('is-authenticated');

      if (authType === 'supabase_auth') {
        showToast("🛡️ Supabase Server Auth", "Server təsdiqi ilə təhlükəsiz giriş edildi!", true);
      } else {
        showToast("🔓 Uğurlu Giriş", "Xoş gəldiniz! Məlumatlar yüklənir...", true);
      }

      if (isPwa()) enterFullScreen();
      initApp();
    } else {
      if (errorEl) {
        errorEl.style.display = 'block';
        const displayErr = serverErrorMessage || 'Şifrə və ya email yanlışdır! Yenidən yoxlayın.';
        errorEl.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${displayErr}`;
      }
      if (box) {
        box.classList.remove('shake');
        void box.offsetWidth;
        box.classList.add('shake');
      }
    }
  } catch (err) {
    console.error("verifyPassword ümumi xəta:", err);
    if (errorEl) {
      errorEl.style.display = 'block';
      errorEl.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> Xəta: ${err.message || 'Giriş uğursuz oldu'}`;
    }
  } finally {
    // Düymə HƏR BİR HALDA açılır və ilkin halına qayıdır (donub qala bilməz)
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = origBtnHtml;
    }
  }
}

function togglePasswordVisibility() {
  const input = $('passwordInput');
  const icon = $('pwdToggleIcon');
  if (input.type === 'password') {
    input.type = 'text';
    icon.className = 'fa-solid fa-eye-slash';
  } else {
    input.type = 'password';
    icon.className = 'fa-solid fa-eye';
  }
}

async function logout(skipConfirm = false) {
  if (!skipConfirm && !confirm("Hesabdan çıxmaq və yeni email/şifrə ilə daxil olmaq istəyirsiniz?")) {
    return;
  }

  try {
    const client = getSupabaseClient();
    if (client && client.auth) {
      await client.auth.signOut();
    }
  } catch (e) {
    console.warn("Supabase signOut xətası:", e);
  }

  supabaseClient = null;

  // Bütün giriş məlumatlarını təmizləyirik
  localStorage.removeItem('kassa_auth_token');
  localStorage.removeItem('kassa_auth_mode');
  localStorage.removeItem('kassa_remember_login');
  localStorage.removeItem('kassa_auth_email');
  sessionStorage.clear();

  // Supabase auth sessiyalarını localStorage-dən silirik
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('sb-') || k.includes('auth-token'))) {
        localStorage.removeItem(k);
      }
    }
  } catch (e) {}

  document.documentElement.classList.remove('is-authenticated');
  if (document.body) document.body.classList.remove('is-authenticated');

  closeSettingsModal();

  const authScr = $('authScreen');
  if (authScr) authScr.classList.remove('hidden');

  const pInput = $('passwordInput');
  if (pInput) {
    pInput.disabled = false;
    pInput.value = '';
  }

  const emailInput = $('authEmailInput');
  if (emailInput) {
    emailInput.value = '';
    setTimeout(() => emailInput.focus(), 150);
  } else {
    setTimeout(() => { if (pInput) pInput.focus(); }, 150);
  }

  showToast("🚪 Hesabdan Çıxış Edildi", "Yeni email və şifrənizi daxil edə bilərsiniz.", true);
}

function toggleSettingsKeyVisibility() {
  const input = $('settingSupabaseKey');
  const icon = $('keyToggleIcon');
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    if (icon) icon.className = 'fa-solid fa-eye-slash';
  } else {
    input.type = 'password';
    if (icon) icon.className = 'fa-solid fa-eye';
  }
}

function toggleSettingsPwdVisibility() {
  const input = $('settingPassword');
  const icon = $('settingPwdToggleIcon');
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    if (icon) icon.className = 'fa-solid fa-eye-slash';
  } else {
    input.type = 'password';
    if (icon) icon.className = 'fa-solid fa-eye';
  }
}

/* =====================================================================
   6) AYARLAR MODALI VƏ SUPABASE TESTİ
   ===================================================================== */
function openSettingsModal() {
  // Təhlükəsizlik: Yalnız daxil olmuş istifadəçi ayarlara baxa bilər
  if (!document.documentElement.classList.contains('is-authenticated')) {
    showToast("🔒 Giriş Tələb Olunur", "Təhlükəsizlik səbəbilə ayarlara yalnız giriş etdikdən sonra baxa bilərsiniz!", false);
    return;
  }

  syncStoreSelectUI();
  $('settingStoreName').value = getActiveStoreName();
  if ($('settingPwaName')) $('settingPwaName').value = getActivePwaName();
  if ($('settingAuthEmail')) $('settingAuthEmail').value = getActiveStoreEmail();
  $('settingSupabaseUrl').value = getActiveSupabaseUrl();
  $('settingSupabaseKey').value = getActiveSupabaseKey();
  $('settingPassword').value = getActivePassword();

  const resDiv = $('testConnResult');
  resDiv.style.display = 'none';
  resDiv.innerHTML = '';

  $('settingsModal').classList.remove('hidden');
}

function closeSettingsModal() {
  $('settingsModal').classList.add('hidden');
}

function resetDefaultCredentials() {
  if (confirm("Standart parametrlərə (Abur Çubur) qaytarmaq istəyirsiniz?")) {
    selectProfileInModal('aburcubur');
    if ($('settingPwaName')) $('settingPwaName').value = 'Abur Çubur Kassa';
    $('settingPassword').value = '';
  }
}

async function testSupabaseInHtml() {
  const url = $('settingSupabaseUrl').value.trim().replace(/\/+$/, '');
  const key = $('settingSupabaseKey').value.trim();
  const resDiv = $('testConnResult');

  const isLight = document.body.classList.contains('light-theme');
  if (!url || !key) {
    resDiv.style.display = 'block';
    resDiv.style.background = isLight ? 'rgba(239,68,68,.12)' : 'rgba(251,113,133,.12)';
    resDiv.style.border = isLight ? '1px solid rgba(239,68,68,.3)' : '1px solid rgba(251,113,133,.3)';
    resDiv.style.color = isLight ? '#dc2626' : '#fda4af';
    resDiv.innerHTML = '❌ <b>Xəta:</b> Supabase URL və Anon Key daxil edilməlidir!';
    return;
  }

  resDiv.style.display = 'block';
  resDiv.style.background = isLight ? 'rgba(99,102,241,.12)' : 'rgba(99,102,241,.12)';
  resDiv.style.border = isLight ? '1px solid rgba(99,102,241,.3)' : '1px solid rgba(99,102,241,.3)';
  resDiv.style.color = isLight ? '#4338ca' : '#a5b4fc';
  resDiv.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Supabase ilə əlaqə yoxlanılır...';

  try {
    const resp = await fetch(`${url}/rest/v1/satislar?select=id,maya_deyeri,qazanc&limit=1`, {
      headers: { 'apikey': key, 'Authorization': `Bearer ${key}` }
    });

    if (resp.ok) {
      resDiv.style.background = isLight ? 'rgba(16,185,129,.14)' : 'rgba(52,211,153,.12)';
      resDiv.style.border = isLight ? '1px solid rgba(16,185,129,.35)' : '1px solid rgba(52,211,153,.35)';
      resDiv.style.color = isLight ? '#047857' : '#6ee7b7';
      resDiv.innerHTML = '✅ <b>Bağlantı Uğurludur!</b> Supabase layihəsinə qoşuldu, `satislar` cədvəli və bütün sütunlar hazırdır.';
    } else {
      const errText = await resp.text();
      if (errText.includes('maya_deyeri') || errText.includes('qazanc') || errText.includes('42703')) {
        resDiv.style.background = isLight ? 'rgba(217,119,6,.12)' : 'rgba(251,191,36,.12)';
        resDiv.style.border = isLight ? '1px solid rgba(217,119,6,.35)' : '1px solid rgba(251,191,36,.35)';
        resDiv.style.color = isLight ? '#b45309' : '#fde68a';
        resDiv.innerHTML = '⚠️ <b>Sütun Çatışmır!</b> `satislar` cədvəlində `maya_deyeri` sütunu yoxdur.<br>Zəhmət olmasa Supabase SQL Editor-da bu əmri icra edin:<br><code style="font-family:monospace;padding:3px 6px;background:rgba(0,0,0,.06);border-radius:6px;display:inline-block;margin-top:4px">ALTER TABLE satislar ADD COLUMN IF NOT EXISTS maya_deyeri NUMERIC DEFAULT 0;</code>';
      } else if (resp.status === 404) {
        resDiv.style.background = isLight ? 'rgba(239,68,68,.12)' : 'rgba(251,113,133,.12)';
        resDiv.style.border = isLight ? '1px solid rgba(239,68,68,.3)' : '1px solid rgba(251,113,133,.3)';
        resDiv.style.color = isLight ? '#dc2626' : '#fda4af';
        resDiv.innerHTML = '❌ <b>Xəta (404):</b> `satislar` cədvəli tapılmadı! Supabase SQL Editor-da cədvəl yaratma skriptini icra edin.';
      } else if (resp.status === 401 || resp.status === 403) {
        resDiv.style.background = isLight ? 'rgba(239,68,68,.12)' : 'rgba(251,113,133,.12)';
        resDiv.style.border = isLight ? '1px solid rgba(239,68,68,.3)' : '1px solid rgba(251,113,133,.3)';
        resDiv.style.color = isLight ? '#dc2626' : '#fda4af';
        resDiv.innerHTML = `❌ <b>Xəta (${resp.status}):</b> Anon Key yanlışdır və ya oxuma icazəsi (RLS) verilməyib!`;
      } else {
        resDiv.style.background = isLight ? 'rgba(239,68,68,.12)' : 'rgba(251,113,133,.12)';
        resDiv.style.border = isLight ? '1px solid rgba(239,68,68,.3)' : '1px solid rgba(251,113,133,.3)';
        resDiv.style.color = isLight ? '#dc2626' : '#fda4af';
        resDiv.innerHTML = `❌ <b>Xəta (${resp.status}):</b> ${errText.substring(0, 140)}`;
      }
    }
  } catch (err) {
    resDiv.style.background = isLight ? 'rgba(239,68,68,.12)' : 'rgba(251,113,133,.12)';
    resDiv.style.border = isLight ? '1px solid rgba(239,68,68,.3)' : '1px solid rgba(251,113,133,.3)';
    resDiv.style.color = isLight ? '#dc2626' : '#fda4af';
    resDiv.innerHTML = `❌ <b>Şəbəkə Xətası:</b> URL-i və ya internet bağlantınızı yoxlayın (${err.message})`;
  }
}

function saveSettingsFromModal() {
  const storeName = $('settingStoreName').value.trim() || 'Mağaza';
  const pwaName = $('settingPwaName') ? $('settingPwaName').value.trim() : '';
  const authEmail = $('settingAuthEmail') ? $('settingAuthEmail').value.trim() : '';
  const url = $('settingSupabaseUrl').value.trim().replace(/\/+$/, '');
  const key = $('settingSupabaseKey').value.trim();
  const pwd = $('settingPassword').value.trim();

  if (authEmail) {
    localStorage.setItem('kassa_auth_email', authEmail);
  }

  let matchedProfile = 'custom';
  for (const [pid, prof] of Object.entries(STORE_PROFILES)) {
    if (prof.url.toLowerCase() === url.toLowerCase()) {
      matchedProfile = pid;
      break;
    }
  }

  localStorage.setItem('kassa_active_profile', matchedProfile);
  localStorage.setItem('kassa_store_name', storeName);
  if (pwaName) {
    localStorage.setItem('kassa_pwa_name', pwaName);
    localStorage.setItem(`kassa_pwa_name_${matchedProfile}`, pwaName);
  } else {
    localStorage.removeItem('kassa_pwa_name');
    localStorage.removeItem(`kassa_pwa_name_${matchedProfile}`);
  }
  localStorage.setItem('kassa_supabase_url', url);
  localStorage.setItem('kassa_supabase_key', key);
  localStorage.setItem('kassa_custom_password', pwd);
  localStorage.setItem('kassa_auth_token', pwd);

  syncStoreSelectUI();
  updateStoreTitle();
  closeSettingsModal();
  showToast("⚙️ Ayarlar Yeniləndi", `${storeName} ayarları tətbiq edildi!`, 'insert');

  initApp();
}

/* =====================================================================
   KATEQORİYAYA GÖRƏ SİLMƏ MƏNTİQİ (TYPE-TO-CONFIRM TƏHLÜKƏSİZLİK QALXANI)
   ===================================================================== */
const DELETE_CONFIRM_PHRASE = "SİLMƏK İSTƏYİRƏM";
let currentDeleteTarget = ''; // 'satislar' | 'mehsullar' | 'musteriler'

function openDeleteCategoryModal(target) {
  currentDeleteTarget = target;
  if ($('deleteConfirmText')) $('deleteConfirmText').value = '';
  if ($('deleteConfirmPassword')) $('deleteConfirmPassword').value = '';
  if ($('deleteError')) $('deleteError').style.display = 'none';

  let title = 'Məlumatları Sil';
  let desc = 'Supabase-dəki seçilmiş məlumatlar silinəcək.';

  if (target === 'satislar') {
    title = '🛒 Satışları Sil';
    desc = '⚠️ <b style="color:#fb7185">DİQQƏT:</b> Supabase bazasındakı <b>bütün satış qeydləri</b> birdəfəlik silinəcək! Bu əməliyyat geri qaytarıla bilməz.';
  } else if (target === 'mehsullar') {
    title = '📦 Anbardakı Malları Sil';
    desc = '⚠️ <b style="color:#fb7185">DİQQƏT:</b> Supabase bazasındakı <b>bütün anbar məhsulları</b> birdəfəlik silinəcək! Bu əməliyyat geri qaytarıla bilməz.';
  } else if (target === 'musteriler') {
    title = '👥 Müştəriləri və Borcları Sil';
    desc = '⚠️ <b style="color:#fb7185">DİQQƏT:</b> Supabase bazasındakı <b>bütün müştəri və borc qeydləri</b> birdəfəlik silinəcək! Bu əməliyyat geri qaytarıla bilməz.';
  }

  $('deleteModalTitle').innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${title}`;
  $('deleteModalDesc').innerHTML = desc;
  updateDeleteBtnState();
  $('deleteCategoryModal').classList.remove('hidden');
  setTimeout(() => {
    if ($('deleteConfirmText')) $('deleteConfirmText').focus();
  }, 150);
}

function updateDeleteBtnState() {
  const textInput = $('deleteConfirmText');
  const pwdInput = $('deleteConfirmPassword');
  const btn = $('btnConfirmDeleteCategory');
  if (!btn) return;

  const enteredText = (textInput ? textInput.value : '').trim().toUpperCase();
  const enteredPwd = (pwdInput ? pwdInput.value : '').trim();

  const isTextValid = enteredText === DELETE_CONFIRM_PHRASE || enteredText === 'SILMEK ISTEYIREM';
  const isPwdProvided = enteredPwd.length >= 3;

  if (isTextValid && isPwdProvided) {
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.cursor = 'pointer';
    btn.style.boxShadow = '0 8px 24px -6px rgba(225,29,72,.7)';
  } else {
    btn.disabled = true;
    btn.style.opacity = '0.35';
    btn.style.cursor = 'not-allowed';
    btn.style.boxShadow = 'none';
  }
}

function closeDeleteCategoryModal() {
  $('deleteCategoryModal').classList.add('hidden');
  if ($('deleteConfirmText')) $('deleteConfirmText').value = '';
  if ($('deleteConfirmPassword')) $('deleteConfirmPassword').value = '';
}

async function confirmDeleteCategory() {
  const textInput = $('deleteConfirmText');
  const enteredText = (textInput ? textInput.value : '').trim().toUpperCase();
  const entered = ($('deleteConfirmPassword')?.value || '').trim();
  const errorEl = $('deleteError');
  const btn = $('btnConfirmDeleteCategory');

  if (enteredText !== DELETE_CONFIRM_PHRASE && enteredText !== 'SILMEK ISTEYIREM') {
    errorEl.style.display = 'block';
    errorEl.textContent = '❌ Təsdiq üçün yuxarıdakı xanaya "SİLMƏK İSTƏYİRƏM" yazmalısınız!';
    if (textInput) textInput.focus();
    return;
  }

  const validPassword = getActivePassword();
  let isPasswordCorrect = false;

  if (validPassword && entered === validPassword) {
    isPasswordCorrect = true;
  } else {
    // Supabase Auth ilə dinamik server təsdiqi
    const client = getSupabaseClient();
    try {
      const { data: userData } = await client.auth.getUser();
      const currentEmail = userData?.user?.email;
      if (client && currentEmail) {
        const { error: testAuthErr } = await client.auth.signInWithPassword({
          email: currentEmail,
          password: entered
        });
        if (!testAuthErr) isPasswordCorrect = true;
      }
    } catch(e) {}
  }

  if (!isPasswordCorrect) {
    errorEl.style.display = 'block';
    errorEl.textContent = '❌ Şifrə yanlışdır! Silinmə yalnız hesaba daxil olmuş admin şifrəsi ilə icra edilə bilər.';
    if ($('deleteConfirmPassword')) $('deleteConfirmPassword').focus();
    return;
  }

  errorEl.style.display = 'none';
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Silinir...';

  try {
    const client = getSupabaseClient();
    if (!client) {
      throw new Error("Supabase əlaqəsi aktiv deyil.");
    }

    if (currentDeleteTarget === 'satislar') {
      const { error } = await client.from('satislar').delete().not('id', 'is', null);
      if (error) throw error;
      SALES = [];
      update();
      showToast("🗑️ Satışlar Silindi", "Supabase-dəki bütün satış qeydləri uğurla silindi!", false);
    } 
    else if (currentDeleteTarget === 'mehsullar') {
      const { error } = await client.from('mehsullar').delete().not('id', 'is', null);
      if (error) throw error;
      showToast("🗑️ Anbar Silindi", "Supabase-dəki bütün məhsullar uğurla silindi!", false);
    } 
    else if (currentDeleteTarget === 'musteriler') {
      try { await client.from('borc_odenisleri').delete().not('id', 'is', null); } catch(e) {}
      const { error } = await client.from('musteriler').delete().not('id', 'is', null);
      if (error) throw error;
      showToast("🗑️ Müştərilər Silindi", "Supabase-dəki bütün müştərilər və borclar uğurla silindi!", false);
    }

    closeDeleteCategoryModal();
    closeSettingsModal();
  } catch (err) {
    console.error("Silinmə xətası:", err);
    errorEl.style.display = 'block';
    if (err.message && err.message.toLowerCase().includes('violates row-level security')) {
      errorEl.textContent = '🛡️ XƏTA: Supabase RLS təhlükəsizlik qaydası client tərəfdən bazanı silməyə icazə vermir!';
    } else {
      errorEl.textContent = `❌ Xəta: ${err.message || 'Məlumatlar silinə bilmədi'}`;
    }
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-trash-can"></i> Silinməni Təsdiqlə';
    updateDeleteBtnState();
  }
}

