/* =====================================================================
   18) SÜRÜŞDÜRÜLƏ BİLƏN ƏSAS QRAFİK PANELİ (Günlük Dinamika & Dərin Analitika)
   ===================================================================== */
let currentMainSlide = 0;
let currentMainMode = localStorage.getItem('kassa_main_chart_mode') || 'hourly'; // 'hourly', 'profit', 'brackets'

function updateMainSliderHeader() {
  const titleText = $('mainSliderTitleText');
  const subText = $('mainSliderSubtitle');
  const legend = $('mainChartLegend');

  if (currentMainSlide === 0) {
    if (titleText) titleText.textContent = 'Günlük Satış Dinamikası';
    if (subText) subText.textContent = 'Səhifə 1 / 2 • Nəğd və nisyə satışların müqayisəsi';
    if (legend) legend.style.display = 'flex';
  } else {
    if (titleText) titleText.textContent = 'Dərin Satış Analitikası';
    if (legend) legend.style.display = 'none';

    if (subText) {
      if (currentMainMode === 'hourly') {
        subText.textContent = 'Səhifə 2 / 2 • Saatlar üzrə kassa dövriyyəsi və pik saatlar';
      } else if (currentMainMode === 'profit') {
        subText.textContent = 'Səhifə 2 / 2 • Gündəlik xalis qazanc və marja dinamikası';
      } else {
        subText.textContent = 'Səhifə 2 / 2 • Qiymət seqmentləri üzrə dövriyyə payı';
      }
    }
  }
}

function setMainChartMode(mode) {
  if (!['hourly', 'profit', 'brackets'].includes(mode)) mode = 'hourly';
  currentMainMode = mode;
  localStorage.setItem('kassa_main_chart_mode', mode);

  // Pills aktiv statusu
  document.querySelectorAll('.mode-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  // Konteynerlərin gizlədilməsi / göstərilməsi
  const boxHourly = $('modeHourlyBox');
  const boxProfit = $('modeProfitBox');
  const boxBrackets = $('modeBracketsBox');
  if (boxHourly) boxHourly.style.display = mode === 'hourly' ? 'block' : 'none';
  if (boxProfit) boxProfit.style.display = mode === 'profit' ? 'block' : 'none';
  if (boxBrackets) boxBrackets.style.display = mode === 'brackets' ? 'block' : 'none';

  updateMainSliderHeader();
  renderAdvancedCharts(getFiltered());
}

function goToMainSlide(idx) {
  currentMainSlide = idx === 1 ? 1 : 0;
  const track = $('mainSliderTrack');
  const dots = document.querySelectorAll('#mainSliderDots .main-s-dot');

  if (track) {
    track.style.transform = `translateX(-${currentMainSlide * 50}%)`;
  }

  dots.forEach((dot, i) => {
    dot.classList.toggle('active', i === currentMainSlide);
  });

  updateMainSliderHeader();

  if (currentMainSlide === 1) {
    renderAdvancedCharts(getFiltered());
  }
}

function initMainSlider() {
  const prevBtn = $('mainSlidePrev');
  const nextBtn = $('mainSlideNext');
  if (prevBtn) prevBtn.addEventListener('click', () => goToMainSlide(0));
  if (nextBtn) nextBtn.addEventListener('click', () => goToMainSlide(1));

  document.querySelectorAll('#mainSliderDots .main-s-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      const idx = parseInt(dot.dataset.slide, 10) || 0;
      goToMainSlide(idx);
    });
  });

  const viewport = $('mainSliderViewport');
  if (viewport) {
    let touchStartX = 0;
    let touchStartY = 0;

    viewport.addEventListener('touchstart', e => {
      if (e.touches && e.touches[0]) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });

    viewport.addEventListener('touchend', e => {
      if (e.changedTouches && e.changedTouches[0]) {
        const deltaX = touchStartX - e.changedTouches[0].clientX;
        const deltaY = touchStartY - e.changedTouches[0].clientY;

        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 35) {
          if (deltaX > 0) {
            goToMainSlide(1);
          } else {
            goToMainSlide(0);
          }
        }
      }
    }, { passive: true });
  }

  const savedMode = localStorage.getItem('kassa_main_chart_mode') || 'hourly';
  setMainChartMode(savedMode);
}

