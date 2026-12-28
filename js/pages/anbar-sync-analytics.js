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
  if (!window.__anbarUiInitDone) {
    window.__anbarUiInitDone = true;
    initClock();
    initSound();
    initTheme();
    loadNotifications();
    initAutoSelfHeal();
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

  const url = getActiveSupabaseUrl();
  const key = getActiveSupabaseKey();

  try {
    setConnectionStatus('connecting', 'QOŞULUR...');
    if (supabaseClient && realtimeChannel) {
      try { supabaseClient.removeChannel(realtimeChannel); } catch (e) {}
      realtimeChannel = null;
    }
    supabaseClient = window.supabase.createClient(url, key);
    fetchProducts();
    setupRealtime();
  } catch (err) {
    console.error("Supabase əlaqə xətası:", err);
    setConnectionStatus('error', 'XƏTA');
  }
}

let fetchDebounceTimer = null;
function debouncedFetchProducts() {
  clearTimeout(fetchDebounceTimer);
  fetchDebounceTimer = setTimeout(() => {
    fetchProducts();
  }, 400);
}

let soldProductNames = new Set();
let PRODUCT_SALES_STATS = {};
let SALES_MIN_DATE = null;
let SALES_MAX_DATE = null;
let SALES_DAYS_SPAN = 30;

function processSalesStats(salesRows) {
  PRODUCT_SALES_STATS = {};
  soldProductNames = new Set();
  let minD = null;
  let maxD = null;

  for (const s of salesRows) {
    const rawName = (s.mehsul_adi || '').trim();
    if (!rawName) continue;
    const key = rawName.toLowerCase();

    const qty = parseFloat(s.say) || 0;
    const rev = parseFloat(s.mebleg) || 0;
    const prof = parseFloat(s.qazanc) || 0;
    const isReturn = (s.emeliyyat_tipi || '').toUpperCase() === 'QAYTARILMA';
    if (!isReturn) {
      soldProductNames.add(key);
    }

    let saleTime = null;
    if (s.tarix) {
      const t = new Date(s.tarix).getTime();
      if (!isNaN(t)) {
        saleTime = t;
        if (!minD || t < minD) minD = t;
        if (!maxD || t > maxD) maxD = t;
      }
    }

    if (!PRODUCT_SALES_STATS[key]) {
      PRODUCT_SALES_STATS[key] = {
        name: rawName,
        sold_count: 0,
        revenue: 0,
        profit: 0,
        last_sold_time: !isReturn ? saleTime : null
      };
    } else if (!isReturn && saleTime) {
      if (!PRODUCT_SALES_STATS[key].last_sold_time || saleTime > PRODUCT_SALES_STATS[key].last_sold_time) {
        PRODUCT_SALES_STATS[key].last_sold_time = saleTime;
      }
    }

    if (isReturn) {
      PRODUCT_SALES_STATS[key].sold_count -= qty;
      PRODUCT_SALES_STATS[key].revenue -= rev;
      PRODUCT_SALES_STATS[key].profit -= prof;
    } else {
      PRODUCT_SALES_STATS[key].sold_count += qty;
      PRODUCT_SALES_STATS[key].revenue += rev;
      PRODUCT_SALES_STATS[key].profit += prof;
    }
  }

  SALES_MIN_DATE = minD;
  SALES_MAX_DATE = maxD;
  if (minD && maxD && maxD > minD) {
    SALES_DAYS_SPAN = Math.max(1, Math.round((maxD - minD) / (1000 * 60 * 60 * 24)));
  } else {
    SALES_DAYS_SPAN = 30;
  }
}

