/* =====================================================================
   SİSTEM & BRAUZER DİAQNOSTİKA MÜHƏRRİKİ
   ===================================================================== */
const REPORT = {
  timestamp: '',
  browser: {},
  gpu: {},
  network: {},
  memory: {},
  dom: {},
  verdicts: [],
  overallScore: 100
};

// Supabase məlumatları (hazır aktiv URL və Anon açar)
const DEFAULT_SUPABASE_URL = 'https://zcjthobakvppowerkxmv.supabase.co';
const DEFAULT_SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjanRob2Jha3ZwcG93ZXJreG12Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MTQyNzMsImV4cCI6MjEwNTI5MDI3M30.ZLaSVPvowhwv50cv6W6d8AFYmPpPZ7oS5eZAxZzHI1U';

function getActiveUrl() {
  try {
    const saved = localStorage.getItem('kassa_supabase_url');
    if (saved && saved.startsWith('http')) return saved.trim().replace(/\/+$/, '');
  } catch(e) {}
  return DEFAULT_SUPABASE_URL;
}

function getActiveKey() {
  try {
    const saved = localStorage.getItem('kassa_supabase_key');
    if (saved && saved.length > 20) return saved.trim();
  } catch(e) {}
  return DEFAULT_SUPABASE_KEY;
}

/* =====================================================================
   TEST 1: BRAUZER VƏ SİSTEM
   ===================================================================== */
function testBrowserAndSystem() {
  const ua = navigator.userAgent;
  let browserName = 'Naməlum Brauzer';
  let isYandex = false;
  let isBrave = false;
  let isChrome = false;
  let isEdge = false;

  if (ua.includes('YaBrowser') || ua.includes('Yowser')) {
    browserName = 'Yandex Browser';
    isYandex = true;
  } else if (navigator.brave && typeof navigator.brave.isBrave === 'function') {
    browserName = 'Brave Browser';
    isBrave = true;
  } else if (ua.includes('Edg/')) {
    browserName = 'Microsoft Edge';
    isEdge = true;
  } else if (ua.includes('Chrome/')) {
    browserName = 'Google Chrome';
    isChrome = true;
  } else if (ua.includes('Firefox/')) {
    browserName = 'Mozilla Firefox';
  } else if (ua.includes('Safari/')) {
    browserName = 'Apple Safari';
  }

  // Version extraction
  let chromeVer = '—';
  const cMatch = ua.match(/Chrome\/([\d.]+)/);
  if (cMatch) chromeVer = cMatch[1];

  let yandexVer = '';
  const yMatch = ua.match(/YaBrowser\/([\d.]+)/);
  if (yMatch) yandexVer = yMatch[1];

  const cores = navigator.hardwareConcurrency || 'Naməlum';
  const memoryGB = navigator.deviceMemory ? `${navigator.deviceMemory} GB` : 'Məlumat yoxdur';
  const platform = navigator.platform || navigator.userAgentData?.platform || 'Windows';
  const isOnline = navigator.onLine ? 'Bəli (Online)' : 'Xeyr (Offline)';

  REPORT.browser = {
    name: browserName,
    isYandex,
    isBrave,
    isChrome,
    isEdge,
    chromeVer,
    yandexVer,
    cores,
    memoryGB,
    platform,
    isOnline,
    ua
  };

  document.getElementById('valBrowserName').textContent = browserName + (yandexVer ? ` v${yandexVer}` : '');
  document.getElementById('valChromeVer').textContent = chromeVer;
  document.getElementById('valPlatform').textContent = platform;
  document.getElementById('valCores').textContent = `${cores} nüvə`;
  document.getElementById('valDeviceMemory').textContent = memoryGB;
  document.getElementById('valOnline').textContent = isOnline;
  document.getElementById('valOnline').className = 'prop-val ' + (navigator.onLine ? 'pass' : 'fail');

  const badge = document.getElementById('badgeBrowser');
  badge.className = 'diag-badge pass';
  badge.textContent = 'Yoxlandı';
}

/* =====================================================================
   TEST 2: GPU VƏ QRAFİK SÜRƏTLƏNDİRİLMƏSİ (HARDWARE ACCELERATION)
   ===================================================================== */