/* =====================================================================
   19) GECƏ / GÜNDÜZ (DARK / LIGHT) TEMA DƏYİŞMƏSİ
   ===================================================================== */
function initTheme() {
  const savedTheme = localStorage.getItem('kassa_theme') || 'dark';
  applyTheme(savedTheme);
}

function toggleTheme() {
  const isLight = document.body.classList.contains('light-theme');
  const newTheme = isLight ? 'dark' : 'light';
  applyTheme(newTheme);
  localStorage.setItem('kassa_theme', newTheme);
  showToast(
    newTheme === 'light' ? '☀️ Ağ Tema Aktiv' : '🌙 Qaranlıq Tema Aktiv',
    newTheme === 'light' ? 'Gündüz rejimi tətbiq edildi' : 'Gecə kiber rejimi tətbiq edildi',
    true
  );
}

function applyTheme(theme) {
  const themeIcon = $('themeIcon');
  const themeBtn = $('themeBtn');
  if (theme === 'light') {
    document.body.classList.add('light-theme');
    if (themeIcon) {
      themeIcon.className = 'fa-solid fa-moon';
      themeIcon.style.color = '#6366f1';
    }
    if (themeBtn) themeBtn.title = 'Qaranlıq rejimə keç';
  } else {
    document.body.classList.remove('light-theme');
    if (themeIcon) {
      themeIcon.className = 'fa-solid fa-sun';
      themeIcon.style.color = '#fbbf24';
    }
    if (themeBtn) themeBtn.title = 'Ağ rejimə keç';
  }
}

/* =====================================================================
   20) SAAT VƏ AÇILIŞ (Yaddaş & Prosessor Optimizasiyalı)
   ===================================================================== */
(function tick(){
  if (!document.hidden) {
    const d = new Date();
    const clk = $('clock');
    if (clk) clk.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
  // Sekmə arxa planda olanda taymeri 10 saniyəyə qədər zəiflədirik (CPU və RAM qorunması)
  setTimeout(tick, document.hidden ? 10000 : 1000);
})();

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    const d = new Date();
    const clk = $('clock');
    if (clk) clk.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
});

function startApplication() {
  initTheme();
  initSound();
  loadNotifications();
  initSlider();
  initMainSlider();
  initTopSort();
  syncStoreSelectUI();
  updateStoreTitle();
  const first = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
  setRange(iso(first), iso(TODAY), '00:00', '23:59');
  checkAuth();
  initPwaFullscreen();
  initAutoSelfHeal();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApplication);
} else {
  startApplication();
}

window.addEventListener('resize', () => {
  clearTimeout(window.__rz);
  window.__rz = setTimeout(update, 250);
});


/* =====================================================================
   28) APARAT SÜRƏTLƏNDİRMƏLİ VƏ DONDURMAYAN SCROLL İDARƏETMƏSİ (60 FPS)
   ===================================================================== */
let isScrollTicking = false;

function onWindowScrollThrottled() {
  if (!isScrollTicking) {
    window.requestAnimationFrame(() => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      
      const bar = $('scrollProgress');
      if (bar) bar.style.width = progress + '%';

      const tblScroll = $('tblScroll');
      if (tblScroll) {
        const headers = document.querySelectorAll('thead th');
        const isStuck = tblScroll.getBoundingClientRect().top <= 64;
        headers.forEach(th => th.classList.toggle('is-stuck', isStuck));
      }

      // Mobil Bottom Nav aktiv bölmə izlənməsi
      if (window.innerWidth <= 768) {
        const sheet = $('moreSheet');
        if (!sheet || !sheet.classList.contains('show')) {
          const scrollY = scrollTop + 180;
          const sections = [
            { id: 'sec-table', nav: 'mobNavSales' },
            { id: 'sec-charts', nav: 'mobNavAnalytics' },
            { id: 'sec-kpis', nav: 'mobNavHome' }
          ];
          for (const s of sections) {
            const el = $(s.id);
            if (el && scrollY >= el.offsetTop) {
              document.querySelectorAll('.mob-nav-item').forEach(b => b.classList.remove('active'));
              const activeBtn = $(s.nav);
              if (activeBtn) activeBtn.classList.add('active');
              break;
            }
          }
        }
      }

      isScrollTicking = false;
    });
    isScrollTicking = true;
  }
}

