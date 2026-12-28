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
  if (hasValidSession || (isRemembered && currentPassword && (savedAuth === 'session_authenticated' || savedAuth === 'session_' + currentPassword))) {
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
        errorEl.textContent = '⚠️ ' + displayErr;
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
      errorEl.textContent = '⚠️ Xəta: ' + (err.message || 'Giriş uğursuz oldu');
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
        resDiv.textContent = `❌ Xəta (${resp.status}): ${errText.substring(0, 140)}`;
      }
    }
  } catch (err) {
    resDiv.style.background = isLight ? 'rgba(239,68,68,.12)' : 'rgba(251,113,133,.12)';
    resDiv.style.border = isLight ? '1px solid rgba(239,68,68,.3)' : '1px solid rgba(251,113,133,.3)';
    resDiv.style.color = isLight ? '#dc2626' : '#fda4af';
    resDiv.textContent = `❌ Şəbəkə Xətası: URL-i və ya internet bağlantınızı yoxlayın (${err.message})`;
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

  // Köhnə Realtime bağlantısını bağla və yeni Supabase klientinin yaradılmasını təmin et
  if (typeof supabaseClient !== 'undefined' && supabaseClient && typeof realtimeChannel !== 'undefined' && realtimeChannel) {
    try { supabaseClient.removeChannel(realtimeChannel); } catch (e) {}
    realtimeChannel = null;
  }
  supabaseClient = null;
  if (typeof SALES_CACHE !== 'undefined') SALES_CACHE.clear();

  sessionStorage.setItem('kassa_session_profile', matchedProfile);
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
  if (pwd) {
    localStorage.setItem('kassa_custom_password', pwd);
  } else {
    localStorage.removeItem('kassa_custom_password');
  }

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