async function testGpuAndGraphics() {
  const badge = document.getElementById('badgeGpu');
  badge.className = 'diag-badge running';
  badge.textContent = 'Ölçülür...';

  let hasWebGl = false;
  let renderer = 'Naməlum';
  let vendor = 'Naməlum';
  let isSoftwareRaster = false;

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl) {
      hasWebGl = true;
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '';
        renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '';
      } else {
        renderer = gl.getParameter(gl.RENDERER) || 'Generic WebGL';
      }
    }
  } catch(e) {
    renderer = 'Xəta: ' + e.message;
  }

  // SwiftShader / Software rendering detection
  const lowerR = renderer.toLowerCase();
  if (lowerR.includes('swiftshader') || lowerR.includes('llvmpipe') || lowerR.includes('software') || lowerR.includes('gdi generic') || !hasWebGl) {
    isSoftwareRaster = true;
  }

  // 2D Canvas Benchmark (5000 shapes)
  const cBenchStart = performance.now();
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 600;
  cCanvas.height = 400;
  const ctx = cCanvas.getContext('2d');
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = (i % 2 === 0) ? '#22d3ee' : '#f43f5e';
    ctx.fillRect((i * 7) % 550, (i * 13) % 350, 40, 40);
  }
  const canvasTimeMs = Math.round(performance.now() - cBenchStart);

  // FPS Test over 60 frames
  const fpsData = await measureFps(60);

  REPORT.gpu = {
    hasWebGl,
    vendor,
    renderer,
    isSoftwareRaster,
    canvasTimeMs,
    avgFps: fpsData.avgFps,
    frameDrops: fpsData.drops
  };

  const valHw = document.getElementById('valHwAccel');
  const valRen = document.getElementById('valGpuRenderer');
  const valGl = document.getElementById('valWebGl');
  const valCan = document.getElementById('valCanvasSpeed');
  const valFps = document.getElementById('valFps');
  const valDrop = document.getElementById('valFrameDrops');

  valRen.textContent = renderer.length > 32 ? renderer.substring(0, 32) + '...' : renderer;
  valRen.title = renderer;
  valGl.textContent = hasWebGl ? 'Dəstəklənir' : 'Dəstəklənmir';
  valGl.className = 'prop-val ' + (hasWebGl ? 'pass' : 'fail');

  valCan.textContent = `${canvasTimeMs} ms`;
  valCan.className = 'prop-val ' + (canvasTimeMs < 35 ? 'pass' : (canvasTimeMs < 80 ? 'warn' : 'fail'));

  valFps.textContent = `${fpsData.avgFps} FPS`;
  valFps.className = 'prop-val ' + (fpsData.avgFps >= 50 ? 'pass' : (fpsData.avgFps >= 30 ? 'warn' : 'fail'));

  valDrop.textContent = `${fpsData.drops} kadr`;
  valDrop.className = 'prop-val ' + (fpsData.drops < 5 ? 'pass' : 'warn');

  if (isSoftwareRaster) {
    valHw.textContent = '❌ SÖNÜLÜDÜR (CPU İLƏ ÇƏKİR!)';
    valHw.className = 'prop-val fail';
    badge.className = 'diag-badge fail';
    badge.textContent = 'BÖHRAN';
    REPORT.verdicts.push({
      type: 'crit',
      title: 'Təchizat Sürətləndirilməsi (GPU) Sönülüdür!',
      desc: `Brauzer videokartdan yox, prosessordan (Software/SwiftShader) istifadə edir. Bütün cədvəllər və şüşə effektləri prosessoru 100% boğur və donma yaradır.`,
      fix: 'Brauzerin tənzimləmələrinə daxil olub "Use graphics acceleration when available" (Аппаратное ускорение) seçimini AKTİV edin və brauzeri yenidən başladın.'
    });
  } else {
    valHw.textContent = '✅ AKTİVDİR (Videokart)';
    valHw.className = 'prop-val pass';
    badge.className = 'diag-badge ' + (fpsData.avgFps >= 45 ? 'pass' : 'warn');
    badge.textContent = fpsData.avgFps >= 45 ? 'ƏLA' : 'NORMAL';
  }
}

function measureFps(framesToCount = 60) {
  return new Promise(resolve => {
    let frameTimes = [];
    let lastTime = performance.now();
    let drops = 0;

    function onFrame(now) {
      const delta = now - lastTime;
      lastTime = now;
      frameTimes.push(delta);
      if (delta > 32) drops++; // 30 FPS-dən aşağı düşənlər

      if (frameTimes.length < framesToCount) {
        requestAnimationFrame(onFrame);
      } else {
        const avgDelta = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
        const avgFps = Math.min(144, Math.round(1000 / avgDelta));
        resolve({ avgFps, drops });
      }
    }
    requestAnimationFrame(onFrame);
  });
}

