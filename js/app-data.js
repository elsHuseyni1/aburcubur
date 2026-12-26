/* =====================================================================
   7) SUPABASE REALTIME & MƏLUMAT MODELİ
   ===================================================================== */
let realtimeChannel = null;
let SALES = [];
const SALES_CACHE = new Map();

function cacheSaleRecord(rec, isKiloHint = null) {
  if (!rec) return;
  const entry = isKiloHint !== null ? { ...rec, _isKiloHint: !!isKiloHint } : { ...rec };
  if (rec.id !== undefined && rec.id !== null) {
    SALES_CACHE.set(String(rec.id), entry);
  }
  if (rec.yerli_satis_id) {
    SALES_CACHE.set('yerli:' + String(rec.yerli_satis_id), entry);
  }
}
const state = { from: null, to: null, fromTime: '00:00', toTime: '23:59', nov: 'all', q: '', sortKey: 'tarix', sortDir: -1 };
const TODAY = new Date(); TODAY.setHours(0,0,0,0);

function setConnectionStatus(status, text) {
  const ind = $('liveIndicator');
  const dot = $('liveDot');
  const txt = $('liveStatusText');

  ind.className = 'live ' + status;
  txt.textContent = text;
}

function initApp() {
  updateStoreTitle();
  syncStoreSelectUI();

  // Supabase CDN kitabxanasının hazır olduğunu yoxlayırıq
  if (typeof window.supabase === 'undefined' || !window.supabase.createClient) {
    setConnectionStatus('connecting', 'BAĞLANTI GÖZLƏNİLİR...');
    setTimeout(initApp, 100);
    return;
  }

  try {
    setConnectionStatus('connecting', 'QOŞULUR...');
    supabaseClient = getSupabaseClient();
    if (!supabaseClient) {
      const url = getActiveSupabaseUrl();
      const key = getActiveSupabaseKey();
      supabaseClient = window.supabase.createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true }
      });
    }
    fetchData();
    setupRealtime();
  } catch (err) {
    console.error("Supabase client xətası:", err);
    setConnectionStatus('error', 'XƏTA');
    setTimeout(initApp, 1500);
  }
}

