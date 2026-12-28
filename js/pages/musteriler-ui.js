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
    const safeTelHref = String(c.telefon || '').replace(/[^0-9+\-\s()]/g, '');
    const safeTelText = escapeHtml(c.telefon);

    return `
      <tr class="${rowStatusCls}">
        <td class="td-musteri-adi" data-label="Müştəri"><span class="customer-name-txt">${escapeHtml(c.ad_soyad)}</span></td>
        <td class="td-tel" data-label="Telefon">
          ${c.telefon ? `<a href="tel:${escapeHtml(safeTelHref)}" style="color:inherit;text-decoration:none"><i class="fa-solid fa-phone" style="font-size:10px;margin-right:4px;color:#38bdf8"></i>${safeTelText}</a>` : '—'}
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
            <a href="tel:${escapeHtml(safeTelHref)}" class="chip btn-call" title="Zəng et">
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

    const isModalOpen = document.querySelector('.modal-overlay:not(.hidden), .modal-backdrop:not(.hidden), .more-sheet.show');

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