window.addEventListener('scroll', onWindowScrollThrottled, { passive: true });

/* =====================================================================
   29) TAM EKRAN (FULLSCREEN), MOBİL NAV VƏ PWA DƏSTƏYİ
   ===================================================================== */
function isPwa() {
  return window.matchMedia('(display-mode: standalone)').matches ||
         window.matchMedia('(display-mode: fullscreen)').matches ||
         window.matchMedia('(display-mode: minimal-ui)').matches ||
         window.navigator.standalone === true ||
         document.referrer.includes('android-app://');
}

function isCurrentlyFullscreen() {
  return !!(document.fullscreenElement ||
            document.webkitFullscreenElement ||
            document.mozFullScreenElement ||
            document.msFullscreenElement ||
            window.matchMedia('(display-mode: fullscreen)').matches);
}

function enterFullScreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && !document.webkitFullscreenElement && !document.mozFullScreenElement && !document.msFullscreenElement) {
    if (el.requestFullscreen) return el.requestFullscreen().catch(() => {});
    if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
    if (el.mozRequestFullScreen) return el.mozRequestFullScreen();
    if (el.msRequestFullscreen) return el.msRequestFullscreen();
  }
}

function toggleFullScreen() {
  if (!isCurrentlyFullscreen()) {
    enterFullScreen();
  } else {
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    else if (document.mozCancelFullScreen) document.mozCancelFullScreen();
    else if (document.msExitFullscreen) document.msExitFullscreen();
  }
  setTimeout(updateFullscreenIcon, 150);
}

function updateFullscreenIcon() {
  const isFull = isCurrentlyFullscreen() || isPwa();
  const ico = $('fullscreenIcon');
  const btn = $('fullscreenBtn');
  if (ico) {
    ico.className = isFull ? 'fa-solid fa-compress' : 'fa-solid fa-expand';
  }
  if (btn) {
    btn.setAttribute('title', isFull ? 'Tam ekrandan çıx (Esc)' : 'Tam ekran rejimi (F11)');
    btn.classList.toggle('active', isFull);
  }
}

function initPwaFullscreen() {
  if (isPwa()) {
    // 1. Birbaşa tam ekrana cəhd edirik (PWA runtime icazə verirsə)
    enterFullScreen();
    updateFullscreenIcon();

    // 2. Brauzerin "user gesture" təhlükəsizliyinə görə istifadəçinin ekrana ilk toxunuşunda tam ekranı aktivləşdiririk
    const onFirstUserAction = () => {
      enterFullScreen();
      updateFullscreenIcon();
    };

    window.addEventListener('pointerdown', onFirstUserAction, { once: true, passive: true });
    window.addEventListener('touchstart', onFirstUserAction, { once: true, passive: true });
    window.addEventListener('click', onFirstUserAction, { once: true });
  } else {
    updateFullscreenIcon();
  }
}

document.addEventListener('fullscreenchange', updateFullscreenIcon);
document.addEventListener('webkitfullscreenchange', updateFullscreenIcon);
document.addEventListener('mozfullscreenchange', updateFullscreenIcon);
document.addEventListener('MSFullscreenChange', updateFullscreenIcon);
if (window.matchMedia) {
  try {
    window.matchMedia('(display-mode: fullscreen)').addEventListener('change', updateFullscreenIcon);
    window.matchMedia('(display-mode: standalone)').addEventListener('change', updateFullscreenIcon);
  } catch (e) {}
}

