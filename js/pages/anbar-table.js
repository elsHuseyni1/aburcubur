/* ============ FİLTRLƏMƏ VƏ CƏDVƏL RENDERİ ============ */
// Peşəkar Çoxölçülü Filtrlər (WPF ilə 1:1 eyni)
let filterVahid = 'Hamisi'; // 'Hamisi' | 'Kilo' | 'Eded'
let filterStok = 'Hamisi'; // 'Hamisi' | 'StokdaVar' | 'AzStok' | 'BitmisStok' | 'OluMallar1Ay' | 'OluMallar2Ay' | 'OluMallar3Ay'
let filterSortOrder = 'created_desc'; // 'created_desc' | 'updated_desc' | 'name_asc' | 'name_desc' | 'price_asc' | 'price_desc' | 'stock_asc' | 'stock_desc'
let filterDatePreset = 'Hamisi'; // 'Hamisi' | 'Bugun' | 'Dunen' | 'BuAy' | 'KecenAy' | 'Ferdi'
let filterStartDate = null; // YYYY-MM-DD
let filterEndDate = null; // YYYY-MM-DD
let filterMinPrice = null;
let filterMaxPrice = null;
let filterMinStock = null;
let filterMaxStock = null;
let filterOnlyFavorites = false;
let filterOnlyZiyanli = false;
let filterShowDeactivated = false;

function getAktivFiltrSayi() {
  let count = 0;
  if (filterVahid !== 'Hamisi') count++;
  if (filterStok !== 'Hamisi') count++;
  if (filterStartDate || filterEndDate) count++;
  if (filterMinPrice !== null || filterMaxPrice !== null) count++;
  if (filterMinStock !== null || filterMaxStock !== null) count++;
  if (filterOnlyFavorites) count++;
  if (filterOnlyZiyanli) count++;
  if (filterShowDeactivated) count++;
  if (filterSortOrder !== 'created_desc') count++;
  return count;
}

function toggleFilterPanel() {
  const panel = $('filterFlyoutPanel');
  const btn = $('btnToggleFilterPanel');
  const arrow = $('filterHubArrow');
  if (!panel) return;
  const isCurrentlyOpen = panel.style.display !== 'none' && panel.style.display !== '';
  if (isCurrentlyOpen) {
    closeFilterPanel();
  } else {
    panel.style.display = 'flex';
    if (btn) btn.classList.add('active');
    if (arrow) arrow.className = 'fa-solid fa-chevron-up filter-hub-arrow';
  }
}

function closeFilterPanel() {
  const panel = $('filterFlyoutPanel');
  const btn = $('btnToggleFilterPanel');
  const arrow = $('filterHubArrow');
  if (panel) panel.style.display = 'none';
  if (btn) btn.classList.remove('active');
  if (arrow) arrow.className = 'fa-solid fa-chevron-down filter-hub-arrow';
}

function setVahidFilter(vahid) {
  filterVahid = vahid;
  filterAndRender();
}

function setStokFilter(stok) {
  if (filterStok === stok && stok !== 'Hamisi') {
    filterStok = 'Hamisi';
  } else {
    filterStok = stok;
  }

  if (filterStok === 'OluMallar1Ay' || filterStok === 'OluMallar2Ay' || filterStok === 'OluMallar3Ay') {
    const days = filterStok === 'OluMallar1Ay' ? 30 : (filterStok === 'OluMallar2Ay' ? 60 : 90);
    const months = days / 30;
    const oluMallar = PRODUCTS.filter(p => p.stok > 0 && (!p.last_sold_time || p.last_sold_time < (Date.now() - days * 86400000)));
    const donanMaya = oluMallar.reduce((sum, p) => sum + (p.total_cost > 0 ? p.total_cost : 0), 0);
    showToast("🕒 Ölü Mallar Filtri", `Son ${months} ayda satılmayan ${oluMallar.length} ölü mal tapıldı (Dondurulmuş maya: ${money(donanMaya)}).`, "insert");
  }

  filterAndRender();
}

