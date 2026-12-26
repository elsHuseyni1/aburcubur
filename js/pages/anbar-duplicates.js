/* ============ OXŞAR / SƏHV YAZILMIŞ MƏHSULLAR ALƏTİ ============ */
let DUP_FILTER_TYPE = 'all';
let DUP_STOCK_FILTER = 'all'; // 'all' | 'in_stock' | 'both_in_stock' | 'out_of_stock'
let DUP_SMART_FILTERS = new Set(); // 'price_diff' | 'missing_barcode' | 'zero_sale'
let DUP_SORT_BY = 'score'; // 'score' | 'stock' | 'sales'
let DUP_THRESHOLD = 78;
let DUP_CACHE_KEY = '';
let DUP_CACHED_GROUPS = [];

function getDismissedDupStorageKey() {
  return `anbar_dismissed_dups_${getActiveProfileId()}`;
}

function getDismissedDupSet() {
  try {
    const raw = localStorage.getItem(getDismissedDupStorageKey());
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch (e) {
    return new Set();
  }
}

function saveDismissedDupSet(set) {
  try {
    localStorage.setItem(getDismissedDupStorageKey(), JSON.stringify(Array.from(set)));
  } catch (e) {}
}

function normalizeProductForDup(rawName) {
  let s = String(rawName || '').toLowerCase().trim();
  // Azərbaycan, türk və ortaq fonetik əvəzləmələr
  s = s
    .replace(/ə/g, 'e')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ç/g, 'c')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[^a-z0-9.]+/g, ' ')
    .replace(/(^|\s)\.+|\.+(\s|$)/g, ' ')
    .trim();

  // Ölçü vahidlərinin eyniləşdirilməsi (1lt / 1L / 1 litr -> 1 l)
  s = s
    .replace(/(\d+(?:\.\d+)?)\s*(litr|ltr|lt|l)\b/g, '$1 l')
    .replace(/(\d+(?:\.\d+)?)\s*(kiloqram|kilo|kq|kg)\b/g, '$1 kq')
    .replace(/(\d+(?:\.\d+)?)\s*(qram|gram|qr|gr|q|g)\b/g, '$1 q')
    .replace(/(\d+(?:\.\d+)?)\s*(millilitr|ml)\b/g, '$1 ml')
    .replace(/(\d+(?:\.\d+)?)\s*(eded|ed|sht|st)\b/g, '$1 ed');

  // Rəqəmləri (ölçü/çəki) çıxarırıq ki, 0.5L ilə 1L səhvən eyni sayılmasın
  const numMatches = s.match(/\d+(?:\.\d+)?/g) || [];
  const numbers = numMatches.map(n => String(parseFloat(n))).sort();

  // Fonetik yaxınlaşdırma (Cola/Kola, Shokolad/Sokolad, Snickers/Snikers)
  let phonetic = s
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'k')
    .replace(/c/g, 'k')
    .replace(/w/g, 'v')
    .replace(/([a-z])\1+/g, '$1');

  const words = phonetic.split(/\s+/).filter(Boolean);
  const alphaWords = words.filter(w => /[a-z]/.test(w) && w.length >= 2);
  const sortedKey = words.slice().sort().join(' ');
  const compactKey = words.join('');

  return {
    fuzzyKey: words.join(' '),
    sortedKey,
    compactKey,
    numbers,
    alphaWords
  };
}