/* =====================================================================
   TEST 3: ŞƏBƏKƏ VƏ SUPABASE CANLI ƏLAQƏ
   ===================================================================== */
async function testNetworkAndSupabase() {
  const badge = document.getElementById('badgeNetwork');
  badge.className = 'diag-badge running';
  badge.textContent = 'Yoxlanır...';

  const url = getActiveUrl();
  const key = getActiveKey();

  document.getElementById('valSupabaseUrl').textContent = url.replace('https://', '');

  // 1. REST API Ping Test
  let restStatus = '—';
  let pingMs = 0;
  let isRestOk = false;
  try {
    const t0 = performance.now();
    const resp = await fetch(`${url}/rest/v1/satislar?select=id&limit=1`, {
      method: 'GET',
      headers: {
        'apikey': key,
        'Authorization': `Bearer ${key}`
      }
    });
    pingMs = Math.round(performance.now() - t0);
    restStatus = `${resp.status} ${resp.statusText} (${pingMs} ms)`;
    isRestOk = resp.ok;
  } catch(e) {
    restStatus = 'XƏTA: ' + (e.message || 'Bağlantı kəsildi');
  }

  const valRest = document.getElementById('valRestPing');
  valRest.textContent = restStatus;
  valRest.className = 'prop-val ' + (isRestOk ? 'pass' : 'fail');

  // 2. Realtime WebSocket Test
  const wsResult = await testSupabaseWebSocket(url, key);
  const valWs = document.getElementById('valWsStatus');
  const valWsLat = document.getElementById('valWsLatency');
  valWs.textContent = wsResult.statusText;
  valWs.className = 'prop-val ' + (wsResult.ok ? 'pass' : 'fail');
  valWsLat.textContent = wsResult.latency ? `${wsResult.latency} ms` : '—';
  valWsLat.className = 'prop-val ' + (wsResult.ok ? 'pass' : 'fail');

  // 3. AdBlocker / Protect check
  const valAd = document.getElementById('valAdBlocker');
  if (!isRestOk || !wsResult.ok) {
    valAd.textContent = '⚠️ ƏNGƏLLƏNMƏ EHTİMAL VAR!';
    valAd.className = 'prop-val fail';
    REPORT.verdicts.push({
      type: 'crit',
      title: 'Yandex Protect və ya AdBlocker Əlaqəni Bloklayır!',
      desc: 'Brauzerin daxili təhlükəsizlik qalxanı (Yandex Protect / AdBlock) Supabase canlı serverinə çıxışı kəsir və ya gecikdirir.',
      fix: 'Yandex ünvan sətrindəki qalxan ikonuna klikləyib sayt üçün mühafizəni söndürün və ya istisna siyahısına əlavə edin.'
    });
  } else {
    valAd.textContent = 'Maneə yoxdur (Açıq)';
    valAd.className = 'prop-val pass';
  }

  REPORT.network = {
    url,
    isRestOk,
    pingMs,
    wsOk: wsResult.ok,
    wsLatency: wsResult.latency,
    wsError: wsResult.error
  };

  badge.className = 'diag-badge ' + (isRestOk && wsResult.ok ? 'pass' : 'fail');
  badge.textContent = isRestOk && wsResult.ok ? 'UĞURLU' : 'XƏTA';
}

function testSupabaseWebSocket(url, key) {
  return new Promise(resolve => {
    try {
      const host = new URL(url).host;
      const wsUrl = `wss://${host}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`;
      const t0 = performance.now();
      const ws = new WebSocket(wsUrl);

      const timer = setTimeout(() => {
        try { ws.close(); } catch(e){}
        resolve({ ok: false, statusText: 'Timeout (Server cavab vermədi)', latency: null, error: 'Timeout' });
      }, 5000);

      ws.onopen = () => {
        clearTimeout(timer);
        const lat = Math.round(performance.now() - t0);
        try { ws.close(); } catch(e){}
        resolve({ ok: true, statusText: 'Canlı Əlaqə Açıldı (Uğurlu)', latency: lat, error: null });
      };

      ws.onerror = (err) => {
        clearTimeout(timer);
        resolve({ ok: false, statusText: 'WebSocket Bloklandı və ya Xəta', latency: null, error: 'Error' });
      };
    } catch(err) {
      resolve({ ok: false, statusText: 'Xəta: ' + err.message, latency: null, error: err.message });
    }
  });
}

