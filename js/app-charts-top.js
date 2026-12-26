/* =====================================================================
   11) QRAFİK (Dinamik Bar Çart)
   ===================================================================== */
function buildBuckets(rows){
  const map = new Map();
  rows.forEach(s => {
    if (s.isQaytarma) return;
    const o = map.get(s.tarix) || { negd:0, nisye:0, total:0, qazanc:0, count:0 };
    if (s.nov === 'negd') o.negd += s.satis;
    else o.nisye += s.satis;
    o.total  += s.satis;
    o.qazanc += s.qazanc;
    o.count++;
    map.set(s.tarix, o);
  });

  const days = [...map.keys()].sort();
  if (days.length === 0) return [];
  if (days.length <= 62) {
    return days.map(d => ({
      label: d.slice(8) + '.' + d.slice(5, 7),
      full: d,
      ...map.get(d)
    }));
  }
  const out = [];
  for (let i = 0; i < days.length; i += 7) {
    const chunk = days.slice(i, i + 7);
    const o = { negd:0, nisye:0, total:0, qazanc:0, count:0 };
    chunk.forEach(d => {
      const v = map.get(d);
      if (v) {
        o.negd += v.negd; o.nisye += v.nisye; o.total += v.total;
        o.qazanc += v.qazanc; o.count += v.count;
      }
    });
    out.push({
      label: chunk[0].slice(8) + '.' + chunk[0].slice(5,7),
      full: chunk[0] + ' → ' + chunk[chunk.length-1],
      ...o
    });
  }
  return out;
}

function renderChart(rows){
  const chart = $('chart');
  const data = buildBuckets(rows);
  chart.innerHTML = '';

  if (!data.length) {
    chart.innerHTML = '<div style="margin:auto;color:#5f6b87;font-size:13px;font-weight:600">Seçilmiş dövr üzrə qrafik məlumatı yoxdur</div>';
    if ($('chartSub')) $('chartSub').textContent = 'Məlumat tapılmadı';
    else if ($('mainSliderSubtitle')) $('mainSliderSubtitle').textContent = 'Məlumat tapılmadı';
    return;
  }

  const max = Math.max(...data.map(d => d.total)) || 1;
  const step = Math.ceil(data.length / 14);

  data.forEach((d, i) => {
    const bar = document.createElement('div');
    bar.className = 'bar';
    const h = Math.max((d.total / max) * 100, 1.5);
    const pN = d.total ? (d.negd / d.total) * 100 : 0;
    const pC = d.total ? (d.nisye / d.total) * 100 : 0;

    bar.innerHTML = `
      <div class="bar-inner" style="--h:${h}%;animation-delay:${Math.min(i * 14, 500)}ms">
        <div class="seg negd"  style="height:${pN}%"></div>
        <div class="seg nisye" style="height:${pC}%"></div>
      </div>
      ${(i % step === 0 || i === data.length - 1)
        ? `<div class="bar-lbl">${d.label}</div>` : ''}
    `;

    bar.addEventListener('mouseenter', e => showTip(e, d));
    bar.addEventListener('mousemove',  e => moveTip(e));
    bar.addEventListener('mouseleave', hideTip);

    chart.appendChild(bar);
  });

  if ($('mainSliderSubtitle') && currentMainSlide === 0) {
    $('mainSliderSubtitle').textContent =
      `Səhifə 1 / 2 • ${data.length} ${data.length > 62 ? 'həftə' : 'gün'} • pik: ${money(max)}`;
  }
}

const tip = $('tooltip');
function showTip(e, d){
  tip.innerHTML = `
    <b>${d.full}</b>
    <div class="row"><span>Satış sayı</span><span>${d.count}</span></div>
    <div class="row cy"><span>Nəğd</span><span>${money(d.negd)}</span></div>
    <div class="row vi"><span>Nisyə</span><span>${money(d.nisye)}</span></div>
    <div class="row"><span><b style="display:inline;color:#9aa5bd">Cəmi</b></span><span>${money(d.total)}</span></div>
    <div class="row gr"><span>Qazanc</span><span>${money(d.qazanc)}</span></div>
  `;
  tip.classList.add('on');
  moveTip(e);
}
function moveTip(e){
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = e.clientX + 16, y = e.clientY - h - 14;
  if (x + w > window.innerWidth - 12) x = e.clientX - w - 16;
  if (y < 12) y = e.clientY + 18;
  tip.style.left = x + 'px';
  tip.style.top  = y + 'px';
}
function hideTip(){ tip.classList.remove('on'); }