async function fetchData(showLoading = true) {
  if (!supabaseClient) {
    initApp();
    return;
  }

  const tblBody = $('tbody');
  if (showLoading && tblBody && (!SALES || SALES.length === 0)) {
    tblBody.innerHTML = `<tr><td colspan="6" style="display:block"><div class="empty"><i class="fa-solid fa-spinner fa-spin" style="font-size:24px;color:#22d3ee;margin-bottom:8px"></i><p>Məlumatlar Supabase bazasından yüklənir...</p></div></td></tr>`;
  }

  try {
    let allData = [];
    let from = 0;
    const step = 1000;

    while (true) {
      const { data, error } = await supabaseClient
        .from('satislar')
        .select('*')
        .order('tarix', { ascending: false })
        .range(from, from + step - 1);

      if (error) throw error;
      if (!data || data.length === 0) break;

      allData.push(...data);
      if (data.length < step) break;
      from += step;
    }

    // Çəki (Kq) ilə satılan məhsulları avtomatik və dəqiq müəyyən edirik
    const knownKiloNames = new Set();
    allData.forEach(r => {
      const val = parseFloat(r.say) || 0;
      if (Math.abs(val - Math.round(val)) > 0.0001) {
        if (r.mehsul_adi) knownKiloNames.add(r.mehsul_adi.trim().toLowerCase());
      }
      if (r.is_kilo === true || r.is_kilo === 1 || r.is_kilo === 'true' || r.vahid === 'kg' || r.vahid === 'kq') {
        if (r.mehsul_adi) knownKiloNames.add(r.mehsul_adi.trim().toLowerCase());
      }
      if (/\b(kg|kq|kilo|kiloqram|çəki|ceki)\b/i.test(r.mehsul_adi || '')) {
        if (r.mehsul_adi) knownKiloNames.add(r.mehsul_adi.trim().toLowerCase());
      }
    });

    SALES = (allData || []).map(r => {
      const dateObj = new Date(r.tarix);
      const isDateValid = !isNaN(dateObj.getTime());

      const dStr = isDateValid ? iso(dateObj) : (r.tarix ? r.tarix.split('T')[0] : iso(new Date()));
      const sStr = isDateValid ? pad(dateObj.getHours()) + ':' + pad(dateObj.getMinutes()) : '--:--';

      const mebleg = parseFloat(r.mebleg) || 0;
      const maya   = parseFloat(r.maya_deyeri) || 0;
      const qazanc = (r.qazanc !== undefined && r.qazanc !== null) ? parseFloat(r.qazanc) : (mebleg - maya);
      const qty    = parseFloat(r.say) || 1;

      const nameClean = (r.mehsul_adi || '').trim().toLowerCase();
      const isKilo = (r.is_kilo === true || r.is_kilo === 1 || r.is_kilo === 'true' || r.vahid === 'kg' || r.vahid === 'kq')
        || (Math.abs(qty - Math.round(qty)) > 0.0001)
        || /\b(kg|kq|kilo|kiloqram|çəki|ceki)\b/i.test(nameClean)
        || knownKiloNames.has(nameClean);

      const tip = (r.emeliyyat_tipi || 'SATIŞ').toUpperCase();
      const isQaytarma = tip === 'QAYTARILMA';
      const odenisRaw  = (r.odenis_novu || 'Nağd').toLowerCase();
      const isNisye    = odenisRaw.includes('nisy') || odenisRaw.includes('borc');

      let nov = isNisye ? 'nisye' : 'negd';
      if (isQaytarma) nov = 'qaytarma';

      cacheSaleRecord(r, isKilo);

      return {
        id: r.qebz_id || ('S' + (r.id || Math.floor(Math.random() * 9000 + 1000))),
        rawId: r.id,
        tarix: dStr,
        saat: sStr,
        mal: r.mehsul_adi || 'Naməlum Məhsul',
        qty,
        isKilo,
        maya,
        satis: mebleg,
        qazanc,
        endirim: 0,
        nov,
        isQaytarma,
        musteri: r.musteri_adi || null,
        odenilen: isNisye ? 0 : mebleg,
        raw: r
      };
    });

    setConnectionStatus('', 'CANLI');
    update();
  } catch (err) {
    console.error("Məlumat çəkilərkən xəta:", err);
    setConnectionStatus('error', 'BAĞLANTI XƏTASI');
  }
}

