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