function fastLevenshtein(a, b, maxDist) {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    let rowMin = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function compareNormalizedProducts(a, b, threshold) {
  // 1. Eyni barkod (ən vacib dublikat)
  if (a.barkodClean && b.barkodClean && a.barkodClean === b.barkodClean) {
    return { score: 100, type: 'barcode' };
  }

  // 2. Hər ikisində ölçü/rəqəm varsa və fərqlidirsə (məs. 0.5L vs 1L, 40q vs 80q), fərqli maldır
  if (a.numbers.length > 0 && b.numbers.length > 0) {
    if (a.numbers.length !== b.numbers.length) return null;
    for (let k = 0; k < a.numbers.length; k++) {
      if (a.numbers[k] !== b.numbers[k]) return null;
    }
  }

  if (a.compactKey.length < 3 || b.compactKey.length < 3) return null;

  // 3. Eyni normallaşdırılmış ad (boşluq, hərf, vahid, söz sırası fərqi)
  if (a.compactKey === b.compactKey || a.sortedKey === b.sortedKey) {
    return { score: 100, type: 'exact' };
  }

  // 3b. Ortaq sözlər çıxarıldıqdan sonra qalan hissənin bitişik eyniliyi (məs: "Alpen Gold Fındıqlı" vs "Findiqli Alpengold")
  if (a.alphaWords.length >= 2 && b.alphaWords.length >= 2) {
    const bSet = new Set(b.alphaWords);
    const shared = a.alphaWords.filter(w => bSet.has(w));
    if (shared.length > 0) {
      const sharedSet = new Set(shared);
      const remA = a.alphaWords.filter(w => !sharedSet.has(w)).join('');
      const remB = b.alphaWords.filter(w => !sharedSet.has(w)).join('');
      if (remA && remB && remA === remB) {
        return { score: 100, type: 'exact' };
      }
    }
  }

  // 4. Hərf xətası / oxşarlıq (Levenshtein)
  const calcSim = (s1, s2) => {
    const maxLen = Math.max(s1.length, s2.length);
    if (maxLen === 0) return 0;
    const maxDist = Math.floor(maxLen * (1 - threshold / 100));
    if (Math.abs(s1.length - s2.length) > maxDist) return 0;
    const dist = fastLevenshtein(s1, s2, maxDist);
    if (dist > maxDist) return 0;
    return Math.round(((maxLen - dist) / maxLen) * 100);
  };

  let best = Math.max(
    calcSim(a.fuzzyKey, b.fuzzyKey),
    calcSim(a.sortedKey, b.sortedKey),
    calcSim(a.compactKey, b.compactKey)
  );

  if (best >= threshold) {
    return { score: best, type: 'fuzzy' };
  }
  return null;
}

function findSimilarProductGroups(threshold = DUP_THRESHOLD) {
  const list = PRODUCTS || [];
  const cacheKey = `${list.length}_${threshold}_${getActiveProfileId()}`;
  if (DUP_CACHE_KEY === cacheKey && DUP_CACHED_GROUPS.length > 0) {
    return DUP_CACHED_GROUPS;
  }

  const n = list.length;
  if (n < 2) {
    DUP_CACHE_KEY = cacheKey;
    DUP_CACHED_GROUPS = [];
    return [];
  }

  const prepared = new Array(n);
  const barcodeBuckets = new Map();
  const exactBuckets = new Map();
  const fuzzyBuckets = new Map();

  const addBucket = (map, key, idx) => {
    let arr = map.get(key);
    if (!arr) {
      arr = [idx];
      map.set(key, arr);
    } else {
      arr.push(idx);
    }
  };

  for (let i = 0; i < n; i++) {
    const p = list[i];
    const norm = normalizeProductForDup(p.ad || p.mehsul_adi || '');
    const barkodClean = String(p.barkod || '').trim().replace(/\s+/g, '');
    norm.barkodClean = barkodClean.length >= 3 ? barkodClean : '';
    prepared[i] = norm;

    if (norm.barkodClean) addBucket(barcodeBuckets, norm.barkodClean, i);
    if (norm.compactKey.length >= 3) addBucket(exactBuckets, norm.compactKey, i);
    if (norm.sortedKey.length >= 3) addBucket(exactBuckets, 's:' + norm.sortedKey, i);

    // Sürətli bloklama açarları (3-hərfli söz başlanğıcları + 3-qramlar)
    const keysUsed = new Set();
    for (const w of norm.alphaWords) {
      if (w.length >= 3) keysUsed.add('w:' + w.slice(0, 3));
      if (w.length >= 5) keysUsed.add('e:' + w.slice(-3));
    }
    const ck = norm.compactKey;
    if (ck.length >= 4) {
      const step = Math.max(1, Math.floor((ck.length - 3) / 6));
      for (let pos = 0; pos <= ck.length - 3; pos += step) {
        keysUsed.add('g:' + ck.slice(pos, pos + 3));
      }
    }
    keysUsed.forEach(k => addBucket(fuzzyBuckets, k, i));
  }

  // Union-Find (DSU) ilə oxşar qrupları birləşdiririk
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = x => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const unite = (x, y) => {
    const rx = find(x);
    const ry = find(y);
    if (rx !== ry) parent[ry] = rx;
  };

  const pairMeta = new Map();
  const seenPairs = new Set();

  const tryPair = (i, j) => {
    const a = i < j ? i : j;
    const b = i < j ? j : i;
    const pk = a * n + b;
    if (seenPairs.has(pk)) return;
    seenPairs.add(pk);

    const res = compareNormalizedProducts(prepared[a], prepared[b], threshold);
    if (res) {
      unite(a, b);
      pairMeta.set(pk, res);
    }
  };

  // 1. Dəqiq barkod və ad buketləri
  const processExactMap = (map) => {
    map.forEach(arr => {
      if (arr.length < 2) return;
      const limit = Math.min(arr.length, 40);
      for (let i = 0; i < limit; i++) {
        for (let j = i + 1; j < limit; j++) {
          tryPair(arr[i], arr[j]);
        }
      }
    });
  };
  processExactMap(barcodeBuckets);
  processExactMap(exactBuckets);

  // 2. Fuzzy buketlər (çox böyük ümumi buketləri atlayıb sürəti qoruyuruq)
  fuzzyBuckets.forEach(arr => {
    if (arr.length < 2 || arr.length > 140) return;
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        tryPair(arr[i], arr[j]);
      }
    }
  });

  // Qrupları yığırıq
  const clustersMap = new Map();
  pairMeta.forEach((meta, pk) => {
    const a = Math.floor(pk / n);
    const b = pk % n;
    const root = find(a);
    let cl = clustersMap.get(root);
    if (!cl) {
      cl = { indices: new Set(), bestScore: 0, typeRank: 0, type: 'fuzzy' };
      clustersMap.set(root, cl);
    }
    cl.indices.add(a);
    cl.indices.add(b);
    const rank = meta.type === 'barcode' ? 3 : (meta.type === 'exact' ? 2 : 1);
    if (rank > cl.typeRank || (rank === cl.typeRank && meta.score > cl.bestScore)) {
      cl.typeRank = rank;
      cl.type = meta.type;
      cl.bestScore = meta.score;
    }
  });

  const groups = [];
  clustersMap.forEach(cl => {
    if (cl.indices.size < 2) return;
    const items = Array.from(cl.indices).map(idx => list[idx]);
    // Ən çox satılan və stoku olan əsas malı birinci sıraya qoyuruq
    items.sort((x, y) => {
      if ((y.sold_count || 0) !== (x.sold_count || 0)) return (y.sold_count || 0) - (x.sold_count || 0);
      return (y.stok || 0) - (x.stok || 0);
    });
    const sig = items.map(it => String(it.id)).sort().join('|');
    groups.push({
      sig,
      type: cl.type,
      typeRank: cl.typeRank,
      score: cl.bestScore,
      items
    });
  });

  groups.sort((a, b) => {
    if (b.typeRank !== a.typeRank) return b.typeRank - a.typeRank;
    if (b.score !== a.score) return b.score - a.score;
    return b.items.length - a.items.length;
  });

  DUP_CACHE_KEY = cacheKey;
  DUP_CACHED_GROUPS = groups;
  return groups;
}

