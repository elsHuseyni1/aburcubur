const $ = id => document.getElementById(id);
const pad = n => (n < 10 ? '0' + n : '' + n);
const nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('ru-RU');
const money = n => nf2.format(n || 0) + ' ₼';

const STORE_PROFILES = {
  'aburcubur': {
    id: 'aburcubur',
    name: 'Abur Çubur',
    url: 'https://zcjthobakvppowerkxmv.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjanRob2Jha3ZwcG93ZXJreG12Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MTQyNzMsImV4cCI6MjEwNTI5MDI3M30.ZLaSVPvowhwv50cv6W6d8AFYmPpPZ7oS5eZAxZzHI1U'
  },
  'papatya2': {
    id: 'papatya2',
    name: 'Papatya 2',
    url: 'https://ijnbsuupwwyqohysrjlc.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlqbmJzdXVwd3d5cW9oeXNyamxjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MjA1NDUsImV4cCI6MjEwNTI5NjU0NX0.ZjiHo2gOzFdHHK4d7CXYfXrjDcwTyGG9oyQ-E6YtGKY'
  }
};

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

  // 4. Default olaraq Abur Çubur
  return 'aburcubur';
}

function getActiveSupabaseUrl() {
  const pid = getActiveProfileId();
  if (STORE_PROFILES[pid]) return STORE_PROFILES[pid].url;
  const saved = (localStorage.getItem('kassa_supabase_url') || '').trim().replace(/\/+$/, '');
  return saved || STORE_PROFILES['aburcubur'].url;
}

function getActiveSupabaseKey() {
  const pid = getActiveProfileId();
  if (STORE_PROFILES[pid]) return STORE_PROFILES[pid].key;
  const saved = (localStorage.getItem('kassa_supabase_key') || '').trim();
  return saved || STORE_PROFILES['aburcubur'].key;
}

function getActivePassword() {
  return localStorage.getItem('kassa_custom_password') || '';
}

function getActiveStoreName() {
  const pid = getActiveProfileId();
  if (STORE_PROFILES[pid]) return STORE_PROFILES[pid].name;
  const saved = localStorage.getItem('kassa_store_name');
  if (saved && saved !== 'Papatya' && saved !== 'Satış İdarəetmə Paneli' && saved !== 'Papatya — Müştərilər & Borclar') return saved;
  return 'Abur Çubur';
}

function updateStoreTitle() {
  const name = getActiveStoreName();
  const pid = getActiveProfileId();
  const titleEl = $('appStoreTitle');
  if (titleEl) titleEl.textContent = `${name} — Müştərilər & Borclar`;
  const loginTitle = $('loginStoreTitle');
  if (loginTitle) loginTitle.textContent = `${name} Paneli`;
  const pwaName = localStorage.getItem(`kassa_pwa_name_${pid}`) || localStorage.getItem('kassa_pwa_name') || `${name} — Müştərilər Paneli`;
  document.title = pwaName;
  const manifestLink = $('manifestLink');
  if (manifestLink) {
    manifestLink.href = `./manifest.json?pwa_name=${encodeURIComponent(pwaName)}&t=${Date.now()}`;
  }
}

function syncStoreSelectUI() {
  const pid = getActiveProfileId();
  const cardA = $('cardAburCubur');
  const cardP = $('cardPapatya2');
  if (cardA) cardA.classList.toggle('active', pid === 'aburcubur');
  if (cardP) cardP.classList.toggle('active', pid === 'papatya2');
}