function setDatePreset(preset) {
  filterDatePreset = preset;
  const now = new Date();
  const pad2 = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

  switch (preset) {
    case 'Hamisi':
      filterStartDate = null;
      filterEndDate = null;
      break;
    case 'Bugun': {
      const today = fmt(now);
      filterStartDate = today;
      filterEndDate = today;
      break;
    }
    case 'Dunen': {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const yStr = fmt(y);
      filterStartDate = yStr;
      filterEndDate = yStr;
      break;
    }
    case 'BuAy': {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      filterStartDate = fmt(firstDay);
      filterEndDate = fmt(now);
      break;
    }
    case 'KecenAy': {
      const firstDayOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastDayOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
      filterStartDate = fmt(firstDayOfPrevMonth);
      filterEndDate = fmt(lastDayOfPrevMonth);
      break;
    }
  }

  const sInput = $('filterStartDate');
  const eInput = $('filterEndDate');
  if (sInput) sInput.value = filterStartDate || '';
  if (eInput) eInput.value = filterEndDate || '';

  filterAndRender();
}

function onCustomDateChange() {
  filterStartDate = $('filterStartDate')?.value || null;
  filterEndDate = $('filterEndDate')?.value || null;
  filterDatePreset = (filterStartDate || filterEndDate) ? 'Ferdi' : 'Hamisi';
  filterAndRender();
}

function onRangeFilterChange() {
  const minPVal = $('filterMinPrice')?.value?.trim();
  const maxPVal = $('filterMaxPrice')?.value?.trim();
  filterMinPrice = (minPVal !== '' && !isNaN(Number(minPVal))) ? Number(minPVal) : null;
  filterMaxPrice = (maxPVal !== '' && !isNaN(Number(maxPVal))) ? Number(maxPVal) : null;

  const minSVal = $('filterMinStock')?.value?.trim();
  const maxSVal = $('filterMaxStock')?.value?.trim();
  filterMinStock = (minSVal !== '' && !isNaN(Number(minSVal))) ? Number(minSVal) : null;
  filterMaxStock = (maxSVal !== '' && !isNaN(Number(maxSVal))) ? Number(maxSVal) : null;

  filterAndRender();
}

function onSortOrderChange(val) {
  filterSortOrder = val;

  document.querySelectorAll('th').forEach(th => th.classList.remove('sorted'));
  document.querySelectorAll('th .arw').forEach(a => a.textContent = '▼');

  if (val === 'name_asc') {
    const th = $('arw_ad')?.parentElement;
    if (th) { th.classList.add('sorted'); $('arw_ad').textContent = '▲'; }
  } else if (val === 'name_desc') {
    const th = $('arw_ad')?.parentElement;
    if (th) { th.classList.add('sorted'); $('arw_ad').textContent = '▼'; }
  } else if (val === 'price_asc') {
    const th = $('arw_satis_qiymeti')?.parentElement;
    if (th) { th.classList.add('sorted'); $('arw_satis_qiymeti').textContent = '▲'; }
  } else if (val === 'price_desc') {
    const th = $('arw_satis_qiymeti')?.parentElement;
    if (th) { th.classList.add('sorted'); $('arw_satis_qiymeti').textContent = '▼'; }
  } else if (val === 'stock_asc') {
    const th = $('arw_stok')?.parentElement;
    if (th) { th.classList.add('sorted'); $('arw_stok').textContent = '▲'; }
  } else if (val === 'stock_desc') {
    const th = $('arw_stok')?.parentElement;
    if (th) { th.classList.add('sorted'); $('arw_stok').textContent = '▼'; }
  } else if (val === 'idle_desc') {
    const th = $('arw_idle_days')?.parentElement;
    if (th) { th.classList.add('sorted'); $('arw_idle_days').textContent = '▼'; }
  }

  filterAndRender();
}