/* =====================================================================
   TEST 4: YADDAŞ VƏ KEŞ (CACHE STORAGE & SERVICE WORKER)
   ===================================================================== */
async function testMemoryAndCaches() {
  const badge = document.getElementById('badgeMemory');
  badge.className = 'diag-badge running';
  badge.textContent = 'Ölçülür...';

  // JS Heap RAM (Chromium exclusive)
  let jsHeapStr = 'Dəstəklənmir';
  let jsHeapMB = 0;
  if (performance && performance.memory) {
    jsHeapMB = Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
    const totalHeapMB = Math.round(performance.memory.totalJSHeapSize / (1024 * 1024));
    jsHeapStr = `${jsHeapMB} MB / ${totalHeapMB} MB`;
  }
  const valHeap = document.getElementById('valJsHeap');
  valHeap.textContent = jsHeapStr;
  valHeap.className = 'prop-val ' + (jsHeapMB < 150 ? 'pass' : (jsHeapMB < 400 ? 'warn' : 'fail'));

  // LocalStorage
  let lsBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      lsBytes += (k.length + (localStorage.getItem(k) || '').length) * 2;
    }
  } catch(e) {}
  const lsKB = Math.round(lsBytes / 1024);
  const valLs = document.getElementById('valLocalStorage');
  valLs.textContent = `${localStorage.length} element (${lsKB} KB)`;
  valLs.className = 'prop-val ' + (lsKB < 500 ? 'pass' : 'warn');

  // Cache Storage
  let cacheNames = [];
  try {
    if ('caches' in window) {
      cacheNames = await caches.keys();
    }
  } catch(e) {}
  const valCch = document.getElementById('valCacheCount');
  valCch.textContent = cacheNames.length ? `${cacheNames.length} paket (${cacheNames.join(', ')})` : '0 paket (Təmiz)';
  valCch.className = 'prop-val ' + (cacheNames.length <= 2 ? 'pass' : 'warn');

  // Service Worker
  let swStatus = 'Qeydiyyat yoxdur';
  let isSwActive = false;
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      if (regs.length > 0) {
        swStatus = `${regs.length} aktiv (${regs[0].active ? 'İşləyir' : 'Gözləyir'})`;
        isSwActive = true;
      }
    }
  } catch(e) {}
  const valSw = document.getElementById('valSwStatus');
  valSw.textContent = swStatus;
  valSw.className = 'prop-val ' + (isSwActive ? 'pass' : '');

  // Event Loop Lag (Lag test)
  const loopLag = await measureEventLoopLag();
  const valLag = document.getElementById('valEventLoopLag');
  valLag.textContent = `${loopLag} ms`;
  valLag.className = 'prop-val ' + (loopLag < 10 ? 'pass' : (loopLag < 30 ? 'warn' : 'fail'));

  REPORT.memory = {
    jsHeapMB,
    lsKB,
    cacheNames,
    swStatus,
    loopLag
  };

  badge.className = 'diag-badge ' + (loopLag < 25 ? 'pass' : 'warn');
  badge.textContent = loopLag < 25 ? 'NORMAL' : 'YÜKLƏNMƏ';
}

function measureEventLoopLag() {
  return new Promise(resolve => {
    const t0 = performance.now();
    setTimeout(() => {
      const lag = Math.round(performance.now() - t0);
      resolve(lag);
    }, 0);
  });
}

/* =====================================================================
   TEST 5: DOM & CƏDVƏL RENDERING STRESS SINAĞI
   ===================================================================== */