function updateSimilarProductsBadge() {
  const badge = $('dupBtnCount');
  if (!badge) return;
  try {
    DUP_CACHE_KEY = '';
    const allGroups = findSimilarProductGroups(DUP_THRESHOLD);
    const dismissed = getDismissedDupSet();
    const visibleCount = allGroups.filter(g => !dismissed.has(g.sig)).length;
    if (visibleCount > 0) {
      badge.textContent = visibleCount > 99 ? '99+' : String(visibleCount);
      badge.style.display = 'inline-flex';
    } else {
      badge.style.display = 'none';
    }
  } catch (e) {
    console.warn("Oxşar mallar sayğacı xətası:", e);
  }
}

function openSimilarProductsModal() {
  const modal = $('similarProductsModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  DUP_CACHE_KEY = '';
  renderSimilarProductsModal();
}

function closeSimilarProductsModal() {
  const modal = $('similarProductsModal');
  if (modal) modal.classList.add('hidden');
}

function setDupFilter(type) {
  DUP_FILTER_TYPE = type;
  document.querySelectorAll('#dupFilterTabs .dup-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.duptab === type);
  });
  renderSimilarProductsModal();
}

function setDupStockFilter(mode) {
  DUP_STOCK_FILTER = mode || 'all';
  document.querySelectorAll('#dupStockFilters .dup-pill').forEach(btn => {
    const m = btn.dataset.dupstock;
    btn.classList.remove('active-stock', 'active-out');
    if (m === DUP_STOCK_FILTER) {
      btn.classList.add(m === 'out_of_stock' ? 'active-out' : 'active-stock');
    }
  });
  renderSimilarProductsModal();
}