function resetAllFilters() {
  currentFilter = 'all';
  filterVahid = 'Hamisi';
  filterStok = 'Hamisi';
  filterSortOrder = 'created_desc';
  filterDatePreset = 'Hamisi';
  filterStartDate = null;
  filterEndDate = null;
  filterMinPrice = null;
  filterMaxPrice = null;
  filterMinStock = null;
  filterMaxStock = null;
  filterOnlyFavorites = false;
  filterOnlyZiyanli = false;
  filterShowDeactivated = false;
  currentSortKey = 'total_profit';
  currentSortDir = -1;

  if ($('searchInput')) $('searchInput').value = '';
  if ($('filterStartDate')) $('filterStartDate').value = '';
  if ($('filterEndDate')) $('filterEndDate').value = '';
  if ($('filterMinPrice')) $('filterMinPrice').value = '';
  if ($('filterMaxPrice')) $('filterMaxPrice').value = '';
  if ($('filterMinStock')) $('filterMinStock').value = '';
  if ($('filterMaxStock')) $('filterMaxStock').value = '';
  if ($('filterSortOrder')) $('filterSortOrder').value = 'created_desc';
  if ($('chkOnlyFavorites')) $('chkOnlyFavorites').checked = false;
  if ($('chkOnlyZiyanli')) $('chkOnlyZiyanli').checked = false;
  if ($('chkShowDeactivated')) $('chkShowDeactivated').checked = false;

  document.querySelectorAll('th').forEach(th => th.classList.remove('sorted'));
  document.querySelectorAll('th .arw').forEach(a => a.textContent = '▼');

  visibleLimit = 50;
  filterAndRender();
  showToast("✕ Filtrlər Sıfırlandı", "Bütün filtrlər ilkin vəziyyətə qaytarıldı", "info");
}

function setQuickChipFilter(chip) {
  if (chip === 'all') {
    resetAllFilters();
    return;
  }
  if (chip === 'stokda-var') {
    setStokFilter(filterStok === 'StokdaVar' ? 'Hamisi' : 'StokdaVar');
  } else if (chip === 'az-stok' || chip === 'critical') {
    setStokFilter(filterStok === 'AzStok' ? 'Hamisi' : 'AzStok');
  } else if (chip === 'zero') {
    setStokFilter(filterStok === 'BitmisStok' ? 'Hamisi' : 'BitmisStok');
  } else if (chip === 'dead-stock') {
    setStokFilter(filterStok === 'OluMallar1Ay' ? 'Hamisi' : 'OluMallar1Ay');
  } else if (chip === 'favorites') {
    filterOnlyFavorites = !filterOnlyFavorites;
    filterAndRender();
  } else if (chip === 'ziyanli' || chip === 'price-error') {
    filterOnlyZiyanli = !filterOnlyZiyanli;
    filterAndRender();
  } else if (chip === 'deactivated') {
    filterShowDeactivated = !filterShowDeactivated;
    filterAndRender();
  } else if (chip === 'high-margin') {
    currentFilter = (currentFilter === 'high-margin') ? 'all' : 'high-margin';
    filterAndRender();
  } else if (chip === 'kilo') {
    setVahidFilter(filterVahid === 'Kilo' ? 'Hamisi' : 'Kilo');
  }
}

function setFilter(filter) {
  setQuickChipFilter(filter);
}

async function toggleProductFavorite(id, currentStatus, event) {
  if (event) event.stopPropagation();
  const newStatus = !currentStatus;
  const prod = PRODUCTS.find(p => p.id === id);
  if (prod) prod.is_favorite = newStatus;
  filterAndRender();

  try {
    if (supabaseClient) {
      const { error } = await supabaseClient.from('mehsullar').update({
        is_favorite: newStatus,
        son_yenilenme_tarixi: new Date().toISOString()
      }).eq('id', id);
      if (error) {
        if (prod) prod.is_favorite = currentStatus;
        filterAndRender();
        showToast("⚠️ Ulduz Yenilənmədi", error.message || "Supabase yeniləmə xətası", "info");
        return;
      }
    }
    showToast(newStatus ? "⭐ Ulduz Əlavə Edildi" : "Ulduz Çıxarıldı", "Məhsul statusu yeniləndi", "update");
  } catch(err) {
    if (prod) prod.is_favorite = currentStatus;
    filterAndRender();
    console.warn("Favorit statusu saxlanılarkən qeyd:", err);
  }
}