function scrollToSection(secId) {
  const el = $(secId) || document.querySelector('.' + secId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  updateMobileNavActive(secId);
}

function updateMobileNavActive(targetId) {
  document.querySelectorAll('.mob-nav-item').forEach(b => {
    b.classList.toggle('active', b.dataset.target === targetId);
  });
}

function openMoreSheet() {
  const sheet = $('moreSheet');
  const backdrop = $('moreSheetBackdrop');
  if (sheet) sheet.classList.add('show');
  if (backdrop) backdrop.classList.add('show');
  updateMobileNavActive('moreMenu');
}

function closeMoreSheet() {
  const sheet = $('moreSheet');
  const backdrop = $('moreSheetBackdrop');
  if (sheet) sheet.classList.remove('show');
  if (backdrop) backdrop.classList.remove('show');
  onWindowScrollThrottled();
}

function handleMobNav(tab) {
  if (tab === 'home') {
    scrollToSection('sec-kpis');
    closeMoreSheet();
  } else if (tab === 'analytics') {
    scrollToSection('sec-charts');
    closeMoreSheet();
  } else if (tab === 'sales') {
    scrollToSection('sec-table');
    closeMoreSheet();
  } else if (tab === 'notifications') {
    toggleNotificationsModal();
    closeMoreSheet();
    updateMobileNavActive('notifModal');
  } else if (tab === 'more') {
    const sheet = $('moreSheet');
    if (sheet && sheet.classList.contains('show')) {
      closeMoreSheet();
    } else {
      openMoreSheet();
    }
  }
}

// PWA Service Worker & Install
let deferredPwaPrompt = null;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => {
        console.log('✅ PWA ServiceWorker qeydiyyatdan keçdi:', reg.scope);
      })
      .catch(err => {
        console.warn('PWA ServiceWorker qeydiyyat xətası:', err);
      });
  });
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPwaPrompt = e;
  const pwaBtn = $('morePwaBtn');
  if (pwaBtn) {
    pwaBtn.style.borderColor = 'rgba(168, 85, 247, 0.4)';
    pwaBtn.style.background = 'rgba(168, 85, 247, 0.08)';
  }
});

function triggerPwaInstall() {
  if (deferredPwaPrompt) {
    deferredPwaPrompt.prompt();
    deferredPwaPrompt.userChoice.then(choice => {
      if (choice.outcome === 'accepted') {
        showToast('PWA Quraşdırma', 'Tətbiq ana ekrana uğurla əlavə olundu!', true);
      }
      deferredPwaPrompt = null;
    });
  } else {
    showToast('PWA Quraşdırma', 'Tətbiqi telefonunuza quraşdırmaq üçün brauzerin menyusundan "Ana ekrana əlavə et" seçin.', true);
  }
}

window.addEventListener('appinstalled', () => {
  showToast('PWA Quraşdırma', 'Tətbiq artıq telefonunuzdadır!', true);
  deferredPwaPrompt = null;
});

/* =====================================================================
   26) SÜRƏTLİ ƏMR & AXTARIŞ (COMMAND PALETTE - Ctrl+K)
   ===================================================================== */
let cmdActiveIndex = 0;
let cmdFiltered = [];