async function fetchProducts() {
  if (!supabaseClient) return;
  setConnectionStatus('connecting', 'YENİLƏNİR...');

  try {
    // Satışları çəkib hansı məhsulların satıldığını və dövriyyəsini müəyyən edirik
    try {
      let salesRows = [];
      let sFrom = 0;
      const sStep = 1000;
      while (true) {
        const { data: sData, error: sErr } = await supabaseClient
          .from('satislar')
          .select('mehsul_adi, say, mebleg, maya_deyeri, qazanc, emeliyyat_tipi, tarix')
          .not('mehsul_adi', 'is', null)
          .range(sFrom, sFrom + sStep - 1);
        if (sErr) throw sErr;
        if (!sData || !sData.length) break;
        salesRows.push(...sData);
        if (sData.length < sStep) break;
        sFrom += sStep;
      }
      processSalesStats(salesRows);
    } catch(e) {
      console.warn("Satışlar analizi üçün çəkilərkən xəta:", e);
    }

    let allRows = [];
    let from = 0;
    const step = 1000;

    while (true) {
      const { data, error } = await supabaseClient
        .from('mehsullar')
        .select('*')
        .eq('is_deleted', false)
        .order('son_yenilenme_tarixi', { ascending: false })
        .range(from, from + step - 1);

      if (error) throw error;
      if (!data || data.length === 0) break;

      allRows.push(...data);
      if (data.length < step) break;
      from += step;
      setConnectionStatus('connecting', `YÜKLƏNİR (${allRows.length})...`);
    }

    PRODUCTS = allRows.map(r => {
      const alis = parseFloat(r.alis_qiymeti) || 0;
      const satis = parseFloat(r.satis_qiymeti) || 0;
      const stok = parseFloat(r.stok) || 0;
      const unitProfit = satis - alis;
      const margin = alis > 0 ? ((unitProfit / alis) * 100) : (satis > 0 ? 100 : 0);
      const totalCost = alis * stok;
      const totalSale = satis * stok;
      const totalProfit = unitProfit * stok;
      const rawName = r.ad || r.mehsul_adi || r.name || r.Ad || '';
      const adName = (typeof rawName === 'string' ? rawName.trim() : String(rawName || '')) || 'Adsız məhsul';
      const keyName = adName.toLowerCase();
      const isSold = soldProductNames.has(keyName);
      const isDead = stok > 0 && !isSold;
      const stat = PRODUCT_SALES_STATS[keyName] || null;
      const soldCount = stat ? Math.max(0, stat.sold_count) : 0;
      const soldRevenue = stat ? Math.max(0, stat.revenue) : 0;
      const soldProfit = stat ? stat.profit : 0;
      const nowMs = Date.now();
      const lastSoldTime = stat && stat.last_sold_time ? stat.last_sold_time : null;
      const isDead1m = stok > 0 && (!lastSoldTime || lastSoldTime < (nowMs - 30 * 86400000));
      const isDead2m = stok > 0 && (!lastSoldTime || lastSoldTime < (nowMs - 60 * 86400000));
      const isDead3m = stok > 0 && (!lastSoldTime || lastSoldTime < (nowMs - 90 * 86400000));

      const rawCreated = r.yaradilma_tarixi || r.created_at || r.YaradilmaTarixi || r.son_yenilenme_tarixi || null;
      const rawUpdated = r.son_yenilenme_tarixi || r.updated_at || r.SonYenilenmeTarixi || null;
      let refDateMs = null;
      const fallbackRaw = rawUpdated || rawCreated;
      if (fallbackRaw) {
        const parsedRef = new Date(fallbackRaw).getTime();
        if (!isNaN(parsedRef)) refDateMs = parsedRef;
      }
      const idleRefTime = lastSoldTime || refDateMs;
      const idleDays = idleRefTime !== null ? Math.max(0, Math.floor((nowMs - idleRefTime) / 86400000)) : null;
      const idleDateStr = idleRefTime !== null ? formatShortDateAz(idleRefTime) : '';
      const hasSaleHistory = lastSoldTime !== null;

      if (r.id !== undefined && r.id !== null) {
        PRODUCTS_CACHE.set(String(r.id), { ...r, ad: adName, mehsul_adi: adName });
      }

      return {
        id: r.id,
        barkod: r.barkod || '',
        ad: adName,
        mehsul_adi: adName,
        alis_qiymeti: alis,
        satis_qiymeti: satis,
        stok: stok,
        sold_count: soldCount,
        sold_revenue: soldRevenue,
        sold_profit: soldProfit,
        is_kilo: r.is_kilo === true || r.is_kilo === 1,
        is_active: r.is_active !== false,
        is_favorite: r.is_favorite === true || r.is_favorite === 1 || r.IsFavorite === true || r.IsFavorite === 1,
        yaradilma_tarixi: rawCreated,
        son_yenilenme_tarixi: rawUpdated,
        is_dead: isDead,
        last_sold_time: lastSoldTime,
        has_sale_history: hasSaleHistory,
        idle_ref_time: idleRefTime,
        idle_days: idleDays,
        idle_date_str: idleDateStr,
        is_dead_1m: isDead1m,
        is_dead_2m: isDead2m,
        is_dead_3m: isDead3m,
        unit_profit: unitProfit,
        margin: margin,
        total_cost: totalCost,
        total_sale: totalSale,
        total_profit: totalProfit,
        raw: r
      };
    });

    setConnectionStatus('', 'CANLI');
    updateAll();
  } catch (err) {
    console.error("Məhsullar çəkilərkən xəta:", err);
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
    .channel('mehsullar-live-channel')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'mehsullar' },
      payload => {
        handleRealtimeEvent(payload);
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
  const getName = r => (r && (r.ad || r.mehsul_adi || r.name || r.Ad) || 'Məhsul');

  if (eventType === 'INSERT') {
    if (newRow && newRow.id !== undefined && newRow.id !== null) {
      PRODUCTS_CACHE.set(String(newRow.id), newRow);
    }
    const alis = parseFloat(newRow.alis_qiymeti) || 0;
    const satis = parseFloat(newRow.satis_qiymeti) || 0;
    const stok = parseFloat(newRow.stok) || 0;
    const unit = newRow.is_kilo ? 'kq' : 'əd';

    showToast(
      "📦 Yeni Məhsul Əlavə Edildi!",
      `"${getName(newRow)}" anbara daxil edildi. Qalıq: ${stok} ${unit} (Maya: ${money(alis)}, Satış: ${money(satis)})`,
      'insert'
    );
    debouncedFetchProducts();
  } else if (eventType === 'UPDATE') {
    const cached = newRow && newRow.id !== undefined && newRow.id !== null ? PRODUCTS_CACHE.get(String(newRow.id)) : null;
    if (newRow && newRow.id !== undefined && newRow.id !== null) {
      PRODUCTS_CACHE.set(String(newRow.id), { ...(cached || {}), ...newRow });
    }
    if (newRow && (newRow.is_deleted === true || newRow.is_deleted === 1)) {
      const delName = getName(newRow) !== 'Məhsul' ? getName(newRow) : getName(cached);
      showToast("🗑️ Məhsul Silindi", `"${delName}" anbardan silindi`, 'delete');
      debouncedFetchProducts();
      return;
    }
    const prev = PRODUCTS.find(p => p.id === newRow.id);
    const prevStok = prev ? prev.stok : null;
    const newStok = parseFloat(newRow.stok) || 0;
    const unit = newRow.is_kilo ? 'kq' : 'əd';

    let msg = `"${getName(newRow)}" məlumatları yeniləndi. Yeni stok: ${newStok} ${unit}`;
    if (prevStok !== null && prevStok !== newStok) {
      const diff = newStok - prevStok;
      const diffStr = diff > 0 ? `+${diff}` : `${diff}`;
      msg = `"${getName(newRow)}" stoku dəyişdi: ${newStok} ${unit} (${diffStr})`;
    }

    showToast("⚡ Məhsul Yeniləndi", msg, 'update');
    debouncedFetchProducts();
  } else if (eventType === 'DELETE') {
    const oldId = oldRow && oldRow.id !== undefined && oldRow.id !== null ? String(oldRow.id) : null;
    const cached = (oldId && PRODUCTS_CACHE.get(oldId)) || (oldId && PRODUCTS.find(p => String(p.id) === oldId)) || null;
    const rawDelName = (oldRow && (oldRow.ad || oldRow.mehsul_adi || oldRow.name || oldRow.Ad))
      || (cached && (cached.ad || cached.mehsul_adi || cached.name || cached.Ad))
      || '';
    const delMsg = rawDelName ? `"${rawDelName}" anbardan silindi` : "Bir məhsul sistemdən silindi";
    showToast("🗑️ Məhsul Silindi", delMsg, 'delete');
    debouncedFetchProducts();
  }
}

/* ============ HESABLAMALAR VƏ ANALİTİKA ============ */
function updateAll() {
  calculateKPIs();
  renderAnalytics();
  filterAndRender();
  renderTeaserSimKPI();
  updateSimilarProductsBadge();
  if ($('priceSimulatorModal') && !$('priceSimulatorModal').classList.contains('hidden')) {
    renderPriceSimulator();
  }
  if ($('similarProductsModal') && !$('similarProductsModal').classList.contains('hidden')) {
    renderSimilarProductsModal();
  }
}

function calculateKPIs() {
  const activeProducts = PRODUCTS.filter(p => p.is_active);

  const totalCost = activeProducts.reduce((sum, p) => sum + (p.total_cost > 0 ? p.total_cost : 0), 0);
  const totalSale = activeProducts.reduce((sum, p) => sum + (p.total_sale > 0 ? p.total_sale : 0), 0);
  const expectedProfit = totalSale - totalCost;
  const avgMargin = totalCost > 0 ? ((expectedProfit / totalCost) * 100) : 0;

  const inStockCount = activeProducts.filter(p => p.stok > 0).length;
  const lowStockCount = activeProducts.filter(p => p.stok > 0 && p.stok <= 3).length; // WPF ilə eyni: ≤ 3
  const zeroStockCount = activeProducts.filter(p => p.stok <= 0).length;
  const deadProducts = activeProducts.filter(p => p.stok > 0 && p.is_dead_1m);
  const deadCost = deadProducts.reduce((sum, p) => sum + (p.total_cost > 0 ? p.total_cost : 0), 0);

  $('kpiTotalItems').textContent = nf0.format(PRODUCTS.length) + ' adda';
  $('kpiActiveItems').textContent = nf0.format(activeProducts.length) + ' adda';
  $('kpiTotalCost').textContent = money(totalCost);
  $('kpiTotalSale').textContent = money(totalSale);
  $('kpiExpectedProfit').textContent = money(expectedProfit);
  $('kpiMarginTag').textContent = '% ' + avgMargin.toFixed(1);
  $('kpiLowStock').textContent = nf0.format(lowStockCount + zeroStockCount);
  $('kpiZeroStock').textContent = zeroStockCount;

  if ($('kpiDeadCost')) $('kpiDeadCost').textContent = money(deadCost);
  if ($('kpiDeadCount')) $('kpiDeadCount').textContent = nf0.format(deadProducts.length);

  // Filtr Çiplərinin sayğacları
  $('chipAllCount').textContent = PRODUCTS.length;
  if ($('chipInStockCount')) $('chipInStockCount').textContent = inStockCount;
  if ($('chipCritCount')) $('chipCritCount').textContent = lowStockCount;
  if ($('chipZeroCount')) $('chipZeroCount').textContent = zeroStockCount;
  if ($('chipDeadCount')) $('chipDeadCount').textContent = nf0.format(deadProducts.length);
  if ($('chipFavCount')) $('chipFavCount').textContent = PRODUCTS.filter(p => p.is_favorite).length;
  const priceErrorProducts = PRODUCTS.filter(p => p.alis_qiymeti > p.satis_qiymeti);
  if ($('chipPriceErrorCount')) $('chipPriceErrorCount').textContent = priceErrorProducts.length;
  if ($('chipDeactiveCount')) $('chipDeactiveCount').textContent = PRODUCTS.filter(p => !p.is_active).length;
}

/* ============ AÇILIB-BAĞLANAN BÖLMƏLƏRİN İDARƏSİ (COLLAPSE / TOGGLE) ============ */
function toggleCollapseSection(sectionId, btnEl) {
  const sec = document.getElementById(sectionId);
  if (!sec) return;
  const isHidden = (sec.style.display === 'none' || getComputedStyle(sec).display === 'none');
  
  if (isHidden) {
    sec.style.display = (sectionId === 'secAnalytics' ? 'grid' : 'flex');
    if (btnEl) {
      btnEl.classList.add('is-open');
      const pill = btnEl.querySelector('.toggle-pill-status');
      if (pill) pill.textContent = 'Gizlət';
    }
  } else {
    sec.style.display = 'none';
    if (btnEl) {
      btnEl.classList.remove('is-open');
      const pill = btnEl.querySelector('.toggle-pill-status');
      if (pill) pill.textContent = 'Göstər';
    }
  }
}

let topProfitLimit = 5;
let topCostLimit = 5;

function showMoreTopProfit(step = 10) {
  topProfitLimit += step;
  renderAnalytics();
}

function resetTopProfit() {
  topProfitLimit = 5;
  renderAnalytics();
}

function showAllTopProfit() {
  topProfitLimit = PRODUCTS.length;
  renderAnalytics();
}

function showMoreTopCost(step = 10) {
  topCostLimit += step;
  renderAnalytics();
}

function resetTopCost() {
  topCostLimit = 5;
  renderAnalytics();
}

function showAllTopCost() {
  topCostLimit = PRODUCTS.length;
  renderAnalytics();
}

function renderAnalytics() {
  // 1. Ən Çox Qazanc Verəcək Məhsullar (Potensial Qazanc = (Satış - Maya) * Stok)
  const allProfitable = [...PRODUCTS]
    .filter(p => p.total_profit > 0 && p.stok > 0)
    .sort((a, b) => b.total_profit - a.total_profit);

  const topProfits = allProfitable.slice(0, topProfitLimit);
  const maxProfit = topProfits.length > 0 ? topProfits[0].total_profit : 1;

  const profitCount = topProfits.length;
  const totalProfitableCount = allProfitable.length;

  if ($('topProfitTitle')) {
    $('topProfitTitle').textContent = `Ən Çox Qazanc Verəcək Mallar (Top ${profitCount})`;
  }
  if ($('topProfitInfo')) {
    $('topProfitInfo').innerHTML = `Göstərilir: <b>${profitCount}</b> / <span>${totalProfitableCount}</span>`;
  }
  if ($('btnMoreProfit')) {
    $('btnMoreProfit').style.display = profitCount < totalProfitableCount ? 'inline-flex' : 'none';
  }
  if ($('btnAllProfit')) {
    $('btnAllProfit').style.display = (profitCount < totalProfitableCount && totalProfitableCount > 5) ? 'inline-flex' : 'none';
  }
  if ($('btnResetProfit')) {
    $('btnResetProfit').style.display = topProfitLimit > 5 ? 'inline-flex' : 'none';
  }

  $('topProfitList').innerHTML = topProfits.length ? topProfits.map((p, idx) => {
    const pct = Math.min(100, Math.max(8, (p.total_profit / maxProfit) * 100));
    const badgeCls = idx === 0 ? 'gold' : (idx === 1 ? 'silver' : (idx === 2 ? 'bronze' : ''));
    const unit = p.is_kilo ? 'kq' : 'əd';

    return `
      <div class="rank-item">
        <div class="rank-bar" style="width:${pct}%"></div>
        <div class="rank-left">
          <div class="rank-idx ${badgeCls}">${idx + 1}</div>
          <div class="rank-info">
            <div class="rank-name">${escapeHtml(p.ad)}</div>
            <div class="rank-meta">
              <span>${p.stok} ${unit}</span> • Tək qazanc: <span>${money(p.unit_profit)}</span> • Marja: <span>% ${p.margin.toFixed(0)}</span>
            </div>
          </div>
        </div>
        <div class="rank-right">
          <div class="rank-main-val">+${money(p.total_profit)}</div>
          <div class="rank-sub-val">${money(p.satis_qiymeti)} / ${unit}</div>
        </div>
      </div>
    `;
  }).join('') : `<div style="text-align:center;padding:20px;color:var(--muted)">Qazanc potensialı olan məhsul tapılmadı</div>`;

  // 2. Ən Çox Maya Bağlanmış Məhsullar (Kapital = Maya * Stok)
  const allCostly = [...PRODUCTS]
    .filter(p => p.total_cost > 0 && p.stok > 0)
    .sort((a, b) => b.total_cost - a.total_cost);

  const topCosts = allCostly.slice(0, topCostLimit);
  const maxCost = topCosts.length > 0 ? topCosts[0].total_cost : 1;

  const costCount = topCosts.length;
  const totalCostlyCount = allCostly.length;

  if ($('topCostTitle')) {
    $('topCostTitle').textContent = `Ən Çox Maya Yatırılmış Mallar (Top ${costCount})`;
  }
  if ($('topCostInfo')) {
    $('topCostInfo').innerHTML = `Göstərilir: <b>${costCount}</b> / <span>${totalCostlyCount}</span>`;
  }
  if ($('btnMoreCost')) {
    $('btnMoreCost').style.display = costCount < totalCostlyCount ? 'inline-flex' : 'none';
  }
  if ($('btnAllCost')) {
    $('btnAllCost').style.display = (costCount < totalCostlyCount && totalCostlyCount > 5) ? 'inline-flex' : 'none';
  }
  if ($('btnResetCost')) {
    $('btnResetCost').style.display = topCostLimit > 5 ? 'inline-flex' : 'none';
  }

  $('topCostList').innerHTML = topCosts.length ? topCosts.map((p, idx) => {
    const pct = Math.min(100, Math.max(8, (p.total_cost / maxCost) * 100));
    const badgeCls = idx === 0 ? 'gold' : (idx === 1 ? 'silver' : (idx === 2 ? 'bronze' : ''));
    const unit = p.is_kilo ? 'kq' : 'əd';

    return `
      <div class="rank-item">
        <div class="rank-bar capital" style="width:${pct}%"></div>
        <div class="rank-left">
          <div class="rank-idx ${badgeCls}">${idx + 1}</div>
          <div class="rank-info">
            <div class="rank-name">${escapeHtml(p.ad)}</div>
            <div class="rank-meta">
              <span>${p.stok} ${unit}</span> • Vahid maya: <span>${money(p.alis_qiymeti)}</span>
            </div>
          </div>
        </div>
        <div class="rank-right">
          <div class="rank-main-val cap">${money(p.total_cost)}</div>
          <div class="rank-sub-val">Bağlı Kapital</div>
        </div>
      </div>
    `;
  }).join('') : `<div style="text-align:center;padding:20px;color:var(--muted)">Maya kapitalı olan məhsul tapılmadı</div>`;
}

/* ============ QİYMƏT SİMULYATORU ("WHAT-IF" QAZANC KALKULYATORU) ============ */
let SIM_STATE = {
  globalDelta: 0.05,
  customOverrides: {},
  limit: 10,
  search: '',
  activePreset: 0.05
};

function renderTeaserSimKPI() {
  const top10Sold = [...PRODUCTS]
    .filter(p => p.sold_count > 0)
    .sort((a, b) => b.sold_count - a.sold_count)
    .slice(0, 10);

  const extra5q = top10Sold.reduce((sum, p) => sum + (p.sold_count * 0.05), 0);
  const monthly5q = SALES_DAYS_SPAN > 0 ? (extra5q / SALES_DAYS_SPAN) * 30 : extra5q;

  if ($('teaserTop10Profit')) $('teaserTop10Profit').textContent = `+${money(extra5q)}`;
  if ($('teaserTop10Monthly')) $('teaserTop10Monthly').textContent = `Aylıq proqnoz: +${money(monthly5q)}/ay`;
}

function openPriceSimulatorModal(presetDelta) {
  if (typeof presetDelta === 'number') {
    SIM_STATE.globalDelta = presetDelta;
    SIM_STATE.customOverrides = {};
    if ($('simCustomStepVal')) $('simCustomStepVal').value = Math.abs(presetDelta).toFixed(2);
  }
  const modal = $('priceSimulatorModal');
  if (modal) modal.classList.remove('hidden');
  renderPriceSimulator();
}

function closePriceSimulatorModal() {
  const modal = $('priceSimulatorModal');
  if (modal) modal.classList.add('hidden');
}

