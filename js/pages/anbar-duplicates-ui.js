function renderSimilarProductsModal() {
  const listEl = $('dupGroupList');
  if (!listEl) return;

  const allGroups = findSimilarProductGroups(DUP_THRESHOLD);
  const dismissed = getDismissedDupSet();
  const activeGroups = allGroups.filter(g => !dismissed.has(g.sig));
  const dismissedActiveCount = allGroups.length - activeGroups.length;

  const totalItems = activeGroups.reduce((sum, g) => sum + g.items.length, 0);
  const barcodeCount = activeGroups.filter(g => g.type === 'barcode').length;
  const exactOnlyCount = activeGroups.filter(g => g.type === 'exact').length;
  const exactCount = barcodeCount + exactOnlyCount;
  const fuzzyCount = activeGroups.filter(g => g.type === 'fuzzy').length;

  if ($('dupKpiGroups')) $('dupKpiGroups').textContent = `${activeGroups.length} qrup`;
  if ($('dupKpiItems')) $('dupKpiItems').textContent = `${totalItems} məhsul aşkarlandı`;
  if ($('dupKpiExact')) $('dupKpiExact').textContent = `${exactCount} qrup`;
  if ($('dupKpiFuzzy')) $('dupKpiFuzzy').textContent = `${fuzzyCount} qrup`;

  // Filtr sayğaclarını yeniləyirik
  if ($('dupTabAllCnt')) $('dupTabAllCnt').textContent = String(activeGroups.length);
  if ($('dupTabBarcodeCnt')) $('dupTabBarcodeCnt').textContent = String(barcodeCount);
  if ($('dupTabExactCnt')) $('dupTabExactCnt').textContent = String(exactOnlyCount);
  if ($('dupTabFuzzyCnt')) $('dupTabFuzzyCnt').textContent = String(fuzzyCount);

  if ($('dupCntInStock')) $('dupCntInStock').textContent = String(activeGroups.filter(g => g.items.some(p => (p.stok || 0) > 0)).length);
  if ($('dupCntBothStock')) $('dupCntBothStock').textContent = String(activeGroups.filter(g => g.items.filter(p => (p.stok || 0) > 0).length >= 2).length);
  if ($('dupCntOutStock')) $('dupCntOutStock').textContent = String(activeGroups.filter(g => g.items.every(p => (p.stok || 0) <= 0)).length);
  if ($('dupCntPriceDiff')) $('dupCntPriceDiff').textContent = String(activeGroups.filter(groupHasPriceDiff).length);
  if ($('dupCntNoBarcode')) $('dupCntNoBarcode').textContent = String(activeGroups.filter(groupHasMissingBarcode).length);
  if ($('dupCntZeroSale')) $('dupCntZeroSale').textContent = String(activeGroups.filter(groupHasZeroSale).length);

  const hasSubFilter = DUP_FILTER_TYPE !== 'all' || DUP_STOCK_FILTER !== 'all' || DUP_SMART_FILTERS.size > 0 || DUP_SORT_BY !== 'score' || (($('dupSearchInput')?.value || '').trim().length > 0);
  if ($('btnResetDupFilters')) $('btnResetDupFilters').style.display = hasSubFilter ? 'inline-flex' : 'none';

  const restoreBtn = $('btnRestoreDismissedDups');
  if (restoreBtn) {
    restoreBtn.style.display = dismissedActiveCount > 0 ? 'inline-flex' : 'none';
    if ($('dismissedDupCount')) $('dismissedDupCount').textContent = String(dismissedActiveCount);
  }

  const filtered = getFilteredDupGroups(activeGroups);

  if ($('dupFooterInfo')) {
    $('dupFooterInfo').innerHTML = `Göstərilir: <b>${filtered.length}</b> / ${activeGroups.length} qrup`;
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div style="text-align:center;padding:42px 16px;color:var(--muted)">
        <i class="fa-solid fa-circle-check" style="font-size:36px;color:#34d399;margin-bottom:10px;display:block"></i>
        <div style="font-size:15px;font-weight:800;color:var(--text);margin-bottom:4px">
          ${activeGroups.length === 0 ? 'Anbarda oxşar və ya səhv yazılmış məhsul tapılmadı!' : 'Seçilmiş filtrə uyğun qrup tapılmadı'}
        </div>
        <div style="font-size:12px">
          ${activeGroups.length === 0 ? 'Daha geniş yoxlama üçün yuxarıdan "Geniş (≥ 70%)" həssaslığını seçə bilərsiniz.' : 'Axtarış sözünü və ya filtr düyməsini dəyişin.'}
        </div>
      </div>`;
    return;
  }

  const toRender = filtered.slice(0, 80);
  listEl.innerHTML = toRender.map((g, idx) => {
    const pillCls = g.type === 'barcode' ? 't-barcode' : (g.type === 'exact' ? 't-exact' : 't-fuzzy');
    const pillIco = g.type === 'barcode' ? 'fa-barcode' : (g.type === 'exact' ? 'fa-clone' : 'fa-spell-check');
    const pillText = g.type === 'barcode'
      ? 'Eyni Barkod (100%)'
      : (g.type === 'exact' ? '100% Eyni Ad' : `${g.score}% Oxşar Ad`);
    const jsArg = s => escapeHtml(JSON.stringify(String(s ?? '')));
    const safeSigArg = jsArg(g.sig);

    const hasPriceDiff = groupHasPriceDiff(g);
    const itemsHtml = g.items.map((p, pIdx) => {
      const unit = p.is_kilo ? 'kq' : 'əd';
      const isPrimary = pIdx === 0 && (p.sold_count > 0 || p.stok > 0);
      const stokCls = (p.stok || 0) > 0 ? 'dup-stok-pos' : 'dup-stok-zero';
      const safeNameArg = jsArg(p.ad || '');
      const safeBarkodArg = jsArg(p.barkod || '');
      return `
        <div class="dup-item-box ${isPrimary ? 'is-primary' : ''}">
          <div class="dup-item-top">
            <div class="dup-item-name">${escapeHtml(p.ad)}</div>
            ${isPrimary ? '<span class="dup-primary-tag">Əsas</span>' : ''}
          </div>
          <div class="dup-item-meta">
            <span>Stok: <b class="${stokCls}">${p.stok} ${unit}</b></span>
            <span>Satılıb: <b>${nf0.format(p.sold_count || 0)} ${unit}</b></span>
            <span>Maya: <b>${money(p.alis_qiymeti)}</b></span>
            <span>Satış: <b>${money(p.satis_qiymeti)}</b></span>
          </div>
          <div class="dup-item-foot">
            ${p.barkod
              ? `<div style="display:inline-flex;align-items:center;gap:5px"><button type="button" class="dup-barcode-btn" onclick="copyDupBarcode(${safeBarkodArg})" title="Barkodu kopyala"><i class="fa-solid fa-barcode"></i> ${escapeHtml(p.barkod)}</button><a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(String(p.barkod).trim())}" target="_blank" rel="noopener noreferrer" class="barcode-gimg-btn" title="Barkodla Google Şəkillərdə axtar" onclick="event.stopPropagation()"><i class="fa-regular fa-image"></i></a></div>`
              : `<span style="font-size:11px;color:var(--muted)">Barkod yoxdur</span>`}
            <button type="button" class="dup-show-btn" onclick="focusProductInMainTable(${safeNameArg})" title="Əsas cədvəldə göstər">
              <i class="fa-solid fa-magnifying-glass"></i> Cədvəldə bax
            </button>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="dup-group-card">
        <div class="dup-group-head">
          <div class="dup-group-badges">
            <span style="font-size:11.5px;font-weight:800;color:var(--muted)">#${idx + 1}</span>
            <span class="dup-score-pill ${pillCls}"><i class="fa-solid ${pillIco}"></i> ${pillText}</span>
            ${hasPriceDiff ? '<span class="dup-warn-pill" title="Bu qrupdakı malların qiymətləri fərqlənir"><i class="fa-solid fa-triangle-exclamation"></i> Qiymət fərqi</span>' : ''}
            <span style="font-size:11.5px;color:var(--muted)">${g.items.length} məhsul</span>
          </div>
          <button type="button" class="dup-dismiss-btn" onclick="dismissDupGroup(${safeSigArg})" title="Bu mallar fərqlidir, bir daha göstərmə">
            <i class="fa-solid fa-eye-slash"></i> Fərqlidir (Gizlət)
          </button>
        </div>
        <div class="dup-items-grid">${itemsHtml}</div>
      </div>`;
  }).join('');

  if (filtered.length > 80) {
    listEl.innerHTML += `<div style="text-align:center;padding:10px;font-size:12px;color:var(--muted)">İlk 80 qrup göstərilir. Hamısını görmək üçün yuxarıdan "Excel" ixrac edin və ya həssaslığı "Dəqiq (≥ 85%)" seçin.</div>`;
  }
}

function exportSimilarProductsExcel() {
  const allGroups = findSimilarProductGroups(DUP_THRESHOLD);
  const dismissed = getDismissedDupSet();
  const activeGroups = allGroups.filter(g => !dismissed.has(g.sig));
  const exportGroups = getFilteredDupGroups(activeGroups);
  if (!exportGroups.length) {
    showToast("ℹ️ Məlumat Yoxdur", "İxrac ediləcək oxşar məhsul qrupu tapılmadı.", "info");
    return;
  }

  const rows = [];
  exportGroups.forEach((g, idx) => {
    const label = g.type === 'barcode' ? 'Eyni Barkod' : (g.type === 'exact' ? '100% Eyni Ad' : `${g.score}% Oxşar`);
    const priceNote = groupHasPriceDiff(g) ? 'Bəli' : 'Xeyr';
    g.items.forEach(p => {
      rows.push({
        "Qrup №": idx + 1,
        "Uyğunluq": label,
        "Qiymət Fərqi": priceNote,
        "Məhsul Adı": p.ad,
        "Barkod": p.barkod || "",
        "Qalıq Stok": p.stok,
        "Vahid": p.is_kilo ? "kq" : "ədəd",
        "Satış Sayı": p.sold_count || 0,
        "Maya (AZN)": p.alis_qiymeti,
        "Satış (AZN)": p.satis_qiymeti
      });
    });
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Oxsar_Mallar");
  const d = new Date();
  const dateStr = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  XLSX.writeFile(wb, `oxsar_mehsullar_${dateStr}.xlsx`);
  showToast("📊 Excel Hazırdır", `${exportGroups.length} qrup uğurla ixrac edildi.`, "insert");
}

function setSimGlobalDelta(delta) {
  SIM_STATE.globalDelta = parseFloat(delta) || 0;
  SIM_STATE.customOverrides = {};
  if ($('simCustomStepVal')) $('simCustomStepVal').value = Math.abs(SIM_STATE.globalDelta).toFixed(2);
  renderPriceSimulator();
}

function stepSimCustomInput(amount) {
  const current = parseFloat($('simCustomStepVal')?.value) || 0;
  const newVal = Math.max(0.01, +(current + amount).toFixed(2));
  if ($('simCustomStepVal')) $('simCustomStepVal').value = newVal.toFixed(2);
  setSimGlobalDelta(newVal);
}

function onCustomStepChange(val) {
  const num = parseFloat(val);
  if (!isNaN(num) && num > 0) {
    SIM_STATE.globalDelta = num;
    SIM_STATE.customOverrides = {};
    renderPriceSimulator();
  }
}

function applyCustomStepToAll() {
  const num = parseFloat($('simCustomStepVal')?.value);
  if (!isNaN(num) && num > 0) {
    setSimGlobalDelta(num);
  }
}

function resetSimAll() {
  SIM_STATE.globalDelta = 0.05;
  SIM_STATE.customOverrides = {};
  SIM_STATE.search = '';
  if ($('simSearchInput')) $('simSearchInput').value = '';
  if ($('simCustomStepVal')) $('simCustomStepVal').value = '0.05';
  renderPriceSimulator();
}

function setSimLimit(limit) {
  SIM_STATE.limit = limit;
  renderPriceSimulator();
}

function stepSimLimit(step) {
  if (SIM_STATE.limit === 'all') return;
  const current = parseInt(SIM_STATE.limit) || 10;
  SIM_STATE.limit = current + step;
  renderPriceSimulator();
}

function onSimSearchInput(val) {
  SIM_STATE.search = (val || '').trim().toLowerCase();
  renderPriceSimulator();
}

function adjustProductDelta(productId, step) {
  const current = SIM_STATE.customOverrides[productId] !== undefined
    ? SIM_STATE.customOverrides[productId]
    : SIM_STATE.globalDelta;
  const newVal = +(current + step).toFixed(2);
  SIM_STATE.customOverrides[productId] = newVal;
  renderPriceSimulator();
}

function setProductDelta(productId, val) {
  const cleanVal = String(val || '').replace('+', '').trim();
  const num = parseFloat(cleanVal);
  if (!isNaN(num)) {
    SIM_STATE.customOverrides[productId] = +num.toFixed(2);
    renderPriceSimulator();
  }
}

function resetProductDelta(productId) {
  delete SIM_STATE.customOverrides[productId];
  renderPriceSimulator();
}

function getSimCandidateProducts() {
  const q = (SIM_STATE.search || '').trim().toLowerCase();

  // Əsasən satış tarixi olan məhsullar, ən çox satılanlar başda
  let candidates = [...PRODUCTS]
    .filter(p => p.sold_count > 0)
    .sort((a, b) => b.sold_count - a.sold_count);

  if (q) {
    candidates = PRODUCTS.filter(p => {
      const matchName = (p.ad || '').toLowerCase().includes(q);
      const matchBarcode = (p.barkod || '').toLowerCase().includes(q);
      return matchName || matchBarcode;
    }).sort((a, b) => (b.sold_count || 0) - (a.sold_count || 0));
  } else {
    // Əgər satislar-da olub mehsullar-da olmayan məhsullar varsa onları da əlavə edirik
    const existingNames = new Set(PRODUCTS.map(p => (p.ad || '').toLowerCase()));
    for (const [k, stat] of Object.entries(PRODUCT_SALES_STATS)) {
      if (!existingNames.has(k) && stat.sold_count > 0) {
        const estSale = stat.revenue > 0 ? (stat.revenue / stat.sold_count) : 0;
        const estCost = stat.revenue > 0 ? Math.max(0, (stat.revenue - stat.profit) / stat.sold_count) : 0;
        candidates.push({
          id: 'ext_' + k,
          barkod: '',
          ad: stat.name,
          mehsul_adi: stat.name,
          alis_qiymeti: estCost,
          satis_qiymeti: estSale,
          stok: 0,
          sold_count: stat.sold_count,
          sold_revenue: stat.revenue,
          sold_profit: stat.profit,
          is_kilo: false,
          is_active: true,
          is_dead: false,
          unit_profit: estSale - estCost,
          margin: estCost > 0 ? (((estSale - estCost) / estCost) * 100) : 100,
          total_cost: 0,
          total_sale: 0,
          total_profit: 0
        });
      }
    }
    candidates.sort((a, b) => b.sold_count - a.sold_count);
  }

  return candidates;
}

function updateSimPresetButtonsUI() {
  const g = SIM_STATE.globalDelta;
  const map = {
    '-0.1': 'simBtnM10',
    '-0.05': 'simBtnM05',
    '0.05': 'simBtnP05',
    '0.1': 'simBtnP10',
    '0.2': 'simBtnP20',
    '0.5': 'simBtnP50'
  };
  for (const [valStr, btnId] of Object.entries(map)) {
    const btn = $(btnId);
    if (btn) {
      btn.classList.toggle('active', Math.abs(parseFloat(valStr) - g) < 0.001);
    }
  }
}

function renderPriceSimulator() {
  const allCandidates = getSimCandidateProducts();
  const totalCount = allCandidates.length;

  const isAll = SIM_STATE.limit === 'all';
  const limitNum = isAll ? totalCount : (parseInt(SIM_STATE.limit) || 10);
  const items = allCandidates.slice(0, limitNum);

  let totalExtraProfit = 0;
  let totalVolume = 0;
  let sumOldProfit = 0;
  let sumNewProfit = 0;
  let sumCost = 0;

  const rowsHtml = items.map((p, idx) => {
    const delta = SIM_STATE.customOverrides[p.id] !== undefined ? SIM_STATE.customOverrides[p.id] : SIM_STATE.globalDelta;
    const newPrice = Math.max(0, p.satis_qiymeti + delta);
    const oldUnitProfit = p.satis_qiymeti - p.alis_qiymeti;
    const newUnitProfit = newPrice - p.alis_qiymeti;
    const oldMargin = p.alis_qiymeti > 0 ? ((oldUnitProfit / p.alis_qiymeti) * 100) : 100;
    const newMargin = p.alis_qiymeti > 0 ? ((newUnitProfit / p.alis_qiymeti) * 100) : 100;
    const extraProfit = delta * p.sold_count;

    totalExtraProfit += extraProfit;
    totalVolume += p.sold_count;
    sumOldProfit += oldUnitProfit * p.sold_count;
    sumNewProfit += newUnitProfit * p.sold_count;
    sumCost += p.alis_qiymeti * p.sold_count;

    const unit = p.is_kilo ? 'kq' : 'əd';
    const deltaStr = (delta >= 0 ? '+' : '') + delta.toFixed(2);
    const deltaCls = delta > 0 ? 'pos' : (delta < 0 ? 'neg' : '');
    const isOverridden = SIM_STATE.customOverrides[p.id] !== undefined;
    const safeIdArg = escapeHtml(JSON.stringify(String(p.id ?? '')));

    return `
      <tr>
        <td style="text-align:center;color:var(--muted);font-weight:700">${idx + 1}</td>
        <td>
          <div style="font-weight:800;color:var(--text)">${escapeHtml(p.ad)}</div>
          <div style="font-size:11px;color:var(--muted)">${p.barkod ? escapeHtml(p.barkod) + ' • ' : ''}Qalıq: ${p.stok} ${unit}</div>
        </td>
        <td style="text-align:right;color:#fb7185;font-weight:700">${money(p.alis_qiymeti)}</td>
        <td style="text-align:right;font-weight:700">${money(p.satis_qiymeti)}</td>
        <td style="text-align:right;font-weight:800;color:#38bdf8">${nf0.format(p.sold_count)} <span style="font-size:10.5px;color:var(--muted)">${unit}</span></td>
        <td style="text-align:center">
          <div class="row-stepper">
            <button type="button" class="row-step-btn" onclick="adjustProductDelta(${safeIdArg}, -0.05)" title="-0.05 ₼">-</button>
            <input type="text" class="row-step-inp ${deltaCls}" value="${deltaStr}" onchange="setProductDelta(${safeIdArg}, this.value)" title="Qiymət fərqi">
            <button type="button" class="row-step-btn" onclick="adjustProductDelta(${safeIdArg}, 0.05)" title="+0.05 ₼">+</button>
            ${isOverridden ? `<button type="button" class="row-reset-btn" onclick="resetProductDelta(${safeIdArg})" title="İlkin vəziyyətə qaytar"><i class="fa-solid fa-rotate-left"></i></button>` : ''}
          </div>
        </td>
        <td style="text-align:right;font-weight:800;color:#22d3ee">${money(newPrice)}</td>
        <td style="text-align:right">
          <span style="font-size:11px;color:var(--muted)">${money(oldUnitProfit)}</span>
          <span style="color:var(--muted)">➔</span>
          <b style="color:${newUnitProfit >= oldUnitProfit ? '#34d399' : '#fb7185'}">${money(newUnitProfit)}</b>
        </td>
        <td style="text-align:right">
          <span style="font-size:11px;color:var(--muted)">%${oldMargin.toFixed(0)}</span>
          <span style="color:var(--muted)">➔</span>
          <b style="color:#7dd3fc">%${newMargin.toFixed(0)}</b>
        </td>
        <td style="text-align:right">
          <span class="badge-extra-profit ${extraProfit >= 0 ? 'gain' : 'loss'}">
            ${extraProfit >= 0 ? '+' : ''}${money(extraProfit)}
          </span>
        </td>
        <td style="text-align:center">
          ${isOverridden ? `<button type="button" class="row-reset-btn" onclick="resetProductDelta(${safeIdArg})" title="Sıfırla"><i class="fa-solid fa-rotate-left"></i></button>` : ''}
        </td>
      </tr>
    `;
  }).join('');

  const tbody = $('simTableBody');
  if (tbody) {
    tbody.innerHTML = items.length ? rowsHtml : `
      <tr>
        <td colspan="11" style="text-align:center;padding:32px;color:var(--muted)">
          Simulyasiya üçün məhsul tapılmadı
        </td>
      </tr>
    `;
  }

  // KPI kartları
  const monthlyExtraProfit = SALES_DAYS_SPAN > 0 ? (totalExtraProfit / SALES_DAYS_SPAN) * 30 : totalExtraProfit;
  const initialAvgMargin = sumCost > 0 ? ((sumOldProfit / sumCost) * 100) : 0;
  const newAvgMargin = sumCost > 0 ? ((sumNewProfit / sumCost) * 100) : 0;
  const marginDiff = newAvgMargin - initialAvgMargin;

  if ($('simKpiExtraProfit')) {
    $('simKpiExtraProfit').textContent = (totalExtraProfit >= 0 ? '+' : '') + money(totalExtraProfit);
    $('simKpiExtraProfit').style.color = totalExtraProfit >= 0 ? '#34d399' : '#fb7185';
  }
  if ($('simKpiExtraProfitSub')) {
    $('simKpiExtraProfitSub').textContent = `${items.length} məhsul üzrə cəmi əlavə qazanc`;
  }

  if ($('simKpiMonthlyProfit')) {
    $('simKpiMonthlyProfit').textContent = (monthlyExtraProfit >= 0 ? '+' : '') + money(monthlyExtraProfit) + '/ay';
    $('simKpiMonthlyProfit').style.color = monthlyExtraProfit >= 0 ? '#38bdf8' : '#fb7185';
  }
  if ($('simKpiMonthlySub')) {
    $('simKpiMonthlySub').textContent = `${SALES_DAYS_SPAN} günlük dinamikaya əsasən 30 günlük proqnoz`;
  }

  if ($('simKpiMarginChange')) {
    $('simKpiMarginChange').textContent = (marginDiff >= 0 ? '+' : '') + marginDiff.toFixed(1) + '%';
    $('simKpiMarginChange').style.color = marginDiff >= 0 ? '#c084fc' : '#fb7185';
  }
  if ($('simKpiMarginSub')) {
    $('simKpiMarginSub').textContent = `%${initialAvgMargin.toFixed(1)} ➔ %${newAvgMargin.toFixed(1)}`;
  }

  if ($('simKpiVolume')) {
    $('simKpiVolume').textContent = `${nf0.format(totalVolume)} əd/kq`;
  }
  if ($('simKpiVolumeSub')) {
    $('simKpiVolumeSub').textContent = `${items.length} çeşid üzrə dövriyyə`;
  }

  // Footer & Səhifələmə
  if ($('simFooterInfo')) {
    $('simFooterInfo').innerHTML = `Göstərilir: <b>${items.length}</b> / <span>${totalCount}</span> məhsul`;
  }
  if ($('simTotalCount')) {
    $('simTotalCount').textContent = totalCount;
  }
  if ($('btnSimMore')) {
    $('btnSimMore').style.display = (!isAll && items.length < totalCount) ? 'inline-flex' : 'none';
  }
  if ($('btnSimAll')) {
    $('btnSimAll').style.display = (!isAll && items.length < totalCount) ? 'inline-flex' : 'none';
  }

  // Scope chips aktivliyi
  ['10', '25', '50'].forEach(s => {
    const chip = $('chipSimTop' + s);
    if (chip) chip.classList.toggle('active', !isAll && SIM_STATE.limit == s);
  });
  if ($('chipSimAllSold')) {
    $('chipSimAllSold').classList.toggle('active', isAll);
  }

  updateSimPresetButtonsUI();
}

function exportSimulatorExcel() {
  const allCandidates = getSimCandidateProducts();
  const limitNum = SIM_STATE.limit === 'all' ? allCandidates.length : (parseInt(SIM_STATE.limit) || 10);
  const items = allCandidates.slice(0, limitNum);

  if (!items.length) {
    alert("İxrac ediləcək məhsul yoxdur!");
    return;
  }

  const exportData = items.map((p, idx) => {
    const delta = SIM_STATE.customOverrides[p.id] !== undefined ? SIM_STATE.customOverrides[p.id] : SIM_STATE.globalDelta;
    const newPrice = Math.max(0, p.satis_qiymeti + delta);
    const oldUnitProfit = p.satis_qiymeti - p.alis_qiymeti;
    const newUnitProfit = newPrice - p.alis_qiymeti;
    const oldMargin = p.alis_qiymeti > 0 ? ((oldUnitProfit / p.alis_qiymeti) * 100) : 100;
    const newMargin = p.alis_qiymeti > 0 ? ((newUnitProfit / p.alis_qiymeti) * 100) : 100;
    const extraProfit = delta * p.sold_count;

    return {
      "№": idx + 1,
      "Barkod": p.barkod || "—",
      "Məhsul Adı": p.ad,
      "Ölçü Vahidi": p.is_kilo ? "kq" : "ədəd",
      "Maya Dəyəri (AZN)": p.alis_qiymeti,
      "Cari Satış Qiyməti (AZN)": p.satis_qiymeti,
      "Simulyasiya Qiyməti (AZN)": Number(newPrice.toFixed(2)),
      "Qiymət Dəyişimi (AZN)": Number(delta.toFixed(2)),
      "Satış Sayı": p.sold_count,
      "Cari Tək Qazanc (AZN)": Number(oldUnitProfit.toFixed(2)),
      "Yeni Tək Qazanc (AZN)": Number(newUnitProfit.toFixed(2)),
      "Əlavə Xalis Qazanc (AZN)": Number(extraProfit.toFixed(2)),
      "Cari Marja (%)": Number(oldMargin.toFixed(1)),
      "Yeni Marja (%)": Number(newMargin.toFixed(1))
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Qiymət Simulyasiyası");

  const d = new Date();
  const dateStr = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  XLSX.writeFile(workbook, `qiymet_simulyasiyasi_${dateStr}.xlsx`);
}