const CMD_ITEMS = [
  { title: 'Bugün', sub: 'Bugünkü satışları göstər', icon: 'fa-calendar-day', action: () => document.querySelector('#presets button[data-preset="today"]')?.click() },
  { title: 'Dünən', sub: 'Dünənki satışlar', icon: 'fa-calendar-minus', action: () => document.querySelector('#presets button[data-preset="yesterday"]')?.click() },
  { title: 'Son 7 gün', sub: 'Həftəlik nəticələr', icon: 'fa-calendar-week', action: () => document.querySelector('#presets button[data-preset="week"]')?.click() },
  { title: 'Bu ay', sub: 'Cari ay', icon: 'fa-calendar', action: () => document.querySelector('#presets button[data-preset="month"]')?.click() },
  { title: 'Keçən ay', sub: 'Əvvəlki ay', icon: 'fa-calendar-plus', action: () => document.querySelector('#presets button[data-preset="lastmonth"]')?.click() },
  { title: 'Son 30 gün', sub: '30 günlük dövr', icon: 'fa-calendar-check', action: () => document.querySelector('#presets button[data-preset="d30"]')?.click() },
  { title: 'Hamısı', sub: 'Bütün dövr', icon: 'fa-infinity', action: () => document.querySelector('#presets button[data-preset="all"]')?.click() },
  { title: 'Nəğd satışlar', sub: 'Yalnız nəğd əməliyyatlar', icon: 'fa-money-bill', action: () => document.querySelector('#payTypes button[data-nov="negd"]')?.click() },
  { title: 'Nisyə satışlar', sub: 'Yalnız nisyə (borc) əməliyyatları', icon: 'fa-file-invoice', action: () => document.querySelector('#payTypes button[data-nov="nisye"]')?.click() },
  { title: 'Qaytarılmalar', sub: 'Yalnız qaytarma əməliyyatları', icon: 'fa-arrow-rotate-left', action: () => document.querySelector('#payTypes button[data-nov="qaytarma"]')?.click() },
  { title: 'Kassa İtkisi', sub: 'Zərərli və xeyirsiz satışlar', icon: 'fa-triangle-exclamation', action: () => filterLossSalesOnly() },
  { title: 'Məlumatları Yenilə', sub: 'Baza ilə təkrar sinxronizasiya', icon: 'fa-rotate', action: () => refreshData() },
  { title: 'Excel İxrac', sub: 'Hesabatı Excel (.xlsx) olaraq yüklə', icon: 'fa-file-excel', action: () => exportToExcel() },
  { title: 'CSV İxrac', sub: 'Hesabatı CSV olaraq yüklə', icon: 'fa-file-csv', action: () => exportToCsv() },
  { title: 'Tema Dəyiş', sub: 'Ağ / Qaranlıq rejim', icon: 'fa-circle-half-stroke', action: () => toggleTheme() },
  { title: 'Ayarlar', sub: 'Panel və baza parametrləri', icon: 'fa-gear', action: () => openSettingsModal() },
  { title: 'Bildirişlər', sub: 'Canlı kassa bildirişləri', icon: 'fa-bell', action: () => toggleNotificationsModal() },
  { title: 'Kassa İtkisi Detalları', sub: 'Detallı itki analizi pəncərəsi', icon: 'fa-list-check', action: () => openLossModal() },
  { title: 'Anbar Paneli', sub: 'Məhsullar və qalıqlar bazası', icon: 'fa-boxes-stacked', action: () => { window.location.href = 'anbar.html'; } },
  { title: 'Müştərilər Paneli', sub: 'Müştərilər və borclar bazası', icon: 'fa-users', action: () => { window.location.href = 'musteriler.html'; } },
  { title: 'Tam Ekran', sub: 'Ekranı böyüt və ya kiçilt', icon: 'fa-expand', action: () => toggleFullScreen() },
  { title: 'Keşi və Yaddaşı Təmizlə', sub: 'Bütün köhnə keşləri sil və səhifəni tam sıfırla', icon: 'fa-broom', action: () => forceClearAllCachesAndReload() },
  { title: 'Diaqnostika və Sürət Testi', sub: 'GPU, şəbəkə və brauzer xətalarını test et', icon: 'fa-stethoscope', action: () => { window.location.href = 'diaqnostika.html'; } }
];

function openCmdPalette() {
  const overlay = $('cmdOverlay');
  if (!overlay) return;
  overlay.classList.add('show');
  const input = $('cmdInput');
  if (input) {
    input.value = '';
    setTimeout(() => input.focus(), 50);
  }
  cmdActiveIndex = 0;
  renderCmdResults('');
}

function closeCmdPalette() {
  const overlay = $('cmdOverlay');
  if (overlay) overlay.classList.remove('show');
}