function updateFilterUIState() {
  const activeCount = getAktivFiltrSayi();
  const q = ($('searchInput')?.value || '').trim();
  const hasActiveFilters = activeCount > 0 || Boolean(q);

  const sClear = $('searchClearBtn');
  if (sClear) sClear.style.display = q ? 'block' : 'none';

  const badge = $('filterActiveBadge');
  if (badge) {
    badge.textContent = activeCount;
    badge.style.display = activeCount > 0 ? 'inline-block' : 'none';
  }

  const flyoutBadge = $('flyoutActiveBadge');
  if (flyoutBadge) {
    flyoutBadge.textContent = `${activeCount} aktiv`;
    flyoutBadge.style.display = activeCount > 0 ? 'inline-block' : 'none';
  }

  const resetBtn = $('btnResetFilters');
  if (resetBtn) {
    resetBtn.style.display = hasActiveFilters ? 'inline-flex' : 'none';
  }

  const clearDateBtn = $('btnClearDateFilter');
  if (clearDateBtn) {
    clearDateBtn.style.display = (filterStartDate || filterEndDate) ? 'inline-block' : 'none';
  }

  document.querySelectorAll('[data-vahid]').forEach(el => {
    el.classList.toggle('active', el.dataset.vahid === filterVahid);
  });

  document.querySelectorAll('[data-date-preset]').forEach(el => {
    el.classList.toggle('active', el.dataset.datePreset === filterDatePreset);
  });

  document.querySelectorAll('[data-stok-filter]').forEach(el => {
    el.classList.toggle('active', el.dataset.stokFilter === filterStok);
  });

  if ($('chkOnlyFavorites')) $('chkOnlyFavorites').checked = filterOnlyFavorites;
  if ($('chkOnlyZiyanli')) $('chkOnlyZiyanli').checked = filterOnlyZiyanli;
  if ($('chkShowDeactivated')) $('chkShowDeactivated').checked = filterShowDeactivated;

  if ($('filterSortOrder')) $('filterSortOrder').value = filterSortOrder;

  document.querySelectorAll('#filterChips .chip').forEach(c => {
    const f = c.dataset.filter;
    let isActive = false;
    if (f === 'all' && filterStok === 'Hamisi' && !filterOnlyFavorites && !filterOnlyZiyanli && !filterShowDeactivated && currentFilter !== 'high-margin') isActive = true;
    else if (f === 'stokda-var' && filterStok === 'StokdaVar') isActive = true;
    else if ((f === 'az-stok' || f === 'critical') && filterStok === 'AzStok') isActive = true;
    else if (f === 'zero' && filterStok === 'BitmisStok') isActive = true;
    else if (f === 'dead-stock' && (filterStok === 'OluMallar1Ay' || filterStok === 'OluMallar2Ay' || filterStok === 'OluMallar3Ay')) isActive = true;
    else if (f === 'favorites' && filterOnlyFavorites) isActive = true;
    else if ((f === 'ziyanli' || f === 'price-error') && filterOnlyZiyanli) isActive = true;
    else if (f === 'deactivated' && filterShowDeactivated) isActive = true;
    else if (f === 'high-margin' && currentFilter === 'high-margin') isActive = true;
    c.classList.toggle('active', isActive);
  });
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
  const q = ($('searchInput')?.value || '').trim().toLowerCase();
  const normQ = normalizeAz(q);

  filteredProducts = PRODUCTS.filter(p => {
    // 1. Aktiv / Deaktiv məhsullar
    if (filterShowDeactivated) {
      if (p.is_active) return false;
    } else {
      if (!p.is_active) return false;
    }

    // 2. Vahid Növü: Kilo / Ədəd
    if (filterVahid === 'Kilo') {
      if (!p.is_kilo) return false;
    } else if (filterVahid === 'Eded') {
      if (p.is_kilo) return false;
    }

    // 3. Tarix Aralığı (Anbara daxil olma tarixi - yaradilma_tarixi üzrə)
    if (filterStartDate || filterEndDate) {
      const rawDate = p.yaradilma_tarixi || p.created_at || p.son_yenilenme_tarixi;
      if (rawDate) {
        try {
          const dt = new Date(rawDate);
          const prodDateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
          if (filterStartDate && prodDateStr < filterStartDate) return false;
          if (filterEndDate && prodDateStr > filterEndDate) return false;
        } catch(e) {}
      }
    }

    // 4. Qiymət Aralığı (Satış qiyməti üzrə)
    if (filterMinPrice !== null && !isNaN(filterMinPrice)) {
      if (p.satis_qiymeti < filterMinPrice) return false;
    }
    if (filterMaxPrice !== null && !isNaN(filterMaxPrice)) {
      if (p.satis_qiymeti > filterMaxPrice) return false;
    }

    // 5. Stok Aralığı (Miqdar üzrə)
    if (filterMinStock !== null && !isNaN(filterMinStock)) {
      if (p.stok < filterMinStock) return false;
    }
    if (filterMaxStock !== null && !isNaN(filterMaxStock)) {
      if (p.stok > filterMaxStock) return false;
    }

    // 6. Stok Vəziyyəti
    if (filterStok === 'StokdaVar') {
      if (p.stok <= 0) return false;
    } else if (filterStok === 'AzStok') {
      if (!(p.stok > 0 && p.stok <= 3)) return false;
    } else if (filterStok === 'BitmisStok') {
      if (p.stok > 0) return false;
    } else if (filterStok === 'OluMallar1Ay') {
      if (!p.is_dead_1m) return false;
    } else if (filterStok === 'OluMallar2Ay') {
      if (!p.is_dead_2m) return false;
    } else if (filterStok === 'OluMallar3Ay') {
      if (!p.is_dead_3m) return false;
    }

    // 7. Xüsusi Qruplar
    if (filterOnlyFavorites && !p.is_favorite) return false;
    if (filterOnlyZiyanli && !(p.alis_qiymeti > p.satis_qiymeti)) return false;
    if (currentFilter === 'high-margin' && p.margin < 40) return false;

    // 8. Axtarış mətni
    if (q) {
      const name = (p.ad || p.mehsul_adi || '').toLowerCase();
      const matchName = name.includes(q) || normalizeAz(name).includes(normQ);
      const matchBarcode = (p.barkod || '').toLowerCase().includes(q);
      if (!matchName && !matchBarcode) return false;
    }

    return true;
  });

  // 9. Sıralama
  sortFilteredProducts();

  updateFilterUIState();
  renderTable();
}