function toggleDupSmartFilter(key) {
  if (DUP_SMART_FILTERS.has(key)) {
    DUP_SMART_FILTERS.delete(key);
  } else {
    DUP_SMART_FILTERS.add(key);
  }
  document.querySelectorAll('#dupSmartFilters .dup-pill[data-dupsmart]').forEach(btn => {
    btn.classList.toggle('active-smart', DUP_SMART_FILTERS.has(btn.dataset.dupsmart));
  });
  renderSimilarProductsModal();
}

function setDupSort(val) {
  DUP_SORT_BY = val || 'score';
  renderSimilarProductsModal();
}

function resetDupFilters() {
  DUP_FILTER_TYPE = 'all';
  DUP_STOCK_FILTER = 'all';
  DUP_SMART_FILTERS.clear();
  DUP_SORT_BY = 'score';
  if ($('dupSearchInput')) $('dupSearchInput').value = '';
  if ($('dupSortSelect')) $('dupSortSelect').value = 'score';
  document.querySelectorAll('#dupFilterTabs .dup-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.duptab === 'all');
  });
  document.querySelectorAll('#dupStockFilters .dup-pill').forEach(btn => {
    btn.classList.remove('active-stock', 'active-out');
    if (btn.dataset.dupstock === 'all') btn.classList.add('active-stock');
  });
  document.querySelectorAll('#dupSmartFilters .dup-pill[data-dupsmart]').forEach(btn => {
    btn.classList.remove('active-smart');
  });
  renderSimilarProductsModal();
}

function groupHasPriceDiff(g) {
  if (!g || !g.items || g.items.length < 2) return false;
  const firstSale = Number(g.items[0].satis_qiymeti || 0);
  const firstCost = Number(g.items[0].alis_qiymeti || 0);
  return g.items.some(p =>
    Math.abs(Number(p.satis_qiymeti || 0) - firstSale) > 0.005 ||
    Math.abs(Number(p.alis_qiymeti || 0) - firstCost) > 0.005
  );
}

function groupHasMissingBarcode(g) {
  return g.items.some(p => !String(p.barkod || '').trim());
}

function groupHasZeroSale(g) {
  return g.items.some(p => (p.sold_count || 0) <= 0);
}

function getFilteredDupGroups(activeGroups) {
  const qRaw = ($('dupSearchInput')?.value || '').trim().toLowerCase();
  const qNorm = normalizeAz(qRaw);

  let filtered = activeGroups.filter(g => {
    if (DUP_FILTER_TYPE !== 'all' && g.type !== DUP_FILTER_TYPE) return false;

    const inStockCount = g.items.filter(p => (p.stok || 0) > 0).length;
    if (DUP_STOCK_FILTER === 'in_stock' && inStockCount === 0) return false;
    if (DUP_STOCK_FILTER === 'both_in_stock' && inStockCount < 2) return false;
    if (DUP_STOCK_FILTER === 'out_of_stock' && inStockCount > 0) return false;

    if (DUP_SMART_FILTERS.has('price_diff') && !groupHasPriceDiff(g)) return false;
    if (DUP_SMART_FILTERS.has('missing_barcode') && !groupHasMissingBarcode(g)) return false;
    if (DUP_SMART_FILTERS.has('zero_sale') && !groupHasZeroSale(g)) return false;

    if (qRaw) {
      return g.items.some(p => {
        const name = (p.ad || '').toLowerCase();
        const barkod = (p.barkod || '').toLowerCase();
        return name.includes(qRaw) || normalizeAz(name).includes(qNorm) || barkod.includes(qRaw);
      });
    }
    return true;
  });

  if (DUP_SORT_BY === 'stock') {
    filtered = filtered.slice().sort((a, b) => {
      const sA = a.items.reduce((s, p) => s + Math.max(0, p.stok || 0), 0);
      const sB = b.items.reduce((s, p) => s + Math.max(0, p.stok || 0), 0);
      return sB - sA;
    });
  } else if (DUP_SORT_BY === 'sales') {
    filtered = filtered.slice().sort((a, b) => {
      const sA = a.items.reduce((s, p) => s + (p.sold_count || 0), 0);
      const sB = b.items.reduce((s, p) => s + (p.sold_count || 0), 0);
      return sB - sA;
    });
  }

  return filtered;
}