function renderCmdResults(query) {
  const container = $('cmdResults');
  if (!container) return;

  const rawQ = (query || '').trim();
  const q = rawQ.toLowerCase();
  const cleanQ = q.replace(/^#/, '');
  const normQ = typeof normalizeAz === 'function' ? normalizeAz(cleanQ) : cleanQ;

  let list = [];

  // 1. Əgər istifadəçi axtarış sorğusu yazıbsa, cədvəldə axtarış üçün birinci sıraya qoyuruq
  if (cleanQ) {
    list.push({
      title: `Axtar: "${rawQ}"`,
      sub: 'Cədvəli bu açar sözlə süzgəcdən keçir və cədvələ keç',
      icon: 'fa-magnifying-glass',
      action: () => {
        const sInput = $('search');
        if (sInput) sInput.value = rawQ;
        state.q = rawQ;
        resetPagination();
        update();
        const secTable = $('sec-table') || document.querySelector('.table-panel');
        if (secTable) secTable.scrollIntoView({ behavior: 'smooth' });
      }
    });

    // 2. Canlı məhsul / satış / çek uyğunluqları tapırıq
    if (SALES && SALES.length > 0) {
      const matchedSales = [];
      const seen = new Set();
      for (const s of SALES) {
        const rawBarcode = s.raw && s.raw.barkod ? String(s.raw.barkod) : '';
        const hay = (String(s.mal || '') + ' ' + String(s.musteri || '') + ' ' + String(s.id || '') + ' ' + rawBarcode).toLowerCase();
        const normHay = typeof normalizeAz === 'function' ? normalizeAz(hay) : hay;
        if (hay.includes(cleanQ) || normHay.includes(normQ)) {
          const key = s.id || (s.mal + s.tarix);
          if (!seen.has(key)) {
            seen.add(key);
            matchedSales.push(s);
            if (matchedSales.length >= 4) break;
          }
        }
      }

      matchedSales.forEach(s => {
        const rawId = String(s.id || '');
        const shortId = rawId.length > 8 ? rawId.slice(0, 8) : rawId;
        list.push({
          title: `${s.mal} (${s.qty} ${s.isKilo ? 'kq' : 'əd'}) — ${money(s.satis)}`,
          sub: `${s.tarix} • ${s.musteri || 'Nəğd'} • #${shortId}`,
          icon: 'fa-receipt',
          action: () => {
            if (s.id) openReceiptModal(s.id);
          }
        });
      });
    }
  }

  // 3. Əmrləri süzgəcdən keçiririk
  const matchingCmds = cleanQ ? CMD_ITEMS.filter(item => {
    const t = item.title.toLowerCase();
    const s = item.sub.toLowerCase();
    const normT = typeof normalizeAz === 'function' ? normalizeAz(t) : t;
    const normS = typeof normalizeAz === 'function' ? normalizeAz(s) : s;
    return t.includes(cleanQ) || s.includes(cleanQ) || normT.includes(normQ) || normS.includes(normQ);
  }) : CMD_ITEMS;

  list.push(...matchingCmds);
  cmdFiltered = list;

  if (!cmdFiltered.length) {
    container.innerHTML = `<div style="text-align:center;padding:30px 10px;color:#707c96"><i class="fa-solid fa-magnifying-glass" style="font-size:24px;margin-bottom:8px;display:block;opacity:.4"></i>Heç nə tapılmadı</div>`;
    return;
  }

  container.innerHTML = cmdFiltered.map((item, i) => `
    <div class="cmd-item ${i === cmdActiveIndex ? 'active' : ''}" onclick="executeCmdItem(${i})">
      <div class="cmd-item-ico"><i class="fa-solid ${item.icon}"></i></div>
      <div class="cmd-item-body">
        <div class="cmd-item-title">${escapeHtml(item.title)}</div>
        <div class="cmd-item-sub">${escapeHtml(item.sub)}</div>
      </div>
    </div>`).join('');
}

function executeCmdItem(idx) {
  const item = cmdFiltered[idx];
  if (!item) return;
  closeCmdPalette();
  setTimeout(() => item.action(), 120);
}

// Global pəncərəyə bağlayırıq (inline onclick-lər üçün)
window.openCmdPalette = openCmdPalette;
window.closeCmdPalette = closeCmdPalette;
window.executeCmdItem = executeCmdItem;
window.exportToCsv = exportToCsv;

/* =====================================================================
   27) KEYBOARD SHORTCUTS (KLAVİATURA QISA YOLLARI)
   ===================================================================== */
document.addEventListener('keydown', e => {
  // Ctrl+K və ya Cmd+K -> Command Palette
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openCmdPalette();
    return;
  }

  // Esc -> Pəncərələri bağla
  if (e.key === 'Escape') {
    closeCmdPalette();
    if (typeof closeSettingsModal === 'function') closeSettingsModal();
    if (typeof closeNotificationsModal === 'function') closeNotificationsModal();
    if (typeof closeReceiptModal === 'function') closeReceiptModal();
    if (typeof closeLossModal === 'function') closeLossModal();
    if (typeof closeDeleteCategoryModal === 'function') closeDeleteCategoryModal();
    if (typeof closeMoreSheet === 'function') closeMoreSheet();
    return;
  }

  // Əgər Command Palette açıqdırsa, ox düymələri və Enter idarəetməsi
  const cmdOverlay = $('cmdOverlay');
  if (cmdOverlay && cmdOverlay.classList.contains('show')) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      cmdActiveIndex = Math.min(cmdActiveIndex + 1, cmdFiltered.length - 1);
      renderCmdResults($('cmdInput')?.value || '');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      cmdActiveIndex = Math.max(cmdActiveIndex - 1, 0);
      renderCmdResults($('cmdInput')?.value || '');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeCmdItem(cmdActiveIndex);
    }
    return;
  }

  // Əgər istifadəçi input, textarea və ya select daxilində yazırsa, tək düymə qısa yollarını dayandır
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

  // Tək düyməli qısa yollar
  const key = e.key.toLowerCase();
  if (key === 'r') {
    if (typeof refreshData === 'function') refreshData();
  } else if (key === 't') {
    if (typeof toggleTheme === 'function') toggleTheme();
  } else if (key === 'e') {
    if (typeof exportToExcel === 'function') exportToExcel();
  } else if (key === '/') {
    e.preventDefault();
    const sInput = $('search');
    if (sInput) {
      sInput.focus();
      sInput.select();
    }
  } else if (key >= '1' && key <= '7') {
    const presets = ['today','yesterday','week','month','lastmonth','d30','all'];
    const btn = document.querySelector(`#presets button[data-preset="${presets[parseInt(key, 10) - 1]}"]`);
    if (btn) btn.click();
  }
});