function switchStoreProfile(profileId, triggerReload = true) {
  if (!STORE_PROFILES[profileId] && profileId !== 'custom') {
    profileId = 'aburcubur';
  }

  sessionStorage.setItem('kassa_session_profile', profileId);
  if (typeof CUSTOMERS_CACHE !== 'undefined') CUSTOMERS_CACHE.clear();
  localStorage.setItem('kassa_active_profile', profileId);

  if (STORE_PROFILES[profileId]) {
    localStorage.setItem('kassa_supabase_url', STORE_PROFILES[profileId].url);
    localStorage.setItem('kassa_supabase_key', STORE_PROFILES[profileId].key);
    localStorage.setItem('kassa_store_name', STORE_PROFILES[profileId].name);
  }

  syncStoreSelectUI();
  updateStoreTitle();

  const profName = STORE_PROFILES[profileId] ? STORE_PROFILES[profileId].name : 'Fərdi Baza';
  showToast("🏪 Baza Seçildi", `${profName} bazasına qoşulur...`, 'insert');

  if (triggerReload) {
    initApp();
  }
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

let isSoundMuted = false;
let supabaseClient = null;
let realtimeChannel = null;
let CUSTOMERS = [];
const CUSTOMERS_CACHE = new Map();
let filteredCustomers = [];
let currentFilter = 'all';
let currentSortKey = 'cari_borc';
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

    if (type === 'insert' || type === 'payment') {
      const freqs = [587.33, 739.99, 880, 1174.66]; // D5, F#5, A5, D6
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.2, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.35);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.35);
      });
    } else {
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
  const isLight = (saved === 'light');
  if (isLight) {
    document.documentElement.classList.add('light-theme');
    document.body.classList.add('light-theme');
    const icon = $('themeIcon');
    if (icon) {
      icon.className = 'fa-solid fa-moon';
      icon.style.color = '#8b5cf6';
    }
  } else {
    document.documentElement.classList.remove('light-theme');
    document.body.classList.remove('light-theme');
    const icon = $('themeIcon');
    if (icon) {
      icon.className = 'fa-solid fa-sun';
      icon.style.color = '#fbbf24';
    }
  }
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-theme');
  document.documentElement.classList.toggle('light-theme', isLight);
  localStorage.setItem('kassa_theme', isLight ? 'light' : 'dark');
  const icon = $('themeIcon');
  if (icon) {
    icon.className = isLight ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    icon.style.color = isLight ? '#8b5cf6' : '#fbbf24';
  }
}