function setupRealtime() {
  if (!supabaseClient) return;

  if (realtimeChannel) {
    supabaseClient.removeChannel(realtimeChannel);
  }

  realtimeChannel = supabaseClient
    .channel('satislar-live-channel')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'satislar' },
      (payload) => {
        if (payload.eventType === 'INSERT') {
          const rec = payload.new;
          const isSale = (rec.emeliyyat_tipi || '').toUpperCase() !== 'QAYTARILMA';
          playChime(isSale);

          const rSay = parseFloat(rec.say) || 1;
          const rName = (rec.mehsul_adi || '').trim().toLowerCase();
          const rIsKilo = (rec.is_kilo === true || rec.is_kilo === 1 || rec.is_kilo === 'true' || rec.vahid === 'kg' || rec.vahid === 'kq')
            || (Math.abs(rSay - Math.round(rSay)) > 0.0001)
            || /\b(kg|kq|kilo|kiloqram|çəki|ceki)\b/i.test(rName);

          const unitStr = rIsKilo ? 'kq' : 'ədəd';
          cacheSaleRecord(rec, rIsKilo);
          const title = isSale ? `🛒 Yeni Satış: ${parseFloat(rec.mebleg || 0).toFixed(2)} ₼` : `🔄 Qaytarılma: ${parseFloat(rec.mebleg || 0).toFixed(2)} ₼`;
          const msg = `${rec.mehsul_adi || 'Məhsul'} (${rSay} ${unitStr})`;
          const recDate = rec.tarix ? new Date(rec.tarix) : new Date();
          showToast(title, msg, isSale, recDate);
          addNotification(title, msg, isSale, recDate);
        } else if (payload.eventType === 'UPDATE') {
          if (payload.new) {
            cacheSaleRecord(payload.new);
          }
        } else if (payload.eventType === 'DELETE') {
          playChime(false);
          const oldRec = payload.old || {};
          let cached = null;
          if (oldRec.id !== undefined && oldRec.id !== null) {
            cached = SALES_CACHE.get(String(oldRec.id)) || null;
          }
          if (!cached && oldRec.yerli_satis_id) {
            cached = SALES_CACHE.get('yerli:' + String(oldRec.yerli_satis_id)) || null;
          }
          if (!cached && Array.isArray(SALES)) {
            const foundSale = SALES.find(s =>
              (oldRec.id !== undefined && oldRec.id !== null && String(s.rawId) === String(oldRec.id)) ||
              (oldRec.yerli_satis_id && s.raw && String(s.raw.yerli_satis_id) === String(oldRec.yerli_satis_id))
            );
            if (foundSale) {
              cached = {
                ...(foundSale.raw || {}),
                mehsul_adi: foundSale.mal,
                say: foundSale.qty,
                mebleg: foundSale.satis,
                _isKiloHint: foundSale.isKilo
              };
            }
          }

          const deletedName = String(oldRec.mehsul_adi || cached?.mehsul_adi || '').trim();
          if (deletedName) {
            const dSay = parseFloat(oldRec.say ?? cached?.say) || 1;
            const dMeblegRaw = oldRec.mebleg ?? cached?.mebleg;
            const dMebleg = parseFloat(dMeblegRaw);
            const dIsKilo = Boolean(cached?._isKiloHint)
              || (oldRec.is_kilo === true || oldRec.is_kilo === 1 || oldRec.is_kilo === 'true' || oldRec.vahid === 'kg' || oldRec.vahid === 'kq')
              || (cached?.is_kilo === true || cached?.is_kilo === 1 || cached?.is_kilo === 'true' || cached?.vahid === 'kg' || cached?.vahid === 'kq')
              || (Math.abs(dSay - Math.round(dSay)) > 0.0001)
              || /\b(kg|kq|kilo|kiloqram|çəki|ceki)\b/i.test(deletedName);
            const unitStr = dIsKilo ? 'kq' : 'ədəd';
            const dTip = (oldRec.emeliyyat_tipi || cached?.emeliyyat_tipi || '').toUpperCase();
            const isQaytarma = dTip === 'QAYTARILMA';
            const delLabel = isQaytarma ? 'Qaytarılma Silindi' : 'Satış Silindi';
            const title = !isNaN(dMebleg) ? `🗑️ ${delLabel}: ${dMebleg.toFixed(2)} ₼` : `🗑️ ${delLabel}`;
            const msg = `${deletedName} (${dSay} ${unitStr}) silindi`;

            showToast(title, msg, false);
            addNotification(title, msg, false);
          } else {
            showToast("🗑️ Əməliyyat Silindi", "Bir qeyd bazadan silindi", false);
            addNotification("🗑️ Əməliyyat Silindi", "Bir qeyd bazadan silindi", false);
          }
        }

        fetchData(false);
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setConnectionStatus('', 'CANLI');
      }
    });
}

function refreshData() {
  fetchData();
  showToast("🔄 Yeniləndi", "Məlumatlar Supabase bazasından təkrar oxundu", true);
}

/* =====================================================================
   8) FİLTR VƏ SIRALAMA
   ===================================================================== */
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