const cmdInputEl = $('cmdInput');
if (cmdInputEl) {
  cmdInputEl.addEventListener('input', e => {
    cmdActiveIndex = 0;
    renderCmdResults(e.target.value);
  });
}

const cmdOverlayEl = $('cmdOverlay');
if (cmdOverlayEl) {
  cmdOverlayEl.addEventListener('click', e => {
    if (e.target === cmdOverlayEl) closeCmdPalette();
  });
}

/* =====================================================================
   28) KEŞ VƏ YADDAŞ TƏMİZLƏYİCİSİ (CACHE & MEMORY CLEANER)
   ===================================================================== */
async function forceClearAllCachesAndReload(silent = false) {
  if (!silent && typeof showToast === 'function') {
    showToast("🧹 Keş Təmizlənir...", "Bütün köhnə keş və yaddaş sıfırlanır, zəhmət olmasa gözləyin", true);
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

    // 3. Lazımsız köhnə bildiriş və müvəqqəti sessiya zibillərini təmizlə (Şifrə və giriş saxlanılır!)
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
   29) AVTOMATİK ÖZÜNÜ TƏMİZLƏMƏ VƏ YADDAŞ QORUYUCUSU (AUTO SELF-HEAL)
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

    const isModalOpen = document.querySelector('.modal-backdrop:not(.hidden), .modal-overlay:not(.hidden), .more-sheet.show');

    if ((isLongUptime || isNightAutoHeal) && !isModalOpen) {
      console.log('🔄 Auto Self-Heal: Yaddaş və keş avtomatik sıfırlanır...');
      forceClearAllCachesAndReload(true);
    }
  }, 10 * 60 * 1000);
}

window.forceClearAllCachesAndReload = forceClearAllCachesAndReload;


/* =====================================================================
   30) QLOBAL WINDOW ƏLAQƏLƏNDİRMƏSİ (HTML onclick uyğunluğu & Modul Təhlükəsizliyi)
   ===================================================================== */
