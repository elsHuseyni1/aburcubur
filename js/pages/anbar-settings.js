/* ============ EXCEL İXRAC ============ */
function exportToExcel() {
  if (!filteredProducts.length) {
    alert("İxrac ediləcək məhsul yoxdur!");
    return;
  }

  const exportData = filteredProducts.map((p, idx) => ({
    "№": idx + 1,
    "Barkod": p.barkod,
    "Məhsul Adı": p.ad,
    "Ölçü Vahidi": p.is_kilo ? "kq" : "ədəd",
    "Maya Dəyəri (AZN)": p.alis_qiymeti,
    "Satış Qiyməti (AZN)": p.satis_qiymeti,
    "Tək Qazanc (AZN)": p.unit_profit,
    "Marja (%)": Number(p.margin.toFixed(1)),
    "Qalıq Stok": p.stok,
    "Cəmi Maya (AZN)": p.total_cost,
    "Cəmi Gözlənilən Qazanc (AZN)": p.total_profit,
    "Vəziyyət": (p.alis_qiymeti > p.satis_qiymeti) ? "Ziyanlı Mal" : ((p.stok > 0 && p.is_dead_1m) ? "Donmuş (Ölü Mal)" : (p.stok <= 0 ? "Bitib" : (p.stok <= 3 ? "Az qalıb" : "Normal"))),
    "Yatma Müddəti (Gün)": p.idle_days !== null && p.idle_days !== undefined ? p.idle_days : "",
    "Son Dəyişiklik Tarixi": p.idle_date_str || ""
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Anbar");

  const d = new Date();
  const dateStr = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  XLSX.writeFile(workbook, `anbar_mehsullar_${dateStr}.xlsx`);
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
  resDiv.style.background = 'rgba(99,102,241,.15)';
  resDiv.style.color = '#a5b4fc';
  resDiv.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Əlaqə yoxlanılır...';

  try {
    const resp = await fetch(`${url}/rest/v1/mehsullar?select=id,ad,stok&limit=1`, {
      headers: { 'apikey': key, 'Authorization': `Bearer ${key}` }
    });

    if (resp.ok) {
      resDiv.style.background = 'rgba(52,211,153,.15)';
      resDiv.style.color = '#6ee7b7';
      resDiv.innerHTML = '✅ <b>Uğurlu!</b> Supabase layihəsinə və `mehsullar` cədvəlinə əlaqə quruldu.';
    } else {
      const err = await resp.text();
      resDiv.style.background = 'rgba(251,113,133,.15)';
      resDiv.style.color = '#fda4af';
      resDiv.textContent = `❌ Xəta (${resp.status}): ${err.substring(0, 120)}`;
    }
  } catch (e) {
    resDiv.style.background = 'rgba(251,113,133,.15)';
    resDiv.style.color = '#fda4af';
    resDiv.textContent = `❌ Şəbəkə xətası: ${e.message}`;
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

  sessionStorage.setItem('kassa_session_profile', matchedProfile);
  if (typeof PRODUCTS_CACHE !== 'undefined') PRODUCTS_CACHE.clear();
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
  if (pwd) {
    localStorage.setItem('kassa_custom_password', pwd);
  } else {
    localStorage.removeItem('kassa_custom_password');
  }

  syncStoreSelectUI();
  updateStoreTitle();
  closeSettingsModal();
  showToast("⚙️ Ayarlar Yeniləndi", `${name} ayarları tətbiq edildi!`, 'update');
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
      let email = localStorage.getItem('kassa_auth_email');
      if (!email && supabaseClient && supabaseClient.auth) {
        const { data: uData } = await supabaseClient.auth.getUser();
        email = uData?.user?.email || '';
      }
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
      PRODUCTS = [];
      filteredProducts = [];
      updateAll();
      showToast("🗑️ Anbar Silindi", "Supabase-dəki bütün məhsullar uğurla silindi!", 'delete');
    } 
    else if (currentDeleteTarget === 'musteriler') {
      try { await supabaseClient.from('borc_odenisleri').delete().not('id', 'is', null); } catch(e) {}
      const { error } = await supabaseClient.from('musteriler').delete().not('id', 'is', null);
      if (error) throw error;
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
  } else if (target === 'sim') {
    document.getElementById('mobNavSim')?.classList.add('active');
    openPriceSimulatorModal();
  } else if (target === 'products') {
    document.getElementById('mobNavProducts')?.classList.add('active');
    const tbl = document.getElementById('secTable') || document.querySelector('.tbl-panel');
    if (tbl) {
      tbl.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => document.getElementById('searchInput')?.focus(), 350);
    }
  } else if (target === 'analytics') {
    document.getElementById('mobNavAnalytics')?.classList.add('active');
    const an = document.getElementById('secAnalytics') || document.querySelector('.analytics-grid');
    const btn = document.getElementById('btnToggleAnalytics');
    if (an && (an.style.display === 'none' || getComputedStyle(an).display === 'none')) {
      toggleCollapseSection('secAnalytics', btn);
    }
    if (an) an.scrollIntoView({ behavior: 'smooth' });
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

    const isModalOpen = document.querySelector('.modal-overlay:not(.hidden), .modal-backdrop:not(.hidden), .more-sheet.show');

    if ((isLongUptime || isNightAutoHeal) && !isModalOpen) {
      console.log('🔄 Auto Self-Heal: Yaddaş və keş avtomatik sıfırlanır...');
      forceClearAllCachesAndReload(true);
    }
  }, 10 * 60 * 1000);
}

window.forceClearAllCachesAndReload = forceClearAllCachesAndReload;

window.addEventListener('DOMContentLoaded', checkAuth);