function getFiltered(){
  const rawQ = (state.q || '').trim();
  const q = rawQ.toLowerCase();
  const cleanQ = q.replace(/^#/, '').trim();
  const normQ = normalizeAz(cleanQ);

  const fromTime = (state.fromTime || '00:00').trim();
  const toTime   = (state.toTime   || '23:59').trim();

  const startDt = state.from ? (state.from + ' ' + fromTime) : null;
  const endDt   = state.to   ? (state.to   + ' ' + toTime)   : null;

  return SALES.filter(s => {
    const sDt = s.tarix + ' ' + (s.saat || '00:00');
    if (startDt && sDt < startDt) return false;
    if (endDt   && sDt > endDt)   return false;
    if (state.nov === 'loss') {
      if (s.isQaytarma || s.qazanc > 0.001) return false;
    } else if (state.nov !== 'all' && s.nov !== state.nov) {
      return false;
    }
    if (cleanQ) {
      const rawBarcode = s.raw && s.raw.barkod ? String(s.raw.barkod) : '';
      const hay = (String(s.mal || '') + ' ' + String(s.musteri || '') + ' ' + String(s.id || '') + ' ' + rawBarcode).toLowerCase();
      if (!hay.includes(cleanQ) && !normalizeAz(hay).includes(normQ)) return false;
    }
    return true;
  });
}

function sortRows(rows){
  const k = state.sortKey, d = state.sortDir;
  return rows.slice().sort((a, b) => {
    let va = a[k], vb = b[k];
    if (k === 'nov') { va = a.nov; vb = b.nov; }
    if (typeof va === 'string') return va.localeCompare(vb) * d;
    return (va - vb) * d;
  });
}

/* =====================================================================
   9) ANİMASİYALI RƏQƏM
   ===================================================================== */
function animateNum(el, to, fmt, dur = 600){
  const from = el._v || 0;
  el._v = to;
  if (from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  (function step(t){
    const p = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

/* =====================================================================
   10) STATİSTİKA HESABLANMASI
   ===================================================================== */
function renderStats(rows){
  let total = 0, maya = 0, qazanc = 0, negd = 0, nisye = 0, borc = 0;
  let count = 0;
  let totalEded = 0, totalKq = 0;

  rows.forEach(s => {
    if (s.isQaytarma) {
      total  -= s.satis;
      maya   -= s.maya;
      qazanc -= s.qazanc;
      if (s.isKilo) {
        totalKq -= s.qty;
      } else {
        totalEded -= s.qty;
      }
    } else {
      total  += s.satis;
      maya   += s.maya;
      qazanc += s.qazanc;
      if (s.nov === 'negd') {
        negd += s.satis;
      } else {
        nisye += s.satis;
        borc  += (s.satis - s.odenilen);
      }
      if (s.isKilo) {
        totalKq += s.qty;
      } else {
        totalEded += s.qty;
      }
      count++;
    }
  });

  totalEded = Math.max(0, totalEded);
  totalKq   = Math.max(0, totalKq);

  const marja   = total > 0 ? (qazanc / total) * 100 : 0;
  const negdPct = (negd + nisye) > 0 ? (negd / (negd + nisye)) * 100 : 0;
  const nisyePct= (negd + nisye) > 0 ? (nisye / (negd + nisye)) * 100 : 0;

  animateNum($('stTotal'),  total,  money);
  animateNum($('stMaya'),   maya,   money);
  animateNum($('stQazanc'), qazanc, money);
  animateNum($('stNegd'),   negd,   money);
  animateNum($('stNisye'),  nisye,  money);

  // Miqdar (Ədəd) və Çəki (Kq) ayrı-ayrı animasiyası
  if ($('stEdedVal')) animateNum($('stEdedVal'), totalEded, n => nf0.format(Math.round(n)));
  if ($('stKiloVal')) animateNum($('stKiloVal'), totalKq, n => {
    const val = Number(n) || 0;
    if (val === 0) return '0';
    if (val % 1 === 0) return nf0.format(Math.round(val));
    const r2 = Math.round(val * 100) / 100;
    return Math.abs(val - r2) > 0.001 ? val.toFixed(3) : val.toFixed(2);
  });

  $('stCount').textContent   = nf0.format(rows.length) + ' əməliyyat';
  $('stMayaPct').textContent = (total > 0 ? (maya / total) * 100 : 0).toFixed(1) + '%';
  $('stMarja').textContent   = marja.toFixed(1) + '% marja';
  $('stNegdPct').textContent = negdPct.toFixed(1) + '% pay';
  $('stBorc').textContent    = money(borc) + ' borc';

  if ($('stEdedSub')) $('stEdedSub').textContent = nf0.format(totalEded) + ' ədəd';
  if ($('stKiloSub')) {
    const kgStr = totalKq % 1 === 0 ? nf0.format(totalKq) : (Math.abs(totalKq - Math.round(totalKq * 100) / 100) > 0.001 ? totalKq.toFixed(3) : totalKq.toFixed(2));
    $('stKiloSub').textContent = kgStr + ' kq';
  }

  const donut = $('donut');
  if ((negd + nisye) > 0) {
    donut.style.background = `conic-gradient(#22d3ee 0% ${negdPct}%, #a855f7 ${negdPct}% 100%)`;
  } else {
    donut.style.background = 'conic-gradient(rgba(255,255,255,.08) 0% 100%)';
  }
  $('donutTotal').textContent = money(total);
  $('lgNegd').textContent  = money(negd);
  $('lgNisye').textContent = money(nisye) + ' (' + nisyePct.toFixed(0) + '%)';

  // Kassa İtkisi və Zərər Dedektoru Hesablaması
  const fromTime = (state.fromTime || '00:00').trim();
  const toTime   = (state.toTime   || '23:59').trim();
  const startDt  = state.from ? (state.from + ' ' + fromTime) : null;
  const endDt    = state.to   ? (state.to   + ' ' + toTime)   : null;

  const dateFiltered = SALES.filter(s => {
    const sDt = s.tarix + ' ' + (s.saat || '00:00');
    if (startDt && sDt < startDt) return false;
    if (endDt   && sDt > endDt)   return false;
    return true;
  });

  const lossItems = dateFiltered.filter(s => !s.isQaytarma && s.qazanc < -0.001);
  const zeroItems = dateFiltered.filter(s => !s.isQaytarma && Math.abs(s.qazanc) <= 0.001);
  const totalLeakCount = lossItems.length + zeroItems.length;
  const totalLossSum = lossItems.reduce((acc, s) => acc + Math.abs(s.qazanc), 0);

  const banner = $('lossAlertBanner');
  const chipCount = $('chipLossCount');
  if (chipCount) {
    if (totalLeakCount > 0) {
      chipCount.style.display = 'inline-block';
      chipCount.textContent = totalLeakCount;
    } else {
      chipCount.style.display = 'none';
    }
  }

  if (banner) {
    // Tələb: Bu xəbərdarlıq banneri YALNIZ ödəniş növündə "Kassa İtkisi" (state.nov === 'loss') seçildikdə görünsün!
    if (state.nov === 'loss' && totalLeakCount > 0) {
      banner.style.display = 'flex';
      if ($('lossBadgeCount')) $('lossBadgeCount').textContent = totalLeakCount + ' əməliyyat';
      if ($('lossTotalSum')) $('lossTotalSum').textContent = '-' + money(totalLossSum);
      if ($('lossAlertDesc')) {
        let descParts = [];
        if (lossItems.length > 0) {
          descParts.push(`<b>${lossItems.length}</b> zərərinə satış (cəmi <b>-${money(totalLossSum)}</b> itki)`);
        }
        if (zeroItems.length > 0) {
          descParts.push(`<b>${zeroItems.length}</b> sıfır qazancla (xeyirsiz) satış`);
        }
        $('lossAlertDesc').innerHTML = `Seçilmiş dövrdə ${descParts.join(' və ')} aşkarlandı.`;
      }
    } else {
      banner.style.display = 'none';
    }
  }
}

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