async function testDomStress() {
  const badge = document.getElementById('badgeDom');
  badge.className = 'diag-badge running';
  badge.textContent = 'Qurulur...';

  const container = document.getElementById('benchmarkContainer');
  container.innerHTML = '';

  const tStart = performance.now();

  // 1. Build 500 rows table in HTML
  let rowsHtml = '';
  for (let i = 0; i < 500; i++) {
    rowsHtml += `
      <tr style="border-bottom:1px solid rgba(255,255,255,0.05)">
        <td style="padding:6px;font-weight:600">Məhsul #${i + 1} — Test Məhsulu Adı</td>
        <td style="padding:6px">1234567890${i}</td>
        <td style="padding:6px;color:#22d3ee">15.50 ₼</td>
        <td style="padding:6px;color:#10b981">22.00 ₼</td>
        <td style="padding:6px;color:#f43f5e">+6.50 ₼</td>
        <td style="padding:6px"><span style="background:rgba(34,211,238,0.2);padding:2px 8px;border-radius:4px">Normal</span></td>
        <td style="padding:6px">45 ədəd</td>
        <td style="padding:6px"><button style="padding:4px 8px;border-radius:6px;background:#1e293b;color:#fff">Bax</button></td>
      </tr>`;
  }
  const createMs = Math.round(performance.now() - tStart);

  // 2. DOM Injection
  const tInject = performance.now();
  container.innerHTML = `<table style="width:100%;border-collapse:collapse">${rowsHtml}</table>`;

  // 3. Force Layout Reflow
  const reflowHeight = container.offsetHeight;
  const reflowMs = Math.round(performance.now() - tInject);
  const totalMs = createMs + reflowMs;

  // Cleanup
  container.innerHTML = '';

  document.getElementById('valDomCreate').textContent = `${createMs} ms`;
  document.getElementById('valDomReflow').textContent = `${reflowMs} ms`;
  document.getElementById('valDomTotal').textContent = `${totalMs} ms`;

  const valRate = document.getElementById('valDomRating');
  let ratingStr = 'Əla';
  let rateCls = 'pass';
  if (totalMs > 120) {
    ratingStr = 'Çox Zəif (Donur)';
    rateCls = 'fail';
    REPORT.verdicts.push({
      type: 'warn',
      title: 'Brauzerin Cədvəl Renderi Həddindən Artıq Ağırdır!',
      desc: `500 sətirlik test cədvəli ${totalMs} ms vaxt apardı (normalda 20-40 ms olmalıdır). Bu, videokartın işləmədiyini və ya arxa planda ağır uzantının olduğunu göstərir.`,
      fix: 'Yandex brauzerində "Hardware Acceleration" aktiv edin və istifadə olunmayan əlavələri (extensions) söndürün.'
    });
  } else if (totalMs > 60) {
    ratingStr = 'Orta (Gecikmə var)';
    rateCls = 'warn';
  }
  valRate.textContent = ratingStr;
  valRate.className = 'prop-val ' + rateCls;

  badge.className = 'diag-badge ' + rateCls;
  badge.textContent = ratingStr.toUpperCase();

  REPORT.dom = {
    createMs,
    reflowMs,
    totalMs,
    ratingStr
  };
}

/* =====================================================================
   ÜMUMİ NƏTİCƏ VƏ DİAQNOSTİKA HESABATI
   ===================================================================== */
