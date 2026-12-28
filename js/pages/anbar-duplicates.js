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
  filterShowDeactivated = false;
  filterAndRender();
  const sec = $('secTable');
  if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