/* =====================================================================
   11-B) DƏRİN ANALİTİKA RENDERİ (Saatlıq Pik, Qazanc, Qiymət Seqmentləri)
   ===================================================================== */
function renderHourlyChart(rows) {
  const chart = $('hourlyChart');
  const banner = $('hourlySummaryBanner');
  if (!chart) return;
  chart.innerHTML = '';

  const hourMap = new Map();
  rows.forEach(s => {
    if (s.isQaytarma) return;
    const h = parseInt((s.saat || '00:00').split(':')[0], 10);
    const hourKey = isNaN(h) ? 12 : h;
    const o = hourMap.get(hourKey) || { total: 0, qazanc: 0, count: 0, receipts: new Set() };
    o.total += s.satis;
    o.qazanc += s.qazanc;
    o.count += s.qty;
    if (s.id) o.receipts.add(s.id);
    hourMap.set(hourKey, o);
  });

  if (!hourMap.size) {
    chart.innerHTML = '<div style="margin:auto;color:#5f6b87;font-size:13px;font-weight:600">Seçilmiş dövrdə saatlıq məlumat yoxdur</div>';
    if (banner) banner.innerHTML = '<span>Məlumat tapılmadı</span>';
    return;
  }

  let minH = Math.min(...hourMap.keys());
  let maxH = Math.max(...hourMap.keys());
  if (minH > 8) minH = 8;
  if (maxH < 22) maxH = 22;

  const hoursData = [];
  let maxTurnover = 0;
  let peakHour = null;
  let minHour = null;
  let minTurnover = Infinity;

  for (let h = minH; h <= maxH; h++) {
    const o = hourMap.get(h) || { total: 0, qazanc: 0, count: 0, receipts: new Set() };
    const label = (h < 10 ? '0' : '') + h + ':00';
    const item = {
      hour: h,
      label,
      total: o.total,
      qazanc: o.qazanc,
      count: o.count,
      receiptCount: o.receipts.size
    };
    hoursData.push(item);
    if (item.total > maxTurnover) {
      maxTurnover = item.total;
      peakHour = item;
    }
    if (item.total > 0 && item.total < minTurnover) {
      minTurnover = item.total;
      minHour = item;
    }
  }

  if (banner) {
    if (peakHour && peakHour.total > 0) {
      const minText = minHour ? `<span>💤 Sakit saat: <b>${minHour.label}</b> (${money(minHour.total)})</span>` : '';
      banner.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge-fire"><i class="fa-solid fa-fire"></i> Pik Saat: <b>${peakHour.label}</b></span>
          <span>Dövriyyə: <b>${money(peakHour.total)}</b> (${peakHour.receiptCount} çek)</span>
        </div>
        ${minText}
      `;
    } else {
      banner.innerHTML = `<span>Günün saatları üzrə satış bölgüsü</span>`;
    }
  }

  const maxVal = Math.max(maxTurnover, 1);
  hoursData.forEach(d => {
    const bar = document.createElement('div');
    bar.className = 'bar';
    const pct = Math.max((d.total / maxVal) * 100, d.total > 0 ? 4 : 0);
    const isPeak = peakHour && d.hour === peakHour.hour && d.total > 0;

    bar.innerHTML = `
      <div class="bar-inner" style="--h:${pct}%">
        <div class="seg hourly-seg ${isPeak ? 'peak' : ''}" style="height:100%"></div>
      </div>
      <div class="bar-lbl">${d.hour}</div>
    `;

    bar.addEventListener('mouseenter', e => {
      tip.innerHTML = `
        <b>Saat: ${d.label} — ${(d.hour+1<10?'0':'')+(d.hour+1)}:00</b>
        <div class="row cy"><span>Dövriyyə</span><span>${money(d.total)}</span></div>
        <div class="row"><span>Müştəri / Çek</span><span>${d.receiptCount} qəbz</span></div>
        <div class="row"><span>Satılan Miqdar</span><span>${d.count % 1 === 0 ? d.count : d.count.toFixed(2)} əd/kq</span></div>
        <div class="row gr"><span>Qazanc</span><span>${money(d.qazanc)}</span></div>
      `;
      tip.classList.add('on');
      moveTip(e);
    });
    bar.addEventListener('mousemove', moveTip);
    bar.addEventListener('mouseleave', hideTip);

    chart.appendChild(bar);
  });
}

function renderProfitChart(rows) {
  const chart = $('profitChart');
  const banner = $('profitSummaryBanner');
  if (!chart) return;
  chart.innerHTML = '';

  const dayMap = new Map();
  rows.forEach(s => {
    if (s.isQaytarma) return;
    const o = dayMap.get(s.tarix) || { total: 0, qazanc: 0, count: 0 };
    o.total += s.satis;
    o.qazanc += s.qazanc;
    o.count++;
    dayMap.set(s.tarix, o);
  });

  const days = [...dayMap.keys()].sort();
  if (!days.length) {
    chart.innerHTML = '<div style="margin:auto;color:#5f6b87;font-size:13px;font-weight:600">Seçilmiş dövrdə qazanc məlumatı yoxdur</div>';
    if (banner) banner.innerHTML = '<span>Məlumat tapılmadı</span>';
    return;
  }

  let totalQazanc = 0;
  let totalSatis = 0;
  let maxProfit = -Infinity;
  let bestDay = null;

  const data = days.map(d => {
    const o = dayMap.get(d);
    totalQazanc += o.qazanc;
    totalSatis += o.total;
    const marja = o.total > 0 ? (o.qazanc / o.total) * 100 : 0;
    if (o.qazanc > maxProfit) {
      maxProfit = o.qazanc;
      bestDay = { date: d, qazanc: o.qazanc, marja };
    }
    return {
      date: d,
      label: d.slice(8) + '.' + d.slice(5, 7),
      total: o.total,
      qazanc: o.qazanc,
      marja,
      count: o.count
    };
  });

  const avgMargin = totalSatis > 0 ? (totalQazanc / totalSatis) * 100 : 0;
  if (banner) {
    const bestText = bestDay ? `<span class="badge-win"><i class="fa-solid fa-trophy"></i> Ən Qazanclı Gün: <b>${bestDay.date.slice(8)}.${bestDay.date.slice(5,7)}</b> (+${money(bestDay.qazanc)})</span>` : '';
    banner.innerHTML = `
      ${bestText}
      <span>Orta Marja: <b>${avgMargin.toFixed(1)}%</b> • Cəmi Qazanc: <b>${money(totalQazanc)}</b></span>
    `;
  }

  const maxVal = Math.max(...data.map(d => Math.abs(d.qazanc)), 1);
  const step = Math.ceil(data.length / 15);

  data.forEach((d, i) => {
    const bar = document.createElement('div');
    bar.className = 'bar';
    const isNeg = d.qazanc < -0.001;
    const pct = Math.max((Math.abs(d.qazanc) / maxVal) * 100, Math.abs(d.qazanc) > 0 ? 5 : 0);

    bar.innerHTML = `
      <div class="bar-inner" style="--h:${pct}%">
        <div class="seg profit-seg ${isNeg ? 'neg' : ''}" style="height:100%"></div>
      </div>
      ${(i % step === 0 || i === data.length - 1) ? `<div class="bar-lbl">${d.label}</div>` : ''}
    `;

    bar.addEventListener('mouseenter', e => {
      tip.innerHTML = `
        <b>Tarix: ${d.date.split('-').reverse().join('.')}</b>
        <div class="row gr"><span>Xalis Qazanc</span><span>${d.qazanc > 0 ? '+' : ''}${money(d.qazanc)}</span></div>
        <div class="row cy"><span>Dövriyyə</span><span>${money(d.total)}</span></div>
        <div class="row"><span>Marja (%)</span><span>${d.marja.toFixed(1)}%</span></div>
        <div class="row"><span>Əməliyyat</span><span>${d.count} satış</span></div>
      `;
      tip.classList.add('on');
      moveTip(e);
    });
    bar.addEventListener('mousemove', moveTip);
    bar.addEventListener('mouseleave', hideTip);

    chart.appendChild(bar);
  });
}

let bracketsExpanded = false;

function toggleBracketsExpand() {
  bracketsExpanded = !bracketsExpanded;
  renderBrackets(getFiltered());
}

function renderBrackets(rows) {
  const container = $('bracketsContainer');
  if (!container) return;

  const b = {
    b1: { name: '0.00 — 1.00 ₼', desc: 'Xırda mallar (saqqız, kibrit, konfet)', icon: 'fa-cookie-bite', color: '#06b6d4', total: 0, qazanc: 0, count: 0 },
    b2: { name: '1.01 — 5.00 ₼', desc: 'Gündəlik tələbat (çörək, su, süd, biskvit)', icon: 'fa-basket-shopping', color: '#3b82f6', total: 0, qazanc: 0, count: 0 },
    b3: { name: '5.01 — 10.00 ₼', desc: 'Orta səbət (şirniyyat, un, makaron)', icon: 'fa-cart-shopping', color: '#8b5cf6', total: 0, qazanc: 0, count: 0 },
    b4: { name: '10.01 — 20.00 ₼', desc: 'Əsas alışlar (yağ, çay, kolbasa, yuyucu)', icon: 'fa-bag-shopping', color: '#f59e0b', total: 0, qazanc: 0, count: 0 },
    b5: { name: '20.01 ₼ +', desc: 'Böyük alışlar və qutular', icon: 'fa-gem', color: '#10b981', total: 0, qazanc: 0, count: 0 }
  };

  let grandTotal = 0;
  rows.forEach(s => {
    if (s.isQaytarma) return;
    const unitPrice = s.qty > 0 ? (s.satis / s.qty) : s.satis;
    grandTotal += s.satis;

    let target = b.b1;
    if (unitPrice <= 1) target = b.b1;
    else if (unitPrice <= 5) target = b.b2;
    else if (unitPrice <= 10) target = b.b3;
    else if (unitPrice <= 20) target = b.b4;
    else target = b.b5;

    target.total += s.satis;
    target.qazanc += s.qazanc;
    target.count += s.qty;
  });

  const base = Math.max(grandTotal, 0.001);
  const allItems = Object.values(b);
  const isMobile = window.innerWidth <= 768;
  const visibleItems = (isMobile && !bracketsExpanded) ? allItems.slice(0, 2) : allItems;

  let cardsHtml = visibleItems.map(item => {
    const pct = ((item.total / base) * 100);
    return `
      <div class="bracket-card">
        <div class="bracket-top">
          <div class="bracket-lbl">
            <div class="bracket-ico" style="background:${item.color}22;color:${item.color};border:1px solid ${item.color}44">
              <i class="fa-solid ${item.icon}"></i>
            </div>
            <div>
              <div class="bracket-name">${item.name}</div>
              <div class="bracket-desc">${item.desc}</div>
            </div>
          </div>
          <div class="bracket-amt">${money(item.total)}</div>
        </div>
        <div class="bracket-track">
          <div class="bracket-fill" style="width:${pct}%;background:${item.color}"></div>
        </div>
        <div class="bracket-meta">
          <span>Pay: <b>${pct.toFixed(1)}%</b></span>
          <span>Miqdar: <b>${Math.round(item.count)} əd/kq</b></span>
          <span>Qazanc: <b class="bracket-qazanc-val">+${money(item.qazanc)}</b></span>
        </div>
      </div>
    `;
  }).join('');

  let moreBtnHtml = '';
  if (isMobile) {
    const remCount = allItems.length - 2;
    if (!bracketsExpanded) {
      moreBtnHtml = `
        <div style="text-align:center;padding:4px 0 6px;grid-column:1/-1">
          <button type="button" class="btn-top-more" onclick="toggleBracketsExpand()">
            <i class="fa-solid fa-angles-down"></i>
            <span>Daha çox göstər (+${remCount})</span>
            <small style="opacity:.7;margin-left:4px">(2 / ${allItems.length} seqment)</small>
          </button>
        </div>`;
    } else {
      moreBtnHtml = `
        <div style="text-align:center;padding:4px 0 6px;grid-column:1/-1">
          <button type="button" class="btn-top-more btn-brackets-collapse" onclick="toggleBracketsExpand()">
            <i class="fa-solid fa-angles-up"></i>
            <span>İlk 2-yə qayıt</span>
            <small style="opacity:.7;margin-left:4px">(Cəmi ${allItems.length} seqment)</small>
          </button>
        </div>`;
    }
  }

  container.innerHTML = cardsHtml + moreBtnHtml;
}

function renderAdvancedCharts(rows) {
  if (currentMainMode === 'hourly') {
    renderHourlyChart(rows);
  } else if (currentMainMode === 'profit') {
    renderProfitChart(rows);
  } else if (currentMainMode === 'brackets') {
    renderBrackets(rows);
  }
}

/* =====================================================================
   12) TOP QAZANCLI MƏHSULLAR (Səhifələmə & Daha Çox Göstər ilə)
   ===================================================================== */
function getInitialTopLimit() {
  return window.innerWidth <= 768 ? 3 : 5;
}

let topProductsLimit = getInitialTopLimit();
let topSortMode = localStorage.getItem('kassa_top_sort_mode') || 'qty'; // 'qty' (Say / Ədəd / Kq) və ya 'qazanc' (Manat / Gəlir)

function initTopSort() {
  const mode = localStorage.getItem('kassa_top_sort_mode') || 'qty';
  topSortMode = mode;
  const btnQty = $('btnSortQty');
  const btnProfit = $('btnSortProfit');
  if (btnQty) btnQty.classList.toggle('active', mode === 'qty');
  if (btnProfit) btnProfit.classList.toggle('active', mode === 'qazanc');
}

function setTopSortMode(mode) {
  if (mode !== 'qty' && mode !== 'qazanc') mode = 'qty';
  topSortMode = mode;
  localStorage.setItem('kassa_top_sort_mode', mode);

  const btnQty = $('btnSortQty');
  const btnProfit = $('btnSortProfit');
  if (btnQty) btnQty.classList.toggle('active', mode === 'qty');
  if (btnProfit) btnProfit.classList.toggle('active', mode === 'qazanc');

  const titleText = $('sliderTitleText');
  if (titleText && currentSlide === 1) {
    titleText.textContent = mode === 'qty' ? 'Ən Çox Satılan Məhsullar' : 'Ən Qazanclı Məhsullar';
  }

  const subText = $('sliderSubtitle');
  if (subText && currentSlide === 1) {
    subText.textContent = `Səhifə 2 / 2 • Top ${topProductsLimit} (${mode === 'qty' ? 'Sayına görə' : 'Qazanca görə'})`;
  }

  renderTop(getFiltered());
}

function loadMoreTopProducts(){
  topProductsLimit += 5;
  renderTop(getFiltered());
}

function resetTopLimit(){
  topProductsLimit = getInitialTopLimit();
  renderTop(getFiltered());
}

function renderTop(rows){
  const map = new Map();
  rows.forEach(s => {
    if (s.isQaytarma) return;
    const o = map.get(s.mal) || { qazanc:0, satis:0, qty:0, isKilo:s.isKilo };
    o.qazanc += s.qazanc;
    o.satis  += s.satis;
    o.qty    += s.qty;
    o.isKilo  = s.isKilo;
    map.set(s.mal, o);
  });

  const isQtyMode = topSortMode === 'qty';

  const allSorted = [...map.entries()]
    .sort((a, b) => {
      if (isQtyMode) {
        return (b[1].qty - a[1].qty) || (b[1].qazanc - a[1].qazanc);
      } else {
        return (b[1].qazanc - a[1].qazanc) || (b[1].qty - a[1].qty);
      }
    });

  const box = $('topList');
  if (!allSorted.length) {
    box.innerHTML = '<div style="color:#5f6b87;font-size:12.5px;padding:8px 0;text-align:center">Məlumat yoxdur</div>';
    return;
  }

  const visibleList = allSorted.slice(0, topProductsLimit);
  const maxVal = isQtyMode 
    ? Math.max(allSorted[0][1].qty || 0, 0.0001) 
    : Math.max(allSorted[0][1].qazanc || 0, 0.0001);

  let html = visibleList.map(([ad, v], idx) => {
    const qtyFormatted = v.isKilo ? (v.qty % 1 === 0 ? v.qty : v.qty.toFixed(2)) + ' kq' : (v.qty % 1 === 0 ? v.qty : v.qty.toFixed(2)) + ' ədəd';
    
    let mainValHtml = '';
    let subInfoHtml = '';
    let fillPct = 0;

    const profitStr = (v.qazanc > 0 ? '+' : '') + money(v.qazanc);
    const satisStr = money(v.satis);

    if (isQtyMode) {
      mainValHtml = `<span class="tp-val tp-qty" style="color:#38bdf8">${qtyFormatted}</span>`;
      subInfoHtml = `<div style="font-size:10.5px;color:#64708a">qazanc: <b style="color:#34d399">${profitStr}</b> • satış: ${satisStr}</div>`;
      fillPct = Math.min(100, Math.max((v.qty / maxVal) * 100, 3));
    } else {
      mainValHtml = `<span class="tp-val tp-profit">${profitStr}</span>`;
      subInfoHtml = `<div style="font-size:10.5px;color:#64708a">${qtyFormatted} • satış: ${satisStr}</div>`;
      fillPct = Math.min(100, Math.max((Math.max(0, v.qazanc) / maxVal) * 100, 3));
    }

    return `
    <div class="tp">
      <div class="tp-top">
        <span class="tp-name"><span style="color:#8892ab;font-size:11px;margin-right:5px;font-weight:700">#${idx + 1}</span>${escapeHtml(ad)}</span>
        ${mainValHtml}
      </div>
      <div class="tp-track"><div class="tp-fill ${isQtyMode ? 'fill-qty' : ''}" data-w="${fillPct}"></div></div>
      ${subInfoHtml}
    </div>`;
  }).join('');

  const initialLimit = getInitialTopLimit();
  if (allSorted.length > initialLimit) {
    if (topProductsLimit < allSorted.length) {
      const nextCount = Math.min(5, allSorted.length - topProductsLimit);
      html += `
        <div style="text-align:center;padding-top:6px">
          <button type="button" class="btn-top-more" onclick="loadMoreTopProducts()">
            <i class="fa-solid fa-angles-down"></i>
            <span>Daha çox göstər (+${nextCount})</span>
            <small style="opacity:.7;margin-left:4px">(${visibleList.length} / ${allSorted.length})</small>
          </button>
        </div>`;
    } else {
      html += `
        <div style="text-align:center;padding-top:6px">
          <button type="button" class="btn-top-more" onclick="resetTopLimit()" style="border-color:rgba(255,255,255,.15);color:#94a3b8">
            <i class="fa-solid fa-angles-up"></i>
            <span>İlk ${initialLimit}-ə qayıt</span>
            <small style="opacity:.7;margin-left:4px">(Cəmi ${allSorted.length} məhsul)</small>
          </button>
        </div>`;
    }
  }

  box.innerHTML = html;

  requestAnimationFrame(() => {
    box.querySelectorAll('.tp-fill').forEach(f => { f.style.width = f.dataset.w + '%'; });
  });

  const subText = $('sliderSubtitle');
  if (subText && currentSlide === 1) {
    subText.textContent = `Səhifə 2 / 2 • Top ${visibleList.length} (${isQtyMode ? 'Sayına görə' : 'Qazanca görə'})`;
  }
}

/* =====================================================================
   13) CƏDVƏL RENDERİ (Mobil üçün data-label ilə)
   ===================================================================== */
function escapeHtml(str){
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function initials(name){
  if (!name) return 'N';
  const p = name.trim().split(' ');
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase();
}

/* ============ SƏHİFƏLƏMƏ DƏYİŞƏNLƏRİ VƏ FUNKSİYALARI ============ */
let tableVisibleLimit = 25;
let tableStep = 25;

function resetPagination() {
  if (tableStep !== 'all') {
    tableVisibleLimit = typeof tableStep === 'number' ? tableStep : 25;
  }
  topProductsLimit = getInitialTopLimit();
  bracketsExpanded = false;
}

function loadMoreRows() {
  const stepVal = typeof tableStep === 'number' ? tableStep : 25;
  tableVisibleLimit += stepVal;
  const filtered = getFiltered();
  renderTable(filtered);
}

function setPageStep(step) {
  tableStep = step;
  if (step === 'all') {
    tableVisibleLimit = 999999;
  } else {
    tableVisibleLimit = parseInt(step, 10) || 25;
  }
  const filtered = getFiltered();
  renderTable(filtered);
}

function updatePaginationUI(visibleCount, totalCount) {
  const pgEl = $('tblPagination');
  const visEl = $('pgVisibleCount');
  const totEl = $('pgTotalCount');
  const btnMore = $('btnLoadMore');
  if (!pgEl) return;

  if (totalCount === 0) {
    pgEl.style.display = 'none';
    return;
  }
  pgEl.style.display = 'flex';
  if (visEl) visEl.textContent = nf0.format(visibleCount);
  if (totEl) totEl.textContent = nf0.format(totalCount);

  if (btnMore) {
    if (visibleCount >= totalCount || tableStep === 'all') {
      btnMore.style.display = 'none';
    } else {
      btnMore.style.display = 'inline-flex';
      const stepVal = typeof tableStep === 'number' ? tableStep : 25;
      const remain = totalCount - visibleCount;
      const nextAdd = Math.min(stepVal, remain);
      btnMore.innerHTML = `<i class="fa-solid fa-angles-down"></i> <span>Daha çox göstər (+${nextAdd})</span>`;
    }
  }

  document.querySelectorAll('.ps-chip').forEach(chip => {
    const s = chip.dataset.step;
    const isActive = (s === 'all' && tableStep === 'all') || (parseInt(s, 10) === tableStep);
    chip.classList.toggle('active', isActive);
  });
}