/* ============ AUTH & GİRİŞ ============ */
function checkAuth() {
  const currentPassword = getActivePassword();
  const savedAuth = localStorage.getItem('kassa_auth_token');
  const remembered = localStorage.getItem('kassa_remember_login') === 'true';
  syncStoreSelectUI();
  updateStoreTitle();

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

function verifyPassword() {
  const entered = ($('passwordInput')?.value || '').trim();
  const currentPassword = getActivePassword();
  let ok = false;

  if (currentPassword && entered === currentPassword) {
    ok = true;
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
    if ($('authError')) $('authError').style.display = 'block';
  }
}

function logout() {
  if (confirm("Paneldən çıxmaq istəyirsiniz?")) {
    localStorage.removeItem('kassa_auth_token');
    localStorage.removeItem('kassa_remember_login');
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
  if (type === 'payment') tIco.innerHTML = '<i class="fa-solid fa-hand-holding-dollar"></i>';
  else if (type === 'delete') tIco.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
  else tIco.innerHTML = '<i class="fa-solid fa-user-check"></i>';

  playChime(type);
  addNotification(title, msg, type);

  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 5000);
}

function loadNotifications() {
  try {
    const raw = localStorage.getItem('musteri_notifications');
    notifications = raw ? JSON.parse(raw) : [];
  } catch (e) { notifications = []; }
  updateNotifBadge();
}

function saveNotifications() {
  try {
    if (notifications.length > 40) notifications = notifications.slice(0, 40);
    localStorage.setItem('musteri_notifications', JSON.stringify(notifications));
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
  list.innerHTML = notifications.map(n => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid var(--line-2)">
      <div>
        <div style="font-size:13px;font-weight:700">${n.title}</div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:2px">${n.msg}</div>
      </div>
      <div style="font-size:10.5px;color:var(--muted);flex:none">${n.time}</div>
    </div>
  `).join('');
}

function clearAllNotifications() {
  notifications = [];
  saveNotifications();
  renderNotificationList();
}

/* ============ SUPABASE & MƏLUMAT ƏLAQƏSİ ============ */
function setConnectionStatus(status, text) {
  const ind = $('liveIndicator');
  const txt = $('liveStatusText');
  ind.className = 'live ' + status;
  txt.textContent = text;
}

function initApp() {
  if (typeof window.supabase === 'undefined' || !window.supabase.createClient) {
    console.warn("Supabase CDN hələ yüklənməyib, 250ms sonra təkrar yoxlanılır...");
    setTimeout(initApp, 250);
    return;
  }
  syncStoreSelectUI();
  updateStoreTitle();

  if (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || window.navigator.standalone === true) {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    if (req && !document.fullscreenElement) {
      req.call(el).catch(() => {});
      window.addEventListener('click', () => { req.call(el).catch(() => {}); }, { once: true });
      window.addEventListener('touchstart', () => { req.call(el).catch(() => {}); }, { once: true, passive: true });
    }
  }
  initClock();
  initSound();
  initTheme();
  loadNotifications();
  initAutoSelfHeal();

  const url = getActiveSupabaseUrl();
  const key = getActiveSupabaseKey();

  try {
    setConnectionStatus('connecting', 'QOŞULUR...');
    supabaseClient = window.supabase.createClient(url, key);
    fetchCustomers();
    setupRealtime();
  } catch (err) {
    console.error("Supabase əlaqə xətası:", err);
    setConnectionStatus('error', 'XƏTA');
  }
}

let fetchCustDebounceTimer = null;
function debouncedFetchCustomers() {
  clearTimeout(fetchCustDebounceTimer);
  fetchCustDebounceTimer = setTimeout(() => {
    fetchCustomers();
  }, 400);
}

async function fetchCustomers() {
  if (!supabaseClient) return;
  setConnectionStatus('connecting', 'YENİLƏNİR...');

  try {
    let allRows = [];
    let from = 0;
    const step = 1000;

    while (true) {
      const { data, error } = await supabaseClient
        .from('musteriler')
        .select('*')
        .eq('is_deleted', false)
        .order('cari_borc', { ascending: false })
        .range(from, from + step - 1);

      if (error) throw error;
      if (!data || data.length === 0) break;

      allRows.push(...data);
      if (data.length < step) break;
      from += step;
      setConnectionStatus('connecting', `YÜKLƏNİR (${allRows.length})...`);
    }

    CUSTOMERS = allRows.map(r => {
      let borc = parseFloat(r.cari_borc) || 0;
      if (Math.abs(borc) < 0.005) borc = 0;
      const limit = parseFloat(r.limit_meblegi) || 0;
      const isOverLimit = limit > 0 && borc > limit;

      if (r.id !== undefined && r.id !== null) {
        CUSTOMERS_CACHE.set(String(r.id), r);
      }

      return {
        id: r.id,
        ad_soyad: r.ad_soyad || 'Adsız müştəri',
        telefon: r.telefon || '',
        unvan: r.unvan || '',
        qeyd: r.qeyd || '',
        limit_meblegi: limit,
        cari_borc: borc,
        is_overlimit: isOverLimit,
        raw: r
      };
    });

    setConnectionStatus('', 'CANLI');
    updateAll();
  } catch (err) {
    console.error("Müştərilər çəkilərkən xəta:", err);
    setConnectionStatus('error', 'BAĞLANTI XƏTASI');
  }
}

/* ============ REALTIME DİNLƏYİCİ ============ */
function setupRealtime() {
  if (!supabaseClient) return;

  if (realtimeChannel) {
    supabaseClient.removeChannel(realtimeChannel);
  }

  realtimeChannel = supabaseClient
    .channel('musteriler-live-channel')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'musteriler' },
      payload => {
        handleRealtimeEvent(payload);
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'borc_odenisleri' },
      payload => {
        const { new: row } = payload;
        const mebleg = parseFloat(row.meblag ?? row.mebleg) || 0;
        showToast(
          "💵 Borc Ödənildi!",
          `${money(mebleg)} məbləğində borc ödənişi qeydə alındı.`,
          'payment'
        );
        debouncedFetchCustomers();
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setConnectionStatus('', 'CANLI');
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        setConnectionStatus('error', 'XƏTA');
      }
    });
}

function handleRealtimeEvent(payload) {
  const { eventType, new: newRow, old: oldRow } = payload;

  if (eventType === 'INSERT') {
    if (newRow && newRow.id !== undefined && newRow.id !== null) {
      CUSTOMERS_CACHE.set(String(newRow.id), newRow);
    }
    const borc = parseFloat(newRow.cari_borc) || 0;
    showToast(
      "👤 Yeni Müştəri Əlavə Edildi!",
      `"${newRow.ad_soyad}" sistemə daxil edildi. Cari Borc: ${money(borc)}`,
      'insert'
    );
    debouncedFetchCustomers();
  } else if (eventType === 'UPDATE') {
    const cached = newRow && newRow.id !== undefined && newRow.id !== null ? CUSTOMERS_CACHE.get(String(newRow.id)) : null;
    if (newRow && newRow.id !== undefined && newRow.id !== null) {
      CUSTOMERS_CACHE.set(String(newRow.id), { ...(cached || {}), ...newRow });
    }
    if (newRow && (newRow.is_deleted === true || newRow.is_deleted === 1)) {
      const delName = newRow.ad_soyad || cached?.ad_soyad || 'Müştəri';
      showToast("🗑️ Müştəri Silindi", `"${delName}" sistemdən silindi`, 'delete');
      debouncedFetchCustomers();
      return;
    }
    const idx = CUSTOMERS.findIndex(c => c.id === newRow.id);
    let newBorc = parseFloat(newRow.cari_borc) || 0;
    if (Math.abs(newBorc) < 0.005) newBorc = 0;
    const limit = parseFloat(newRow.limit_meblegi) || 0;
    let prevBorc = null;

    if (idx !== -1) {
      prevBorc = CUSTOMERS[idx].cari_borc;
      CUSTOMERS[idx].ad_soyad = newRow.ad_soyad || CUSTOMERS[idx].ad_soyad;
      CUSTOMERS[idx].telefon = newRow.telefon || CUSTOMERS[idx].telefon;
      CUSTOMERS[idx].cari_borc = newBorc;
      CUSTOMERS[idx].limit_meblegi = limit;
      CUSTOMERS[idx].is_overlimit = limit > 0 && newBorc > limit;
      CUSTOMERS[idx].raw = newRow;
      updateAll();
    }

    let msg = `"${newRow.ad_soyad}" məlumatları yeniləndi. Cari borc: ${money(newBorc)}`;
    if (prevBorc !== null && prevBorc !== newBorc) {
      const diff = newBorc - prevBorc;
      const diffStr = diff > 0 ? `+${money(diff)} (Nisyə artdı)` : `-${money(Math.abs(diff))} (Ödəniş)`;
      msg = `"${newRow.ad_soyad}" borcu dəyişdi: ${money(newBorc)} (${diffStr})`;
    }

    showToast("💳 Müştəri Borcu Dəyişdi", msg, newBorc < (prevBorc || 0) ? 'payment' : 'insert');
    debouncedFetchCustomers();
  } else if (eventType === 'DELETE') {
    const oldId = oldRow && oldRow.id !== undefined && oldRow.id !== null ? String(oldRow.id) : null;
    const cached = (oldId && CUSTOMERS_CACHE.get(oldId)) || (oldId && CUSTOMERS.find(c => String(c.id) === oldId)) || null;
    const rawDelName = (oldRow && oldRow.ad_soyad) || (cached && cached.ad_soyad) || '';
    const delMsg = rawDelName ? `"${rawDelName}" sistemdən silindi` : "Bir müştəri sistemdən silindi";
    showToast("🗑️ Müştəri Silindi", delMsg, 'delete');
    debouncedFetchCustomers();
  }
}

/* ============ HESABLAMALAR VƏ ANALİTİKA ============ */
function updateAll() {
  calculateKPIs();
  filterAndRender();
}

function calculateKPIs() {
  const totalCount = CUSTOMERS.length;
  const debtors = CUSTOMERS.filter(c => c.cari_borc > 0);
  const cleanCount = CUSTOMERS.filter(c => c.cari_borc <= 0).length;
  const overlimitCount = CUSTOMERS.filter(c => c.is_overlimit).length;

  const totalDebt = debtors.reduce((sum, c) => sum + c.cari_borc, 0);
  const totalLimit = CUSTOMERS.reduce((sum, c) => sum + (c.limit_meblegi > 0 ? c.limit_meblegi : 0), 0);

  const debtorPercent = totalCount > 0 ? ((debtors.length / totalCount) * 100) : 0;

  $('kpiTotalCustomers').textContent = nf0.format(totalCount) + ' nəfər';
  $('kpiTotalDebt').textContent = money(totalDebt);
  $('kpiDebtorsCount').textContent = nf0.format(debtors.length) + ' nəfər';
  $('kpiDebtorPercent').textContent = '% ' + debtorPercent.toFixed(0);
  $('kpiTotalLimit').textContent = money(totalLimit);
  $('kpiCleanCount').textContent = nf0.format(cleanCount) + ' nəfər';

  $('chipAllCount').textContent = totalCount;
  $('chipDebtCount').textContent = debtors.length;
  $('chipCleanCount').textContent = cleanCount;
  $('chipOverlimitCount').textContent = overlimitCount;
}

/* ============ FİLTRLƏMƏ VƏ CƏDVƏL RENDERİ ============ */
function setFilter(filter) {
  currentFilter = filter;
  document.querySelectorAll('#filterChips .chip').forEach(c => {
    c.classList.toggle('active', c.dataset.filter === filter);
  });
  visibleLimit = 50;
  filterAndRender();
}

function normalizeAz(str) {
  if (!str) return '';
  return String(str).toLowerCase()
    .replace(/ə/g, 'e')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ç/g, 'c')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g');
}

function filterAndRender() {
  const q = ($('searchInput').value || '').trim().toLowerCase();
  const normQ = normalizeAz(q);

  filteredCustomers = CUSTOMERS.filter(c => {
    // Axtarış
    if (q) {
      const name = (c.ad_soyad || '').toLowerCase();
      const matchName = name.includes(q) || normalizeAz(name).includes(normQ);
      const matchPhone = (c.telefon || '').toLowerCase().includes(q);
      const address = (c.unvan || '').toLowerCase();
      const matchAddress = address.includes(q) || normalizeAz(address).includes(normQ);
      if (!matchName && !matchPhone && !matchAddress) return false;
    }

    // Kateqoriya filtri
    if (currentFilter === 'debtors') return c.cari_borc > 0;
    if (currentFilter === 'clean') return c.cari_borc <= 0;
    if (currentFilter === 'overlimit') return c.is_overlimit;

    return true;
  });

  // Çeşidləmə
  filteredCustomers.sort((a, b) => {
    let vA = a[currentSortKey];
    let vB = b[currentSortKey];
    if (typeof vA === 'string') {
      return currentSortDir * vA.localeCompare(vB);
    }
    return currentSortDir * ((vA || 0) - (vB || 0));
  });

  renderTable();
}

function sortTable(key) {
  if (currentSortKey === key) {
    currentSortDir = -currentSortDir;
  } else {
    currentSortKey = key;
    currentSortDir = -1; // default olaraq böyükdən kiçiyə
  }

  document.querySelectorAll('th').forEach(th => th.classList.remove('sorted'));
  document.querySelectorAll('th .arw').forEach(a => a.textContent = '▼');

  const activeTh = $(`arw_${key}`)?.parentElement;
  if (activeTh) {
    activeTh.classList.add('sorted');
    $(`arw_${key}`).textContent = currentSortDir === 1 ? '▲' : '▼';
  }

  filterAndRender();
}

function renderTable() {
  const tbody = $('tblBody');
  const count = filteredCustomers.length;
  $('pgTotalCount').textContent = count;

  if (!count) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center;padding:40px;color:var(--muted)">
          <i class="fa-solid fa-users-slash" style="font-size:32px;margin-bottom:10px;display:block"></i>
          Seçilmiş filtrlərə uyğun müştəri tapılmadı
        </td>
      </tr>
    `;
    $('pgVisibleCount').textContent = 0;
    return;
  }

  const rowsToRender = filteredCustomers.slice(0, visibleLimit);
  $('pgVisibleCount').textContent = rowsToRender.length;

  tbody.innerHTML = rowsToRender.map(c => {
    let statusHtml = '';
    let rowStatusCls = 'row-clear';
    if (c.is_overlimit) {
      statusHtml = '<span class="badge-status status-overlimit"><i class="fa-solid fa-triangle-exclamation"></i> Limiti Aşır</span>';
      rowStatusCls = 'row-overlimit';
    } else if (c.cari_borc > 0) {
      statusHtml = '<span class="badge-status status-debt"><i class="fa-solid fa-clock"></i> Nisyə Var</span>';
      rowStatusCls = 'row-debt';
    } else {
      statusHtml = '<span class="badge-status status-clear"><i class="fa-solid fa-check"></i> Borcsuz</span>';
      rowStatusCls = 'row-clear';
    }

    const waPhone = formatPhoneForWa(c.telefon);
    const waLink = waPhone && c.cari_borc > 0 ? getWaLink(c.ad_soyad, c.cari_borc, waPhone) : '';

    return `
      <tr class="${rowStatusCls}">
        <td class="td-musteri-adi" data-label="Müştəri"><span class="customer-name-txt">${escapeHtml(c.ad_soyad)}</span></td>
        <td class="td-tel" data-label="Telefon">
          ${c.telefon ? `<a href="tel:${c.telefon}" style="color:inherit;text-decoration:none"><i class="fa-solid fa-phone" style="font-size:10px;margin-right:4px;color:#38bdf8"></i>${c.telefon}</a>` : '—'}
        </td>
        <td class="td-unvan" data-label="Ünvan">${escapeHtml(c.unvan) || '—'}</td>
        <td class="td-limit" data-label="Kredit Limiti">${money(c.limit_meblegi)}</td>
        <td class="td-borc" data-label="Cari Borc" style="color:${c.cari_borc > 0 ? '#fb7185' : '#6ee7b7'}">
          ${money(c.cari_borc)}
        </td>
        <td class="td-status" data-label="Vəziyyət" style="text-align:center">${statusHtml}</td>
        <td class="td-qeyd" data-label="Qeyd">${escapeHtml(c.qeyd) || '—'}</td>
        <td class="td-action" data-label="Əlaqə" style="text-align:center">
          ${waLink ? `
            <a href="${waLink}" target="_blank" rel="noopener noreferrer" class="btn-wa" title="WhatsApp ilə borc bildirişi göndər">
              <i class="fa-brands fa-whatsapp"></i> WhatsApp Xatırlat
            </a>
          ` : ''}
          ${c.telefon ? `
            <a href="tel:${c.telefon}" class="chip btn-call" title="Zəng et">
              <i class="fa-solid fa-phone"></i> Zəng
            </a>
          ` : (waLink ? '' : '—')}
        </td>
      </tr>
    `;
  }).join('');
}

function showMoreRows(step = 50) {
  visibleLimit += step;
  renderTable();
}

function showAllRows() {
  visibleLimit = filteredCustomers.length;
  renderTable();
}

/* ============ WHATSAPP BORC XATIRLATMASI ============ */
function formatPhoneForWa(phone) {
  if (!phone) return '';
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('0')) cleaned = '994' + cleaned.substring(1);
  if (!cleaned.startsWith('994') && cleaned.length === 9) cleaned = '994' + cleaned;
  return cleaned;
}

function getWaLink(name, debt, phone) {
  const storeName = getActiveStoreName();
  const text = `Hörmətli ${name},\n\n"${storeName}" mağazasındakı cari nisyə borcunuz: *${money(debt)}* təşkil edir.\n\nZəhmət olmasa borcunuzu yaxın zamanda bağlamağınızı xahiş edirik.\nTəşəkkür edirik! 🙏`;
  return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
}

/* ============ EXCEL İXRAC ============ */
function exportToExcel() {
  if (!filteredCustomers.length) {
    alert("İxrac ediləcək müştəri yoxdur!");
    return;
  }

  const exportData = filteredCustomers.map((c, idx) => ({
    "№": idx + 1,
    "Müştəri Adı": c.ad_soyad,
    "Telefon": c.telefon,
    "Ünvan": c.unvan,
    "Kredit Limiti (AZN)": c.limit_meblegi,
    "Cari Borc (AZN)": c.cari_borc,
    "Status": c.is_overlimit ? "Limiti Aşır" : (c.cari_borc > 0 ? "Borcu Var" : "Borcsuz"),
    "Qeyd": c.qeyd
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Müştərilər");

  const d = new Date();
  const dateStr = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  XLSX.writeFile(workbook, `musteriler_borclar_${dateStr}.xlsx`);
}

/* ============ AYARLAR ============ */
function openSettingsModal() {
  syncStoreSelectUI();
  $('settingStoreName').value = getActiveStoreName();
  if ($('settingPwaName')) {
    const pid = getActiveProfileId();
    $('settingPwaName').value = localStorage.getItem(`kassa_pwa_name_${pid}`) || localStorage.getItem('kassa_pwa_name') || `${getActiveStoreName()} Kassa`;
  }
  $('settingSupabaseUrl').value = getActiveSupabaseUrl();
  $('settingSupabaseKey').value = getActiveSupabaseKey();
  $('settingPassword').value = getActivePassword();
  $('testConnResult').style.display = 'none';
  $('settingsModal').classList.remove('hidden');
}

function closeSettingsModal() {
  $('settingsModal').classList.add('hidden');
}

async function testSupabaseConnection() {
  const url = $('settingSupabaseUrl').value.trim().replace(/\/+$/, '');
  const key = $('settingSupabaseKey').value.trim();
  const resDiv = $('testConnResult');

  if (!url || !key) {
    resDiv.style.display = 'block';
    resDiv.style.background = 'rgba(251,113,133,.15)';
    resDiv.style.color = '#fda4af';
    resDiv.innerHTML = '❌ URL və Anon Key daxil edilməlidir!';
    return;
  }

  resDiv.style.display = 'block';
  resDiv.style.background = 'rgba(139,92,246,.15)';
  resDiv.style.color = '#c4b5fd';
  resDiv.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Əlaqə yoxlanılır...';

  try {
    const resp = await fetch(`${url}/rest/v1/musteriler?select=id,ad_soyad,cari_borc&limit=1`, {
      headers: { 'apikey': key, 'Authorization': `Bearer ${key}` }
    });

    if (resp.ok) {
      resDiv.style.background = 'rgba(52,211,153,.15)';
      resDiv.style.color = '#6ee7b7';
      resDiv.innerHTML = '✅ <b>Uğurlu!</b> Supabase layihəsinə və `musteriler` cədvəlinə əlaqə quruldu.';
    } else {
      const err = await resp.text();
      resDiv.style.background = 'rgba(251,113,133,.15)';
      resDiv.style.color = '#fda4af';
      resDiv.innerHTML = `❌ Xəta (${resp.status}): ${err.substring(0, 120)}`;
    }
  } catch (e) {
    resDiv.style.background = 'rgba(251,113,133,.15)';
    resDiv.style.color = '#fda4af';
    resDiv.innerHTML = `❌ Şəbəkə xətası: ${e.message}`;
  }
}

function saveSettings() {
  const name = $('settingStoreName').value.trim() || 'Mağaza';
  const pwaName = $('settingPwaName') ? $('settingPwaName').value.trim() : '';
  const url = $('settingSupabaseUrl').value.trim().replace(/\/+$/, '');
  const key = $('settingSupabaseKey').value.trim();
  const pwd = $('settingPassword').value.trim();

  let matchedProfile = 'custom';
  for (const [pid, prof] of Object.entries(STORE_PROFILES)) {
    if (prof.url.toLowerCase() === url.toLowerCase()) {
      matchedProfile = pid;
      break;
    }
  }

  localStorage.setItem('kassa_active_profile', matchedProfile);
  localStorage.setItem('kassa_store_name', name);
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
  showToast("⚙️ Ayarlar Yeniləndi", `${name} ayarları tətbiq edildi!`, 'insert');
  initApp();
}

/* ============ KATEQORİYAYA GÖRƏ SİLMƏ MƏNTİQİ ============ */
let currentDeleteTarget = ''; // 'satislar' | 'mehsullar' | 'musteriler'
const DELETE_CONFIRM_PHRASE = "SİLMƏK İSTƏYİRƏM";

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
  let passOk = false;
  if (validPassword && entered === validPassword) {
    passOk = true;
  } else {
    try {
      const email = localStorage.getItem('kassa_auth_email');
      if (email && supabaseClient) {
        const { error } = await supabaseClient.auth.signInWithPassword({ email, password: entered });
        if (!error) passOk = true;
      }
    } catch(e) {}
  }

  if (!passOk) {
    errorEl.style.display = 'block';
    errorEl.textContent = '❌ Admin şifrəsi yanlışdır!';
    if ($('deleteConfirmPassword')) $('deleteConfirmPassword').focus();
    return;
  }

  errorEl.style.display = 'none';
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Silinir...';

  try {
    if (!supabaseClient) {
      throw new Error("Supabase əlaqəsi aktiv deyil.");
    }

    if (currentDeleteTarget === 'satislar') {
      const { error } = await supabaseClient.from('satislar').delete().not('id', 'is', null);
      if (error) throw error;
      showToast("🗑️ Satışlar Silindi", "Supabase-dəki bütün satış qeydləri uğurla silindi!", 'delete');
    } 
    else if (currentDeleteTarget === 'mehsullar') {
      const { error } = await supabaseClient.from('mehsullar').delete().not('id', 'is', null);
      if (error) throw error;
      showToast("🗑️ Anbar Silindi", "Supabase-dəki bütün məhsullar uğurla silindi!", 'delete');
    } 
    else if (currentDeleteTarget === 'musteriler') {
      try { await supabaseClient.from('borc_odenisleri').delete().not('id', 'is', null); } catch(e) {}
      const { error } = await supabaseClient.from('musteriler').delete().not('id', 'is', null);
      if (error) throw error;
      CUSTOMERS = [];
      filteredCustomers = [];
      updateAll();
      showToast("🗑️ Müştərilər Silindi", "Supabase-dəki bütün müştərilər və borclar uğurla silindi!", 'delete');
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

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/\//g, '&#x2F;');
}

function handleMobNav(target) {
  document.querySelectorAll('.mob-nav-item').forEach(el => el.classList.remove('active'));
  if (target === 'home') {
    document.getElementById('mobNavHome')?.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (target === 'debtors') {
    document.getElementById('mobNavDebtors')?.classList.add('active');
    setFilter('debtors');
    const tbl = document.getElementById('secTable') || document.querySelector('.tbl-panel');
    if (tbl) tbl.scrollIntoView({ behavior: 'smooth' });
  } else if (target === 'customers') {
    document.getElementById('mobNavCust')?.classList.add('active');
    const tbl = document.getElementById('secTable') || document.querySelector('.tbl-panel');
    if (tbl) {
      tbl.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => document.getElementById('searchInput')?.focus(), 350);
    }
  } else if (target === 'clean') {
    document.getElementById('mobNavClean')?.classList.add('active');
    setFilter('clean');
    const tbl = document.getElementById('secTable') || document.querySelector('.tbl-panel');
    if (tbl) tbl.scrollIntoView({ behavior: 'smooth' });
  } else if (target === 'more') {
    document.getElementById('mobNavMore')?.classList.add('active');
    openMoreSheet();
  }
}

function openMoreSheet() {
  document.getElementById('moreSheetBackdrop')?.classList.add('show');
  document.getElementById('moreSheet')?.classList.add('show');
}

function closeMoreSheet() {
  document.getElementById('moreSheetBackdrop')?.classList.remove('show');
  document.getElementById('moreSheet')?.classList.remove('show');
  document.querySelectorAll('.mob-nav-item').forEach(el => el.classList.remove('active'));
  document.getElementById('mobNavHome')?.classList.add('active');
}

/* =====================================================================
   KEŞ VƏ YADDAŞ TƏMİZLƏYİCİSİ (CACHE & MEMORY CLEANER)
   ===================================================================== */
async function forceClearAllCachesAndReload(silent = false) {
  if (!silent && typeof showToast === 'function') {
    showToast("🧹 Keş Təmizlənir...", "Bütün köhnə keş və yaddaş sıfırlanır, zəhmət olmasa gözləyin", 'update');
  }

  try {
    // 1. Service Worker-ləri ləğv et və keşləri dərhal silməsini əmr et
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        try {
          if (reg.active) {
            reg.active.postMessage({ type: 'CLEAR_ALL_CACHES' });
          }
          await reg.unregister();
        } catch(e) {}
      }
    }

    // 2. Cache Storage-də olan bütün keşləri dərhal birdəfəlik sil
    if ('caches' in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      } catch(e) {}
    }

    // 3. Lazımsız bildiriş və müvəqqəti sessiya zibillərini təmizlə (Şifrə və giriş saxlanılır!)
    try {
      localStorage.removeItem('kassa_notifications');
      localStorage.removeItem('musteri_notifications');
      sessionStorage.clear();
    } catch(e) {}

  } catch(e) {
    console.warn("Keş təmizlənməsi zamanı xəbərdarlıq:", e);
  }

  // 4. Ən son versiyanı birbaşa serverdən oxumaq üçün vaxt damğası ilə tam yenilə
  const cleanUrl = window.location.origin + window.location.pathname + '?reload=' + Date.now();
  window.location.replace(cleanUrl);
}

/* =====================================================================
   AVTOMATİK ÖZÜNÜ TƏMİZLƏMƏ VƏ YADDAŞ QORUYUCUSU (AUTO SELF-HEAL)
   ===================================================================== */
function initAutoSelfHeal() {
  const PAGE_START_TIME = Date.now();
  let lastUserActivity = Date.now();

  const resetActivity = () => { lastUserActivity = Date.now(); };
  ['click', 'keydown', 'touchstart', 'mousemove'].forEach(evt => {
    window.addEventListener(evt, resetActivity, { passive: true });
  });

  // Hər 10 dəqiqədən bir vəziyyəti yoxlayırıq
  setInterval(() => {
    const now = new Date();
    const hours = now.getHours();
    const uptimeHours = (Date.now() - PAGE_START_TIME) / (1000 * 60 * 60);
    const idleMinutes = (Date.now() - lastUserActivity) / (1000 * 60);

    // Qayda: Səhifə 24 saatdan çox fasiləsiz açıq qalıbsa VƏ istifadəçi 30 dəqiqədir toxunmursa
    // VƏ YA gecə saat 04:00 - 05:59 arasıdırsa, ən azı 6 saat açıqdırsa və 20 dəqiqədir heç kim toxunmayıbsa
    const isNightTime = (hours >= 4 && hours < 6);
    const isLongUptime = uptimeHours >= 24 && idleMinutes >= 30;
    const isNightAutoHeal = isNightTime && uptimeHours >= 6 && idleMinutes >= 20;

    const isModalOpen = document.querySelector('.modal:not(.hidden), .sheet:not(.hidden)');

    if ((isLongUptime || isNightAutoHeal) && !isModalOpen) {
      console.log('🔄 Auto Self-Heal: Yaddaş və keş avtomatik sıfırlanır...');
      forceClearAllCachesAndReload(true);
    }
  }, 10 * 60 * 1000);
}

window.forceClearAllCachesAndReload = forceClearAllCachesAndReload;

window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initClock();
  checkAuth();
});