if (typeof window !== 'undefined') {
  Object.assign(window, {
    verifyPassword: typeof verifyPassword !== 'undefined' ? verifyPassword : null,
    openSettingsModal: typeof openSettingsModal !== 'undefined' ? openSettingsModal : null,
    closeSettingsModal: typeof closeSettingsModal !== 'undefined' ? closeSettingsModal : null,
    saveSettingsFromModal: typeof saveSettingsFromModal !== 'undefined' ? saveSettingsFromModal : null,
    logout: typeof logout !== 'undefined' ? logout : null,
    refreshData: typeof refreshData !== 'undefined' ? refreshData : null,
    exportToExcel: typeof exportToExcel !== 'undefined' ? exportToExcel : null,
    goToSlide: typeof goToSlide !== 'undefined' ? goToSlide : null,
    goToMainSlide: typeof goToMainSlide !== 'undefined' ? goToMainSlide : null,
    setMainChartMode: typeof setMainChartMode !== 'undefined' ? setMainChartMode : null,
    setTopSortMode: typeof setTopSortMode !== 'undefined' ? setTopSortMode : null,
    openDeleteCategoryModal: typeof openDeleteCategoryModal !== 'undefined' ? openDeleteCategoryModal : null,
    confirmDeleteCategory: typeof confirmDeleteCategory !== 'undefined' ? confirmDeleteCategory : null,
    closeDeleteCategoryModal: typeof closeDeleteCategoryModal !== 'undefined' ? closeDeleteCategoryModal : null,
    openLossModal: typeof openLossModal !== 'undefined' ? openLossModal : null,
    closeLossModal: typeof closeLossModal !== 'undefined' ? closeLossModal : null,
    exportLossExcel: typeof exportLossExcel !== 'undefined' ? exportLossExcel : null,
    filterLossSalesOnly: typeof filterLossSalesOnly !== 'undefined' ? filterLossSalesOnly : null,
    toggleNotificationsModal: typeof toggleNotificationsModal !== 'undefined' ? toggleNotificationsModal : null,
    closeNotificationsModal: typeof closeNotificationsModal !== 'undefined' ? closeNotificationsModal : null,
    clearAllNotifications: typeof clearAllNotifications !== 'undefined' ? clearAllNotifications : null,
    toggleTheme: typeof toggleTheme !== 'undefined' ? toggleTheme : null,
    toggleSound: typeof toggleSound !== 'undefined' ? toggleSound : null,
    toggleFullScreen: typeof toggleFullScreen !== 'undefined' ? toggleFullScreen : null,
    openCmdPalette: typeof openCmdPalette !== 'undefined' ? openCmdPalette : null,
    forceClearAllCachesAndReload: typeof forceClearAllCachesAndReload !== 'undefined' ? forceClearAllCachesAndReload : null,
    triggerPwaInstall: typeof triggerPwaInstall !== 'undefined' ? triggerPwaInstall : null,
    selectProfileInModal: typeof selectProfileInModal !== 'undefined' ? selectProfileInModal : null,
    testSupabaseInHtml: typeof testSupabaseInHtml !== 'undefined' ? testSupabaseInHtml : null,
    resetDefaultCredentials: typeof resetDefaultCredentials !== 'undefined' ? resetDefaultCredentials : null,
    togglePasswordVisibility: typeof togglePasswordVisibility !== 'undefined' ? togglePasswordVisibility : null,
    toggleSettingsKeyVisibility: typeof toggleSettingsKeyVisibility !== 'undefined' ? toggleSettingsKeyVisibility : null,
    toggleSettingsPwdVisibility: typeof toggleSettingsPwdVisibility !== 'undefined' ? toggleSettingsPwdVisibility : null,
    testSoundInSettings: typeof testSoundInSettings !== 'undefined' ? testSoundInSettings : null,
    setPageStep: typeof setPageStep !== 'undefined' ? setPageStep : null,
    loadMoreRows: typeof loadMoreRows !== 'undefined' ? loadMoreRows : null,
    closeReceiptModal: typeof closeReceiptModal !== 'undefined' ? closeReceiptModal : null,
    printReceiptDirect: typeof printReceiptDirect !== 'undefined' ? printReceiptDirect : null,
    downloadReceiptImage: typeof downloadReceiptImage !== 'undefined' ? downloadReceiptImage : null,
    shareReceiptWhatsApp: typeof shareReceiptWhatsApp !== 'undefined' ? shareReceiptWhatsApp : null,
    closeMoreSheet: typeof closeMoreSheet !== 'undefined' ? closeMoreSheet : null,
    handleMobNav: typeof handleMobNav !== 'undefined' ? handleMobNav : null
  });
}
