const $ = id => document.getElementById(id);
const pad = n => (n < 10 ? '0' + n : '' + n);
const nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('ru-RU');
const money = n => nf2.format(n || 0) + ' ₼';

// STORE_PROFILES -> ./js/shared-config.js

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
  if (!window.__musterilerUiInitDone) {
    window.__musterilerUiInitDone = true;
    initSound();
    loadNotifications();
    initAutoSelfHeal();
  }

  const url = getActiveSupabaseUrl();
  const key = getActiveSupabaseKey();

  try {
    setConnectionStatus('connecting', 'QOŞULUR...');
    if (supabaseClient && realtimeChannel) {
      try { supabaseClient.removeChannel(realtimeChannel); } catch (e) {}
      realtimeChannel = null;
    }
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

