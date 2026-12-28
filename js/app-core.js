/* =====================================================================
   1) KONFİQURASİYA VƏ DEFOLT DƏYƏRLƏR
   ===================================================================== */
// STORE_PROFILES -> ./js/shared-config.js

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

  if (typeof supabaseClient !== 'undefined' && supabaseClient && typeof realtimeChannel !== 'undefined' && realtimeChannel) {
    try { supabaseClient.removeChannel(realtimeChannel); } catch (e) {}
    realtimeChannel = null;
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