function setDupThreshold(val) {
  const num = parseInt(val, 10);
  DUP_THRESHOLD = isNaN(num) ? 78 : num;
  DUP_CACHE_KEY = '';
  updateSimilarProductsBadge();
  renderSimilarProductsModal();
}

function dismissDupGroup(sig) {
  const set = getDismissedDupSet();
  set.add(sig);
  saveDismissedDupSet(set);
  updateSimilarProductsBadge();
  renderSimilarProductsModal();
  showToast("✓ Qrup Gizlədildi", "Bu qrup fərqli məhsullar kimi işarələndi", "info");
}

function restoreDismissedDupGroups() {
  saveDismissedDupSet(new Set());
  updateSimilarProductsBadge();
  renderSimilarProductsModal();
  showToast("🔄 Bərpa Edildi", "Gizlədilmiş bütün oxşar qruplar yenidən göstərilir", "insert");
}

function copyDupBarcode(barkod) {
  if (!barkod) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(barkod).then(() => {
      showToast("📋 Barkod Kopyalandı", barkod, "insert");
    }).catch(() => {});
  }
}

function focusProductInMainTable(query) {
  closeSimilarProductsModal();
  const inp = $('searchInput');
  if (inp) {
    inp.value = query || '';
  }
  filterStok = 'Hamisi';
  filterVahid = 'Hamisi';
  filterOnlyFavorites = false;
  filterOnlyZiyanli = false;
  filterShowDeactivated = true;
  filterAndRender();
  const sec = $('secTable');
  if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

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
    const safeSig = escapeHtml(g.sig).replace(/'/g, '&#39;');

    const hasPriceDiff = groupHasPriceDiff(g);
    const itemsHtml = g.items.map((p, pIdx) => {
      const unit = p.is_kilo ? 'kq' : 'əd';
      const isPrimary = pIdx === 0 && (p.sold_count > 0 || p.stok > 0);
      const stokCls = (p.stok || 0) > 0 ? 'dup-stok-pos' : 'dup-stok-zero';
      const safeNameAttr = escapeHtml(p.ad || '').replace(/'/g, '&#39;');
      const safeBarkodAttr = escapeHtml(p.barkod || '').replace(/'/g, '&#39;');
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
              ? `<div style="display:inline-flex;align-items:center;gap:5px"><button type="button" class="dup-barcode-btn" onclick="copyDupBarcode('${safeBarkodAttr}')" title="Barkodu kopyala"><i class="fa-solid fa-barcode"></i> ${escapeHtml(p.barkod)}</button><a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(String(p.barkod).trim())}" target="_blank" rel="noopener noreferrer" class="barcode-gimg-btn" title="Barkodla Google Şəkillərdə axtar" onclick="event.stopPropagation()"><i class="fa-regular fa-image"></i></a></div>`
              : `<span style="font-size:11px;color:var(--muted)">Barkod yoxdur</span>`}
            <button type="button" class="dup-show-btn" onclick="focusProductInMainTable('${safeNameAttr}')" title="Əsas cədvəldə göstər">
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
          <button type="button" class="dup-dismiss-btn" onclick="dismissDupGroup('${safeSig}')" title="Bu mallar fərqlidir, bir daha göstərmə">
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
            <button type="button" class="row-step-btn" onclick="adjustProductDelta('${p.id}', -0.05)" title="-0.05 ₼">-</button>
            <input type="text" class="row-step-inp ${deltaCls}" value="${deltaStr}" onchange="setProductDelta('${p.id}', this.value)" title="Qiymət fərqi">
            <button type="button" class="row-step-btn" onclick="adjustProductDelta('${p.id}', 0.05)" title="+0.05 ₼">+</button>
            ${isOverridden ? `<button type="button" class="row-reset-btn" onclick="resetProductDelta('${p.id}')" title="İlkin vəziyyətə qaytar"><i class="fa-solid fa-rotate-left"></i></button>` : ''}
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
          ${isOverridden ? `<button type="button" class="row-reset-btn" onclick="resetProductDelta('${p.id}')" title="Sıfırla"><i class="fa-solid fa-rotate-left"></i></button>` : ''}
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

