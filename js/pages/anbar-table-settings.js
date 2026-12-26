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
      await supabaseClient.from('mehsullar').update({
        is_favorite: newStatus,
        son_yenilenme_tarixi: new Date().toISOString()
      }).eq('id', id);
    }
    showToast(newStatus ? "⭐ Ulduz Əlavə Edildi" : "Ulduz Çıxarıldı", "Məhsul statusu yeniləndi", "update");
  } catch(err) {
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
          const prodDateStr = new Date(rawDate).toISOString().slice(0, 10);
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
    const starBtnHtml = `<button type="button" class="btn-star ${p.is_favorite ? 'starred' : ''}" onclick="toggleProductFavorite('${p.id}', ${p.is_favorite}, event)" title="${p.is_favorite ? 'Ulduzlu (Sürətli) məhsul' : 'Ulduz əlavə et'}"><i class="${p.is_favorite ? 'fa-solid' : 'fa-regular'} fa-star"></i></button>`;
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
              <span class="c-unit">+${money(p.unit_profit)}</span>
              <span class="c-slash">/</span>
              <span class="c-total">+${money(p.total_profit)}</span>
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
        <td class="td-unit-profit">+${money(p.unit_profit)}</td>
        <td class="td-margin ${marginClass}">% ${p.margin.toFixed(0)}</td>
        <td class="td-stok">${p.stok} ${unit}</td>
        <td class="td-total-cost">${money(p.total_cost)}</td>
        <td class="td-total-profit">+${money(p.total_profit)}</td>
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

    const isModalOpen = document.querySelector('.modal:not(.hidden), .sheet:not(.hidden)');

    if ((isLongUptime || isNightAutoHeal) && !isModalOpen) {
      console.log('🔄 Auto Self-Heal: Yaddaş və keş avtomatik sıfırlanır...');
      forceClearAllCachesAndReload(true);
    }
  }, 10 * 60 * 1000);
}

window.forceClearAllCachesAndReload = forceClearAllCachesAndReload;

window.addEventListener('DOMContentLoaded', checkAuth);