function generateDiagnosisSummary() {
  const vBox = document.getElementById('verdictBox');
  const vTitle = document.getElementById('verdictTitle');
  const vBody = document.getElementById('verdictBody');

  vBox.style.display = 'block';

  if (REPORT.verdicts.length === 0) {
    vBox.className = 'verdict-box ok';
    vTitle.innerHTML = '<i class="fa-solid fa-circle-check" style="color:var(--emerald)"></i> Bütün Testlər Uğurla Keçdi! Sistem Sağlamdır';
    vBody.innerHTML = `Brauzerinizin qrafik sürətləndirilməsi, şəbəkə pingi və cədvəl render gücü normal standartlara tam uyğundur. Əgər səhifə yenə də donursa, bu yalnız arxa fonda çoxlu sekmənin açıq qalması və ya daxili brauzer uzantısı ilə bağlı ola bilər.`;
  } else {
    const isCrit = REPORT.verdicts.some(v => v.type === 'crit');
    vBox.className = 'verdict-box ' + (isCrit ? 'crit' : 'warn');
    vTitle.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color:${isCrit ? 'var(--rose)' : 'var(--amber)'}"></i> ${isCrit ? 'Diqqət: Donmaya Səbəb Olan Kritik Xətalar Tapıldı!' : 'Xəbərdarlıq: Bəzi Parametrlər Zəifdir'}`;

    let listHtml = '<ul class="verdict-list">';
    REPORT.verdicts.forEach(v => {
      listHtml += `<li><b>${v.title}</b> — ${v.desc}<br><span style="color:#38bdf8;font-size:12px">👉 Həlli: ${v.fix}</span></li>`;
    });
    listHtml += '</ul>';
    vBody.innerHTML = listHtml;
  }

  // Generate plain markdown report for copy
  const mdReport = `=== BRAUZER & SİSTEM DİAQNOSTİKA HESABATI ===
Tarix: ${new Date().toLocaleString()}
Brauzer: ${REPORT.browser.name} (Chromium ${REPORT.browser.chromeVer})
Platforma: ${REPORT.browser.platform} | CPU: ${REPORT.browser.cores} nüvə | RAM: ${REPORT.browser.memoryGB}

[1. GPU & Təchizat Sürətləndirilməsi]
• Status: ${REPORT.gpu.isSoftwareRaster ? '❌ SÖNÜLÜDÜR (CPU/SwiftShader)' : '✅ AKTİVDİR (GPU)'}
• Videokart Modeli: ${REPORT.gpu.renderer}
• 2D Canvas Sürəti: ${REPORT.gpu.canvasTimeMs} ms
• Real FPS: ${REPORT.gpu.avgFps} FPS (Kadr itkisi: ${REPORT.gpu.frameDrops})

[2. Şəbəkə & Supabase]
• URL: ${REPORT.network.url}
• REST API: ${REPORT.network.isRestOk ? `✅ Uğurlu (${REPORT.network.pingMs} ms)` : '❌ XƏTA'}
• Canlı WebSocket: ${REPORT.network.wsOk ? `✅ Qoşuldu (${REPORT.network.wsLatency} ms)` : '❌ XƏTA / BLOKLANDI'}

[3. Yaddaş & Keşlər]
• JS Heap RAM: ${REPORT.memory.jsHeapMB} MB
• LocalStorage: ${REPORT.memory.lsKB} KB
• Cache Storage: ${REPORT.memory.cacheNames.join(', ') || 'Təmiz'}
• Service Worker: ${REPORT.memory.swStatus}
• Event Loop Gecikməsi: ${REPORT.memory.loopLag} ms

[4. Cədvəl DOM Stress Testi]
• 500 sətir render: ${REPORT.dom.totalMs} ms (${REPORT.dom.ratingStr})

[5. Əsas Tapılmış Problemlər]
${REPORT.verdicts.length ? REPORT.verdicts.map(v => `- [${v.type.toUpperCase()}] ${v.title}: ${v.desc} -> Həlli: ${v.fix}`).join('\n') : 'Heç bir kritik problem tapılmadı.'}
=============================================`;

  document.getElementById('reportOutput').textContent = mdReport;
  document.getElementById('copyBox').style.display = 'flex';
}

/* =====================================================================
   BAŞLAT DÜYMƏSİ
   ===================================================================== */
async function runAllDiagnostics() {
  const btn = document.getElementById('btnRunTests');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Diaqnostika Aparılır...</span>';

  REPORT.verdicts = [];

  try {
    testBrowserAndSystem();
    await testGpuAndGraphics();
    await testNetworkAndSupabase();
    await testMemoryAndCaches();
    await testDomStress();
    generateDiagnosisSummary();
  } catch(e) {
    console.error("Diaqnostika xətası:", e);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-rotate"></i> <span>Təkrar Yoxla</span>';
  }
}

/* =====================================================================
   KOPYALAMA VƏ TƏMİZLƏMƏ FUNKSİYALARI
   ===================================================================== */
function copyReportToClipboard() {
  const text = document.getElementById('reportOutput').textContent;
  if (!text) return;

  navigator.clipboard.writeText(text).then(() => {
    alert("✅ Hesabat uğurla kopyalandı!\nİndi çat pəncərəsinə keçib 'Ctrl + V' ilə mənə göndərə bilərsiniz.");
  }).catch(() => {
    // Fallback
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    alert("✅ Hesabat kopyalandı! Çata yapışdıra bilərsiniz.");
  });
}

async function forceClearAndReset() {
  if (!confirm("Bütün keşlər, zombi Service Worker-lər və müvəqqəti məlumatlar birdəfəlik silinsin?")) return;

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) await r.unregister();
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      for (const k of keys) await caches.delete(k);
    }
    sessionStorage.clear();
    localStorage.removeItem('kassa_notifications');
    localStorage.removeItem('musteri_notifications');
    alert("🧹 Bütün keşlər uğurla məhv edildi! Səhifə yenilənir...");
    window.location.reload(true);
  } catch(e) {
    alert("Xəta: " + e.message);
  }
}

// Avtomatik açılışda dərhal ilkin brauzer məlumatlarını göstər
window.addEventListener('DOMContentLoaded', () => {
  testBrowserAndSystem();
});