function sortFilteredProducts() {
  switch (filterSortOrder) {
    case 'created_desc':
      filteredProducts.sort((a, b) => {
        const tA = new Date(a.yaradilma_tarixi || a.son_yenilenme_tarixi || 0).getTime();
        const tB = new Date(b.yaradilma_tarixi || b.son_yenilenme_tarixi || 0).getTime();
        return tB - tA;
      });
      break;
    case 'updated_desc':
      filteredProducts.sort((a, b) => {
        const tA = new Date(a.son_yenilenme_tarixi || a.yaradilma_tarixi || 0).getTime();
        const tB = new Date(b.son_yenilenme_tarixi || b.yaradilma_tarixi || 0).getTime();
        return tB - tA;
      });
      break;
    case 'name_asc':
      filteredProducts.sort((a, b) => (a.ad || '').localeCompare(b.ad || '', 'az', { sensitivity: 'base' }));
      break;
    case 'name_desc':
      filteredProducts.sort((a, b) => (b.ad || '').localeCompare(a.ad || '', 'az', { sensitivity: 'base' }));
      break;
    case 'price_asc':
      filteredProducts.sort((a, b) => (a.satis_qiymeti || 0) - (b.satis_qiymeti || 0));
      break;
    case 'price_desc':
      filteredProducts.sort((a, b) => (b.satis_qiymeti || 0) - (a.satis_qiymeti || 0));
      break;
    case 'stock_asc':
      filteredProducts.sort((a, b) => (a.stok || 0) - (b.stok || 0));
      break;
    case 'stock_desc':
      filteredProducts.sort((a, b) => (b.stok || 0) - (a.stok || 0));
      break;
    case 'idle_desc':
      filteredProducts.sort((a, b) => {
        const dA = a.idle_days !== null && a.idle_days !== undefined ? a.idle_days : -1;
        const dB = b.idle_days !== null && b.idle_days !== undefined ? b.idle_days : -1;
        return dB - dA;
      });
      break;
    default:
      if (currentSortKey) {
        filteredProducts.sort((a, b) => {
          let vA = a[currentSortKey];
          let vB = b[currentSortKey];
          if (currentSortKey === 'idle_days') {
            vA = vA !== null && vA !== undefined ? vA : -1;
            vB = vB !== null && vB !== undefined ? vB : -1;
            return currentSortDir * (vA - vB);
          }
          if (typeof vA === 'string') {
            return currentSortDir * vA.localeCompare(vB);
          }
          return currentSortDir * ((vA || 0) - (vB || 0));
        });
      }
      break;
  }
}

function sortTable(key) {
  if (currentSortKey === key) {
    currentSortDir = -currentSortDir;
  } else {
    currentSortKey = key;
    currentSortDir = -1;
  }

  if (key === 'ad') {
    filterSortOrder = currentSortDir === 1 ? 'name_asc' : 'name_desc';
  } else if (key === 'satis_qiymeti') {
    filterSortOrder = currentSortDir === 1 ? 'price_asc' : 'price_desc';
  } else if (key === 'stok') {
    filterSortOrder = currentSortDir === 1 ? 'stock_asc' : 'stock_desc';
  } else if (key === 'idle_days') {
    filterSortOrder = currentSortDir === -1 ? 'idle_desc' : 'custom';
  } else {
    filterSortOrder = 'custom';
  }

  document.querySelectorAll('th').forEach(th => th.classList.remove('sorted'));
  document.querySelectorAll('th .arw').forEach(a => a.textContent = '▼');

  const activeTh = $(`arw_${key}`)?.parentElement;
  if (activeTh) {
    activeTh.classList.add('sorted');
    $(`arw_${key}`).textContent = currentSortDir === 1 ? '▲' : '▼';
  }

  if ($('filterSortOrder')) $('filterSortOrder').value = filterSortOrder;

  filterAndRender();
}

function renderTable() {
  const tbody = $('tblBody');
  const count = filteredProducts.length;
  $('pgTotalCount').textContent = count;

  if (!count) {
    const isAbur = getActiveProfileId() === 'aburcubur';
    tbody.innerHTML = `
      <tr>
        <td colspan="10" style="text-align:center;padding:45px 20px;color:var(--muted)">
          <i class="fa-solid fa-box-archive" style="font-size:36px;color:#38bdf8;margin-bottom:14px;display:block"></i>
          <div style="font-size:15px;font-weight:800;color:var(--text);margin-bottom:6px">
            ${isAbur ? 'Abur Çubur anbarında qeydiyyatlı məhsul tapılmadı' : 'Seçilmiş filtrlərə uyğun məhsul tapılmadı'}
          </div>
          <div style="font-size:12.5px;color:var(--muted);margin-bottom:${isAbur ? '16px' : '0'}">
            ${isAbur ? 'Əsas anbar məhsullarınız "Papatya 2" mağazasında yerləşir.' : 'Fərqli axtarış sözü və ya filtr seçin.'}
          </div>
          ${isAbur ? `
            <button type="button" class="btn-primary" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;width:auto;margin:0 auto;padding:10px 22px;font-weight:700;border-radius:12px" onclick="switchStoreProfile('papatya2', true)">
              <i class="fa-solid fa-seedling"></i> Papatya 2 Anbarına Keç
            </button>
          ` : ''}
        </td>
      </tr>
    `;
    $('pgVisibleCount').textContent = 0;
    return;
  }

  const rowsToRender = filteredProducts.slice(0, visibleLimit);
  $('pgVisibleCount').textContent = rowsToRender.length;

  const isMobile = window.innerWidth <= 768;

  tbody.innerHTML = rowsToRender.map(p => {
    const unit = p.is_kilo ? 'kq' : 'əd';
    const prodName = p.ad || p.mehsul_adi || (p.raw && (p.raw.ad || p.raw.mehsul_adi || p.raw.name)) || 'Adsız məhsul';
    const safeIdAttr = escapeHtml(String(p.id || '')).replace(/'/g, '&#39;');
    const starBtnHtml = `<button type="button" class="btn-star ${p.is_favorite ? 'starred' : ''}" onclick="toggleProductFavorite('${safeIdAttr}', ${!!p.is_favorite}, event)" title="${p.is_favorite ? 'Ulduzlu (Sürətli) məhsul' : 'Ulduz əlavə et'}"><i class="${p.is_favorite ? 'fa-solid' : 'fa-regular'} fa-star"></i></button>`;
    const deactiveBadgeHtml = !p.is_active ? `<span class="badge-deactive" style="margin-left:6px;font-size:10px;padding:2px 6px;border-radius:4px;background:rgba(148,163,184,.15);color:#94a3b8;border:1px solid rgba(148,163,184,.3)"><i class="fa-solid fa-eye-slash"></i> Deaktiv</span>` : '';

    const idleDays = p.idle_days;
    const hasSaleHistory = !!p.has_sale_history;
    const idleDateStr = p.idle_date_str || '';

    const dayLabel = (idleDays !== null && idleDays !== undefined) ? `${idleDays} gün` : '';
    const daySpanHtml = dayLabel ? ` <span class="badge-days">• ${dayLabel}</span>` : '';

    let statusDateTitle = '';
    if (hasSaleHistory && idleDateStr) {
      statusDateTitle = `Son satış: ${idleDateStr} (${idleDays} gün əvvəl)`;
    } else if (idleDateStr) {
      statusDateTitle = `Son dəyişiklik: ${idleDateStr} (${idleDays} gün əvvəl)`;
    }

    let statusHtml = '';
    let rowStatusCls = 'row-ok';
    if (p.alis_qiymeti > p.satis_qiymeti) {
      statusHtml = `<span class="badge-stok stok-price-error" title="Alış qiyməti satışdan böyükdür (Ziyanlı mal)${statusDateTitle ? ' — ' + statusDateTitle : ''}"><i class="fa-solid fa-triangle-exclamation"></i> Ziyanlı Mal${daySpanHtml}</span>`;
      rowStatusCls = 'row-dead';
    } else if (p.stok > 0 && p.is_dead_1m) {
      statusHtml = `<span class="badge-stok stok-dead" title="Ölü mal${statusDateTitle ? ' — ' + statusDateTitle : ''}"><i class="fa-solid fa-snowflake"></i> Donmuş${daySpanHtml}</span>`;
      rowStatusCls = 'row-dead';
    } else if (p.stok <= 0) {
      statusHtml = `<span class="badge-stok stok-zero" title="Stok bitib${statusDateTitle ? ' — ' + statusDateTitle : ''}"><i class="fa-solid fa-xmark"></i> Bitib${daySpanHtml}</span>`;
      rowStatusCls = 'row-zero';
    } else if (p.stok <= 3) {
      statusHtml = `<span class="badge-stok stok-low" title="Az qalıb${statusDateTitle ? ' — ' + statusDateTitle : ''}"><i class="fa-solid fa-triangle-exclamation"></i> Az qalıb (${p.stok})${daySpanHtml}</span>`;
      rowStatusCls = 'row-low';
    } else {
      statusHtml = `<span class="badge-stok stok-ok" title="Normal${statusDateTitle ? ' — ' + statusDateTitle : ''}"><i class="fa-solid fa-check"></i> Normal${daySpanHtml}</span>`;
      rowStatusCls = 'row-ok';
    }

    const barcodeClean = String(p.barkod || '').trim();
    const barcodeImgLinkHtml = barcodeClean
      ? `<a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(barcodeClean)}" target="_blank" rel="noopener noreferrer" class="barcode-gimg-btn" title="Barkodla Google Şəkillərdə axtar" onclick="event.stopPropagation()"><i class="fa-regular fa-image"></i></a>`
      : '';

    if (isMobile) {
      // =========================================================
      // MOBİL (TELEFON) — 100% YIĞCAM BİRLƏŞDİRİLMİŞ KART GÖRÜNÜŞÜ
      // Marja gizli, Maya/Satış bir yerdə, Qazanc bir yerdə, Qalıq/Status bir yerdə
      // =========================================================
      return `
        <tr class="${rowStatusCls}">
          <td class="td-mal-adi" data-label="Məhsul">
            <div class="td-mal-wrap">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                <span class="product-name">${escapeHtml(prodName)}</span>
                ${starBtnHtml}
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px">
                ${barcodeClean ? `<span class="mob-barcode-pill"><i class="fa-solid fa-barcode"></i> ${escapeHtml(barcodeClean)}</span>${barcodeImgLinkHtml}` : ''}
                ${deactiveBadgeHtml}
              </div>
            </div>
          </td>
          <td class="td-stok" data-label="Qalıq & Vəziyyət">
            <div class="mob-stok-status">
              <span class="c-stok-val">${p.stok} <small>${unit}</small></span>
              <span class="c-status-wrap">${statusHtml}</span>
            </div>
          </td>
          <td class="td-total-cost" data-label="Cəmi Maya">
            <span class="c-cost-val">${money(p.total_cost)}</span>
          </td>
          <td class="td-maya" data-label="Maya / Satış">
            <div class="mob-combo">
              <span class="c-maya">${money(p.alis_qiymeti)}</span>
              <span class="c-slash">/</span>
              <span class="c-satis">${money(p.satis_qiymeti)}</span>
            </div>
          </td>
          <td class="td-unit-profit" data-label="Tək / Cəmi Qazanc">
            <div class="mob-combo">
              <span class="c-unit">${p.unit_profit >= 0 ? '+' : ''}${money(p.unit_profit)}</span>
              <span class="c-slash">/</span>
              <span class="c-total">${p.total_profit >= 0 ? '+' : ''}${money(p.total_profit)}</span>
            </div>
          </td>
        </tr>
      `;
    }

    // =========================================================
    // KOMPÜTER (PC) — ORİGİNAL 10 SÜTUNLU DƏQİQ CƏDVƏL
    // Heç bir birləşdirmə yoxdur, ad və hər sütun aydın və tək görünür
    // =========================================================
    const marginClass = p.margin >= 40 ? 'm-high' : (p.margin >= 20 ? 'm-mid' : 'm-low');
    return `
      <tr class="${rowStatusCls}">
        <td class="td-barkod">
          <div style="display:flex;align-items:center;gap:6px">
            ${starBtnHtml}
            <span>${escapeHtml(barcodeClean || '—')}</span>
            ${barcodeImgLinkHtml}
          </div>
        </td>
        <td class="td-mal-adi">
          ${escapeHtml(prodName)}
          ${deactiveBadgeHtml}
        </td>
        <td class="td-maya">${money(p.alis_qiymeti)}</td>
        <td class="td-satis">${money(p.satis_qiymeti)}</td>
        <td class="td-unit-profit">${p.unit_profit >= 0 ? '+' : ''}${money(p.unit_profit)}</td>
        <td class="td-margin ${marginClass}">% ${p.margin.toFixed(0)}</td>
        <td class="td-stok">${p.stok} ${unit}</td>
        <td class="td-total-cost">${money(p.total_cost)}</td>
        <td class="td-total-profit">${p.total_profit >= 0 ? '+' : ''}${money(p.total_profit)}</td>
        <td class="td-status" style="text-align:center">${statusHtml}</td>
      </tr>
    `;
  }).join('');
}

let anbarResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(anbarResizeTimer);
  anbarResizeTimer = setTimeout(() => {
    if (filteredProducts && filteredProducts.length > 0) {
      renderTable();
    }
  }, 150);
});

function showMoreRows(step = 50) {
  visibleLimit += step;
  renderTable();
}

function showAllRows() {
  visibleLimit = filteredProducts.length;
  renderTable();
}

