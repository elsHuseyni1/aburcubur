/* ============ KASSA ÇEKİ MƏNTİQİ ============ */
let currentReceiptData = null;

function openReceiptModal(saleId) {
  if (!saleId) return;

  // Qəbzə aid bütün məhsulları toplayırıq
  let items = SALES.filter(x => x.id === saleId || (x.raw && x.raw.qebz_id === saleId));
  if (!items.length) {
    items = SALES.filter(x => String(x.rawId) === String(saleId));
  }
  if (!items.length) {
    const single = SALES.find(x => x.id === saleId || String(x.rawId) === String(saleId));
    if (single) items = [single];
  }

  if (!items.length) {
    showToast("⚠️ Çek Tapılmadı", "Bu satış üçün qəbz detalları tapılmadı.", false);
    return;
  }

  const first = items[0];
  const isQ = first.isQaytarma;
  const isNisye = first.nov === 'nisye';

  let grandTotal = 0;
  let totalDebt = 0;
  let totalItemsCount = 0;

  items.forEach(it => {
    grandTotal += it.isQaytarma ? -it.satis : it.satis;
    if (it.nov === 'nisye') {
      totalDebt += Math.max(0, it.satis - (it.odenilen || 0));
    }
    totalItemsCount += it.qty;
  });

  // Müştəri adı: əgər yoxdursa və ya standartdırsa boş qoyuruq
  const rawMusteri = (first.musteri || '').trim();
  const isDefaultMusteri = !rawMusteri || rawMusteri.toLowerCase() === 'standart alıcı' || rawMusteri.toLowerCase() === 'nəğd müştəri' || rawMusteri.toLowerCase() === 'negd musteri';
  const displayMusteri = isDefaultMusteri ? '' : rawMusteri;

  const activeStoreName = (typeof getActiveStoreName === 'function' ? getActiveStoreName() : '') || 'Papatya';
  currentReceiptData = {
    receiptId: first.id,
    storeName: activeStoreName,
    tarix: first.tarix,
    saat: first.saat,
    musteri: displayMusteri,
    nov: first.nov,
    isQaytarma: isQ,
    isNisye: isNisye,
    debt: totalDebt,
    grandTotal: Math.abs(grandTotal),
    items: items
  };

  // Çek məlumatlarını doldururuq
  const storeEl = $('rcptStoreName');
  if (storeEl) storeEl.textContent = activeStoreName;

  const numEl = $('rcptNumber');
  if (numEl) numEl.textContent = '#' + currentReceiptData.receiptId;

  const dateEl = $('rcptDate');
  if (dateEl) dateEl.textContent = currentReceiptData.tarix.split('-').reverse().join('.');

  const timeEl = $('rcptTime');
  if (timeEl) timeEl.textContent = currentReceiptData.saat;

  const custEl = $('rcptCustomer');
  if (custEl) custEl.textContent = displayMusteri;

  const debtRow = $('rcptDebtRow');
  const debtVal = $('rcptDebtVal');
  if (debtRow && debtVal) {
    if (totalDebt > 0) {
      debtRow.style.display = 'flex';
      debtVal.textContent = money(totalDebt);
    } else {
      debtRow.style.display = 'none';
    }
  }

  const itemsListEl = $('rcptItemsList');
  if (itemsListEl) {
    itemsListEl.innerHTML = items.map(it => {
      const unit = it.isKilo ? 'kq' : 'əd';
      const lineTotal = it.isQaytarma ? -it.satis : it.satis;
      const unitPrice = it.qty > 0 ? (it.satis / it.qty) : it.satis;
      return `
        <div class="rcpt-item-row">
          <div class="rcpt-item-left">
            <div class="rcpt-item-name">${escapeHtml(it.mal)}</div>
            <div class="rcpt-item-sub">${it.qty} ${unit} × ${money(unitPrice)}</div>
          </div>
          <div class="rcpt-item-price">${money(lineTotal)}</div>
        </div>
      `;
    }).join('');
  }

  const totalCountEl = $('rcptTotalItems');
  if (totalCountEl) {
    totalCountEl.textContent = `${items.length} adda (${totalItemsCount % 1 === 0 ? totalItemsCount : totalItemsCount.toFixed(3)})`;
  }

  const grandTotalEl = $('rcptGrandTotal');
  if (grandTotalEl) grandTotalEl.textContent = money(currentReceiptData.grandTotal);

  const subTitle = $('rcptSubTitle');
  if (subTitle) subTitle.textContent = `#${currentReceiptData.receiptId} • ${items.length} məhsul`;

  const modal = $('receiptModal');
  if (modal) modal.classList.remove('hidden');
}

function closeReceiptModal() {
  const modal = $('receiptModal');
  if (modal) modal.classList.add('hidden');
}

function shareReceiptWhatsApp() {
  if (!currentReceiptData) return;
  const d = currentReceiptData;
  
  let msg = `🧾 *${(d.storeName || 'PAPATYA').toUpperCase()}*\n`;
  msg += `--------------------------------\n`;
  msg += `🔢 *Qəbz №:* #${d.receiptId}\n`;
  msg += `📅 *Tarix:* ${d.tarix.split('-').reverse().join('.')}  ⏰ *Saat:* ${d.saat}\n`;
  msg += `👤 *Müştəri:* ${d.musteri}\n`;
  msg += `--------------------------------\n`;
  msg += `📦 *MƏHSULLAR:*\n`;

  d.items.forEach((it, idx) => {
    const unit = it.isKilo ? 'kq' : 'əd';
    const unitPrice = it.qty > 0 ? (it.satis / it.qty).toFixed(2) : it.satis.toFixed(2);
    msg += `${idx + 1}. *${it.mal}*\n`;
    msg += `   ${it.qty} ${unit} × ${unitPrice} ₼ = *${it.satis.toFixed(2)} ₼*\n`;
  });

  msg += `================================\n`;
  msg += `💰 *YEKUN CƏM: ${d.grandTotal.toFixed(2)} ₼*\n`;
  if (d.debt > 0) {
    msg += `⚠️ *Qalan Borc: ${d.debt.toFixed(2)} ₼*\n`;
  }
  msg += `--------------------------------\n`;
  msg += `🙏 *Bizi seçdiyiniz üçün təşəkkür edirik!*\n`;
  msg += `✨ _Elektron Kassa Sistemi_`;

  const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function printReceiptDirect() {
  window.print();
}

function fallbackDownload(canvas, fileName, existingBlob) {
  const doDownload = (blobUrl) => {
    const downloadLink = document.createElement('a');
    downloadLink.href = blobUrl;
    downloadLink.download = fileName;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    setTimeout(() => {
      if (downloadLink.parentNode) document.body.removeChild(downloadLink);
      if (blobUrl && blobUrl.startsWith('blob:')) URL.revokeObjectURL(blobUrl);
    }, 250);
    showToast("📸 Çek Endirildi!", "Kassa çeki şəkil kimi yükləndi.", true);
  };

  if (existingBlob) {
    doDownload(URL.createObjectURL(existingBlob));
  } else if (canvas.toBlob) {
    canvas.toBlob(blob => {
      if (blob) {
        doDownload(URL.createObjectURL(blob));
      } else {
        doDownload(canvas.toDataURL('image/png'));
      }
    }, 'image/png');
  } else {
    doDownload(canvas.toDataURL('image/png'));
  }
}

async function downloadReceiptImage() {
  const rcptEl = $('thermalReceipt');
  if (!rcptEl || !currentReceiptData) return;

  try {
    if (typeof html2canvas === 'undefined') {
      throw new Error("html2canvas yüklənmədi");
    }

    const safeScale = window.innerWidth <= 768 ? 2 : 2.5;
    const canvas = await html2canvas(rcptEl, {
      scale: safeScale,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      scrollY: 0,
      scrollX: 0
    });

    const fileName = `cek_${currentReceiptData.receiptId || 'papatya'}_${iso(new Date())}.png`;

    // Mobil brauzerlərdə Web Share dəstəyi ilə birbaşa Qalereyaya və ya WhatsApp-a göndərmə
    if (navigator.share && navigator.canShare && canvas.toBlob) {
      canvas.toBlob(async blob => {
        if (!blob) {
          fallbackDownload(canvas, fileName);
          return;
        }
        try {
          const file = new File([blob], fileName, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: 'Kassa Çeki',
              text: `Kassa Çeki #${currentReceiptData.receiptId || ''}`
            });
            showToast("📸 Çek Paylaşıldı!", "Kassa çeki uğurla paylaşıldı.", true);
            return;
          }
        } catch (e) {
          if (e.name === 'AbortError') return;
        }
        fallbackDownload(canvas, fileName, blob);
      }, 'image/png');
    } else {
      fallbackDownload(canvas, fileName);
    }
  } catch (err) {
    console.error("Şəkil yaradılarkən xəta:", err);
    showToast("⚠️ Xəta", "Çek şəkli yaradılarkən xəta baş verdi.", false);
  }
}

/* =====================================================================
   13) CƏDVƏL RENDERİ (Mobil üçün data-label və Səhifələmə ilə)
   ===================================================================== */
function renderTable(rows){
  const body = $('tbody');
  const sorted = sortRows(rows);

  const totalSalesVal = sorted.reduce((a, s) => a + (s.isQaytarma ? -s.satis : s.satis), 0);
  $('tblSub').textContent = nf0.format(sorted.length) + ' nəticə • cəmi ' + money(totalSalesVal);

  if (!sorted.length) {
    const hasSearch = Boolean(state.q && state.q.trim());
    body.innerHTML = `
      <tr><td colspan="6" style="display:block">
        <div class="empty">
          <i class="fa-regular fa-folder-open"></i>
          <p>Seçilmiş kriteriyalara uyğun əməliyyat tapılmadı</p>
          ${hasSearch ? `<button type="button" class="btn" style="margin-top:10px;padding:6px 14px;font-size:12px;background:rgba(34,211,238,.15);border:1px solid rgba(34,211,238,.3);color:#67e8f9;border-radius:8px;cursor:pointer" onclick="document.querySelector('#presets button[data-preset=\\'all\\']').click()"><i class="fa-solid fa-infinity"></i> Bütün dövr üzrə axtar</button>` : ''}
        </div>
      </td></tr>`;
    updatePaginationUI(0, 0);
    return;
  }

  const currentLimit = tableStep === 'all' ? sorted.length : Math.min(tableVisibleLimit, sorted.length);
  const rowsToRender = sorted.slice(0, currentLimit);
  updatePaginationUI(rowsToRender.length, sorted.length);

  const isMobile = window.innerWidth <= 768;

  const html = rowsToRender.map(s => {
    const isQ = s.isQaytarma;
    const borc = s.nov === 'nisye' ? (s.satis - s.odenilen) : 0;
    const rawIdStr = String(s.id || '');
    const shortId = rawIdStr.length > 8 ? rawIdStr.slice(0, 8) : rawIdStr;

    let musteriCell = '';
    if (isQ) {
      musteriCell = `
        <div class="musteri">
          <span class="avatar ret"><i class="fa-solid fa-arrow-rotate-left"></i></span>
          <div>
            <span class="mname" style="color:#fda4af">${escapeHtml(s.musteri || 'Qaytarılma')}</span>
            <span style="display:block;font-size:10px;color:#fda4af;font-weight:700">Qaytarılma</span>
          </div>
        </div>`;
    } else if (s.musteri) {
      musteriCell = `
        <div class="musteri">
          <span class="avatar ${s.nov === 'nisye' ? '' : 'neg'}">${escapeHtml(initials(s.musteri))}</span>
          <div>
            <span class="mname">${escapeHtml(s.musteri)}</span>
            ${s.nov === 'nisye' ? `<span style="display:block;font-size:10px;color:#c084fc;font-weight:600">Nisyə${borc > 0 ? ' • Borc: ' + money(borc) : ''}</span>` : ''}
          </div>
        </div>`;
    } else {
      musteriCell = `
        <div class="musteri">
          <span class="avatar neg">N</span>
          <span class="mname" style="color:#8b96ad">Nəğd müştəri</span>
        </div>`;
    }

    const isLoss = !isQ && s.qazanc < -0.001;
    const isZero = !isQ && Math.abs(s.qazanc) <= 0.001;

    let qazancCell = '';
    if (isQ) {
      qazancCell = `<td class="num neg" data-label="Qazanc">-${money(Math.abs(s.qazanc))}</td>`;
    } else if (isLoss) {
      qazancCell = `
        <td class="num neg" data-label="Qazanc">
          <div class="loss-cell">
            <span class="loss-val">-${money(Math.abs(s.qazanc))}</span>
            <span class="leak-tag loss-tag" title="Maya: ${money(s.maya)} | Satış: ${money(s.satis)}"><i class="fa-solid fa-triangle-exclamation"></i> Zərər</span>
          </div>
        </td>`;
    } else if (isZero) {
      qazancCell = `
        <td class="num" data-label="Qazanc">
          <div class="loss-cell">
            <span class="zero-val">0.00 ₼</span>
            <span class="leak-tag zero-tag" title="Maya və Satış qiyməti bərabərdir!"><i class="fa-solid fa-circle-minus"></i> 0 qazanc</span>
          </div>
        </td>`;
    } else {
      qazancCell = `<td class="num pos" data-label="Qazanc">+${money(s.qazanc)}</td>`;
    }

    if (isMobile) {
      // =========================================================
      // MOBİL (TELEFON) — MƏHSUL ADI BAŞDA & YIĞCAM BİRLƏŞDİRİLMİŞ KART (3 SƏTİRLİ)
      // Satış ID-si qısaldılır (#4331bbd9), Maya/Satış bir yerdə, qutu hündürlüyü yığcam
      // =========================================================
      return `
        <tr class="${s.nov} ${isLoss ? 'row-loss-warning' : ''}">
          <td class="td-mob-mal" data-label="Məhsul">
            <div class="mob-card-head">
              <div class="mob-mal-info">
                <span class="mob-mal-name">${escapeHtml(s.mal)}</span>
                <span class="mob-mal-qty">${s.qty} ${s.isKilo ? 'kq' : 'əd'}</span>
              </div>
              <div class="mob-id-btn-grp">
                <span class="tid" title="${escapeHtml(rawIdStr)}">#${escapeHtml(shortId)}</span>
                <button type="button" class="row-receipt-btn" onclick="openReceiptModal(${escapeHtml(JSON.stringify(String(s.id ?? '')))})" title="Kassa çekinə bax və paylaş">
                  <i class="fa-solid fa-receipt"></i> Çek
                </button>
              </div>
            </div>
          </td>
          <td class="td-mob-tarix" data-label="Tarix & Saat">
            <div class="mob-tarix-val">
              <span class="d">${s.tarix.split('-').reverse().join('.')}</span>
              <span class="t-sep">•</span>
              <span class="t">${s.saat}</span>
            </div>
          </td>
          <td class="td-mob-musteri" data-label="Müştəri">
            ${musteriCell}
          </td>
          <td class="td-mob-qiymet" data-label="Maya / Satış">
            <div class="mob-combo">
              <span class="c-maya">${isQ ? '-' : ''}${money(s.maya)}</span>
              <span class="c-slash">/</span>
              <span class="c-satis">${isQ ? '-' : ''}${money(s.satis)}</span>
            </div>
          </td>
          <td class="td-mob-qazanc ${isQ ? 'neg' : (isLoss ? 'neg' : (isZero ? '' : 'pos'))}" data-label="Qazanc">
            ${isQ
              ? `<span class="mob-qazanc-val neg">-${money(Math.abs(s.qazanc))}</span>`
              : isLoss
              ? `<div class="loss-cell"><span class="loss-val">-${money(Math.abs(s.qazanc))}</span><span class="leak-tag loss-tag" title="Maya: ${money(s.maya)} | Satış: ${money(s.satis)}"><i class="fa-solid fa-triangle-exclamation"></i> Zərər</span></div>`
              : isZero
              ? `<div class="loss-cell"><span class="zero-val">0.00 ₼</span><span class="leak-tag zero-tag"><i class="fa-solid fa-circle-minus"></i> 0 qazanc</span></div>`
              : `<span class="mob-qazanc-val pos">+${money(s.qazanc)}</span>`
            }
          </td>
        </tr>`;
    }

    // =========================================================
    // KOMPÜTER (PC) — ORİGİNAL 6 SÜTUNLU DƏQİQ CƏDVƏL (TOXUNULMAZ)
    // =========================================================
    return `
      <tr class="${s.nov} ${isLoss ? 'row-loss-warning' : ''}">
        <td data-label="Tarix">
          <div class="td-tarix">
            <div class="td-dt-row">
              <span class="d">${s.tarix.split('-').reverse().join('.')}</span>
              <span class="t-sep">•</span>
              <span class="t">${s.saat}</span>
            </div>
            <div class="td-id-row">
              <span class="tid">${escapeHtml(s.id)}</span>
              <button type="button" class="row-receipt-btn" onclick="openReceiptModal(${escapeHtml(JSON.stringify(String(s.id ?? '')))})" title="Kassa çekinə bax və paylaş">
                <i class="fa-solid fa-receipt"></i> Çek
              </button>
            </div>
          </div>
        </td>
        <td data-label="Müştəri">${musteriCell}</td>
        <td data-label="Məhsul">
          <div class="mal-cell">
            <span class="mn">${escapeHtml(s.mal)}</span>
            <span class="mq">${s.qty} ${s.isKilo ? 'kq' : 'ədəd'}</span>
          </div>
        </td>
        <td class="num mut" data-label="Maya">${isQ ? '-' : ''}${money(s.maya)}</td>
        <td class="num ${isQ ? 'neg' : ''}" data-label="Satış Qiyməti">${isQ ? '-' : ''}${money(s.satis)}</td>
        ${qazancCell}
      </tr>`;
  }).join('');

  body.innerHTML = html;
}

let salesTableResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(salesTableResizeTimer);
  salesTableResizeTimer = setTimeout(() => {
    if (SALES && SALES.length > 0) {
      const filtered = getFiltered();
      renderTable(filtered);
    }
  }, 150);
});

/* =====================================================================
   KASSA İTKİSİ VƏ ZƏRƏR DEDEKTORU MODAL FUNKSİYALARI
   ===================================================================== */
let currentLossItems = [];

function filterLossSalesOnly() {
  document.querySelectorAll('#payTypes button').forEach(b => b.classList.remove('active'));
  const lossBtn = document.querySelector('#payTypes button[data-nov="loss"]');
  if (lossBtn) lossBtn.classList.add('active');
  state.nov = 'loss';
  state.sortKey = 'qazanc';
  state.sortDir = 1; // ən böyük zərər yuxarıda
  resetPagination();
  update();
  const tblSection = document.querySelector('.table-panel');
  if (tblSection) tblSection.scrollIntoView({ behavior: 'smooth' });
}

function openLossModal() {
  const fromTime = (state.fromTime || '00:00').trim();
  const toTime   = (state.toTime   || '23:59').trim();
  const startDt = state.from ? (state.from + ' ' + fromTime) : null;
  const endDt   = state.to   ? (state.to   + ' ' + toTime)   : null;

  const dateFiltered = SALES.filter(s => {
    const sDt = s.tarix + ' ' + (s.saat || '00:00');
    if (startDt && sDt < startDt) return false;
    if (endDt   && sDt > endDt)   return false;
    return true;
  });

  const leakItems = dateFiltered.filter(s => !s.isQaytarma && s.qazanc <= 0.001);
  currentLossItems = leakItems;

  const lossOnly = leakItems.filter(s => s.qazanc < -0.001);
  const zeroOnly = leakItems.filter(s => Math.abs(s.qazanc) <= 0.001);
  const totalLoss = lossOnly.reduce((acc, s) => acc + Math.abs(s.qazanc), 0);
  const totalTurnover = leakItems.reduce((acc, s) => acc + s.satis, 0);

  if ($('lossModalTotalLoss')) $('lossModalTotalLoss').textContent = '-' + money(totalLoss);
  if ($('lossModalLossCount')) $('lossModalLossCount').textContent = `${lossOnly.length} əməliyyatda birbaşa zərər`;
  if ($('lossModalZeroCount')) $('lossModalZeroCount').textContent = `${zeroOnly.length} ədəd`;
  if ($('lossModalTurnover'))  $('lossModalTurnover').textContent  = money(totalTurnover);
  if ($('lossModalTotalCount')) $('lossModalTotalCount').textContent = `Cəmi ${leakItems.length} şübhəli satış`;

  const tbody = $('lossModalTbody');
  if (tbody) {
    if (!leakItems.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:30px;color:#94a3b8">
        <i class="fa-solid fa-circle-check" style="color:#34d399;font-size:24px;display:block;margin-bottom:8px"></i>
        Təbriklər! Seçilmiş dövrdə heç bir zərərli və ya sıfır qazanclı satış aşkarlanmadı.
      </td></tr>`;
    } else {
      const sorted = leakItems.slice().sort((a,b) => a.qazanc - b.qazanc);
      tbody.innerHTML = sorted.map(s => {
        const isLoss = s.qazanc < -0.001;
        const unit = s.isKilo ? 'kq' : 'əd';
        return `
          <tr>
            <td>
              <div style="font-weight:700">${s.tarix.split('-').reverse().join('.')}</div>
              <div style="font-size:10.5px;color:#94a3b8">${s.saat}</div>
            </td>
            <td style="font-weight:700;color:#fff">${escapeHtml(s.mal)}</td>
            <td>${s.qty} ${unit}</td>
            <td style="color:#fbbf24">${money(s.maya)}</td>
            <td style="color:#67e8f9">${money(s.satis)}</td>
            <td style="font-weight:800;color:${isLoss ? '#fb7185' : '#fbbf24'}">
              ${isLoss ? '-' + money(Math.abs(s.qazanc)) : '0.00 ₼'}
            </td>
            <td>
              ${isLoss 
                ? '<span class="leak-tag loss-tag"><i class="fa-solid fa-triangle-exclamation"></i> Zərər</span>'
                : '<span class="leak-tag zero-tag"><i class="fa-solid fa-circle-minus"></i> 0 qazanc</span>'}
            </td>
            <td>
              <button type="button" class="row-receipt-btn" onclick="closeLossModal(); openReceiptModal(${escapeHtml(JSON.stringify(String(s.id ?? '')))})" title="Çekə bax">
                <i class="fa-solid fa-receipt"></i>
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  const m = $('lossModal');
  if (m) m.classList.remove('hidden');
}

function closeLossModal() {
  const m = $('lossModal');
  if (m) m.classList.add('hidden');
}

function exportLossExcel() {
  if (!currentLossItems || !currentLossItems.length) {
    alert("İxrac üçün heç bir itkili satış tapılmadı!");
    return;
  }
  const sheetData = [];
  sheetData.push([`KASSA İTKİSİ VƏ SIFIR QAZANC HESABATI`]);
  sheetData.push([`Mağaza: ${getActiveStoreName()}`]);
  sheetData.push([`Hesabat Tarixi: ${iso(new Date())}`]);
  sheetData.push([]);
  sheetData.push(["Tarix", "Saat", "Qəbz №", "Məhsul", "Miqdar", "Maya Dəyəri", "Satış Qiyməti", "Fərq (Zərər/Qazanc)", "Status", "Müştəri"]);

  currentLossItems.forEach(s => {
    const isLoss = s.qazanc < -0.001;
    const unit = s.isKilo ? 'kq' : 'əd';
    sheetData.push([
      s.tarix,
      s.saat,
      s.id,
      s.mal,
      `${s.qty} ${unit}`,
      parseFloat(s.maya.toFixed(2)),
      parseFloat(s.satis.toFixed(2)),
      parseFloat(s.qazanc.toFixed(2)),
      isLoss ? 'ZƏRƏR' : 'SIFIR QAZANC',
      s.musteri || ''
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Kassa İtkisi");
  XLSX.writeFile(wb, `kassa_itkisi_${iso(new Date())}.xlsx`);
}

/* =====================================================================
   14) ƏSAS YENİLƏNMƏ DÖVRÜ
   ===================================================================== */
let rafId = null;
function update(){
  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(() => {
    const rows = getFiltered();
    renderStats(rows);
    renderChart(rows);
    renderAdvancedCharts(rows);
    renderTop(rows);
    renderTable(rows);
  });
}

/* =====================================================================
   15) FİLTR VƏ HADİSƏ DİNLƏYİCİLƏRİ
   ===================================================================== */
const fromEl = $('from'), toEl = $('to');
const fromTimeEl = $('fromTime'), toTimeEl = $('toTime');

function setRange(f, t, fTime = '00:00', tTime = '23:59'){
  state.from = f; state.to = t;
  state.fromTime = fTime || '00:00';
  state.toTime   = tTime || '23:59';
  fromEl.value = f || '';
  toEl.value   = t || '';
  if (fromTimeEl) fromTimeEl.value = state.fromTime;
  if (toTimeEl) toTimeEl.value = state.toTime;
}

document.querySelectorAll('#presets button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#presets button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const p = btn.dataset.preset;
    const t = new Date(TODAY);
    let f = new Date(TODAY), to = new Date(TODAY);

    if (p === 'today')      { /* f, to = TODAY */ }
    else if (p === 'yesterday') {
      f.setDate(f.getDate() - 1); to.setDate(to.getDate() - 1);
    }
    else if (p === 'week')  { f.setDate(f.getDate() - 6); }
    else if (p === 'month') { f = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1); }
    else if (p === 'lastmonth') {
      f = new Date(TODAY.getFullYear(), TODAY.getMonth() - 1, 1);
      to = new Date(TODAY.getFullYear(), TODAY.getMonth(), 0);
    }
    else if (p === 'd30')   { f.setDate(f.getDate() - 29); }
    else if (p === 'all')   { setRange(null, null, '00:00', '23:59'); resetPagination(); update(); return; }

    setRange(iso(f), iso(to), '00:00', '23:59');
    resetPagination();
    update();
  });
});

[fromEl, toEl].forEach(el => {
  el.addEventListener('change', () => {
    state.from = fromEl.value || null;
    state.to   = toEl.value   || null;
    state.fromTime = fromTimeEl ? (fromTimeEl.value || '00:00') : '00:00';
    state.toTime   = toTimeEl   ? (toTimeEl.value   || '23:59') : '23:59';
    document.querySelectorAll('#presets button').forEach(b => b.classList.remove('active'));
    resetPagination();
    update();
  });
});

[fromTimeEl, toTimeEl].forEach(el => {
  if (!el) return;
  el.addEventListener('change', () => {
    state.fromTime = fromTimeEl ? (fromTimeEl.value || '00:00') : '00:00';
    state.toTime   = toTimeEl   ? (toTimeEl.value   || '23:59') : '23:59';
    document.querySelectorAll('#presets button').forEach(b => b.classList.remove('active'));
    resetPagination();
    update();
  });
});

document.querySelectorAll('#payTypes button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#payTypes button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.nov = btn.dataset.nov;
    resetPagination();
    update();
  });
});

let searchTimer;
$('search').addEventListener('input', e => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = e.target.value;
    resetPagination();
    update();
  }, 200);
});

document.querySelectorAll('thead th.sortable').forEach(th => {
  th.addEventListener('click', () => {
    const k = th.dataset.sort;
    if (state.sortKey === k) state.sortDir *= -1;
    else { state.sortKey = k; state.sortDir = -1; }

    document.querySelectorAll('thead th').forEach(x => x.classList.remove('sorted'));
    th.classList.add('sorted');
    th.querySelector('.arw').textContent = state.sortDir === -1 ? '▼' : '▲';
    update();
  });
});

/* =====================================================================
   16) EXCEL (.xlsx) VƏ CSV İXRACI (WPF Uyğun Kompakt Format)
   ===================================================================== */
$('btnExcel').addEventListener('click', exportToExcel);

function exportToExcel() {
  const filtered = sortRows(getFiltered());
  if (!filtered.length) {
    alert("Çıxarış üçün heç bir qeyd mövcud deyil!");
    return;
  }

  const startTimeStr = (state.fromTime && state.fromTime !== '00:00') ? ` ${state.fromTime}` : '';
  const endTimeStr   = (state.toTime && state.toTime !== '23:59') ? ` ${state.toTime}` : '';
  const startDate = state.from ? (state.from + startTimeStr) : 'Başlanğıc';
  const endDate   = state.to   ? (state.to   + endTimeStr)   : 'Son';

  let toplamSatis = 0, toplamMaya = 0, toplamQazanc = 0, toplamEded = 0, toplamKq = 0;
  filtered.forEach(s => {
    if (s.isQaytarma) {
      toplamSatis -= s.satis;
      toplamMaya -= s.maya;
      toplamQazanc -= s.qazanc;
      if (s.isKilo) toplamKq -= s.qty; else toplamEded -= s.qty;
    } else {
      toplamSatis += s.satis;
      toplamMaya += s.maya;
      toplamQazanc += s.qazanc;
      if (s.isKilo) toplamKq += s.qty; else toplamEded += s.qty;
    }
  });

  toplamEded = Math.max(0, toplamEded);
  toplamKq   = Math.max(0, Math.round(toplamKq * 1000) / 1000);

  const sheetData = [];
  sheetData.push([`Hesabat Dövrü: ${startDate} — ${endDate}`]);
  sheetData.push([`Mağaza: ${getActiveStoreName()}`]);
  sheetData.push([`Toplam Satış: ${toplamSatis.toFixed(2)}`]);
  sheetData.push([`Toplam Maya: ${toplamMaya.toFixed(2)}`]);
  sheetData.push([`Toplam Gəlir: ${toplamQazanc.toFixed(2)}`]);
  sheetData.push([`Toplam Miqdar: ${toplamEded} ədəd / ${toplamKq % 1 === 0 ? toplamKq : toplamKq.toFixed(2)} kq`]);
  sheetData.push([]);

  sheetData.push(["Tarix", "Saat", "Məhsul", "Miqdar", "Satış", "Maya", "Gəlir", "Ödəniş", "Müştəri"]);

  filtered.forEach(s => {
    const isQ = s.isQaytarma;
    const unitLabel = s.isKilo ? 'kq' : 'əd';
    sheetData.push([
      s.tarix,
      s.saat,
      s.mal,
      isQ ? `${s.qty} ${unitLabel} (Qaytarma)` : `${s.qty} ${unitLabel}`,
      parseFloat((isQ ? -s.satis : s.satis).toFixed(2)),
      parseFloat((isQ ? -s.maya : s.maya).toFixed(2)),
      parseFloat((isQ ? -s.qazanc : s.qazanc).toFixed(2)),
      isQ ? 'Qaytarılma' : (s.nov === 'nisye' ? 'Nisyə' : 'Nağd'),
      s.musteri || ''
    ]);
  });

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  worksheet['!cols'] = [
    { wch: 11 }, // Tarix
    { wch: 7 },  // Saat
    { wch: 24 }, // Məhsul
    { wch: 8 },  // Miqdar
    { wch: 8 },  // Satış
    { wch: 8 },  // Maya
    { wch: 8 },  // Gəlir
    { wch: 10 }, // Ödəniş
    { wch: 15 }  // Müştəri
  ];

  worksheet['!pageSetup'] = {
    orientation: 'landscape',
    paperSize: 9, // A4
    fitToWidth: 1,
    fitToHeight: 0
  };

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Satış Hesabatı");
  XLSX.writeFile(workbook, `hesabat_${iso(new Date())}.xlsx`);
}

function exportToCsv() {
  const rows = sortRows(getFiltered());
  const head = ['Tarix','Saat','Kod','Odenis_novu','Musteri','Mehsul','Say','Maya','Satis_qiymeti','Qazanc','Marja_faiz'];
  const lines = [head.join(';')];
  rows.forEach(s => {
    const isQ = s.isQaytarma;
    lines.push([
      s.tarix, s.saat, s.id,
      isQ ? 'Qaytarilma' : (s.nov === 'negd' ? 'Negd' : 'Nisye'),
      s.musteri || '-',
      '"' + s.mal.replace(/"/g, '""') + '"',
      s.qty,
      (isQ ? -s.maya : s.maya).toFixed(2),
      (isQ ? -s.satis : s.satis).toFixed(2),
      (isQ ? -s.qazanc : s.qazanc).toFixed(2),
      ((s.satis > 0 ? (s.qazanc / s.satis) * 100 : 0)).toFixed(1)
    ].join(';'));
  });
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'satislar_' + iso(new Date()) + '.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

if ($('btnCsv')) {
  $('btnCsv').addEventListener('click', exportToCsv);
}

/* =====================================================================
   17) SÜRÜŞDÜRÜLƏ BİLƏN SLİDER (Ödəniş Bölgüsü & Top Məhsullar)
   ===================================================================== */
let currentSlide = 0;

function goToSlide(idx) {
  currentSlide = idx === 1 ? 1 : 0;
  const track = $('sliderTrack');
  const titleText = $('sliderTitleText');
  const dots = document.querySelectorAll('#sliderDots .s-dot');

  if (track) {
    track.style.transform = `translateX(-${currentSlide * 50}%)`;
  }

  if (titleText) {
    titleText.textContent = currentSlide === 0 
      ? 'Ödəniş Bölgüsü' 
      : (topSortMode === 'qty' ? 'Ən Çox Satılan Məhsullar' : 'Ən Qazanclı Məhsullar');
  }

  const subText = $('sliderSubtitle');
  if (subText) {
    subText.textContent = currentSlide === 0 
      ? 'Səhifə 1 / 2 • Nəğd və Nisyə payı' 
      : `Səhifə 2 / 2 • Top ${topProductsLimit} (${topSortMode === 'qty' ? 'Sayına görə' : 'Qazanca görə'})`;
  }

  dots.forEach((dot, i) => {
    dot.classList.toggle('active', i === currentSlide);
  });

  if (currentSlide === 1) {
    const box = $('topList');
    if (box) {
      box.querySelectorAll('.tp-fill').forEach(f => {
        f.style.width = (f.dataset.w || 0) + '%';
      });
    }
  }
}

function initSlider() {
  const prevBtn = $('slidePrev');
  const nextBtn = $('slideNext');
  if (prevBtn) prevBtn.addEventListener('click', () => goToSlide(0));
  if (nextBtn) nextBtn.addEventListener('click', () => goToSlide(1));

  document.querySelectorAll('#sliderDots .s-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      const idx = parseInt(dot.dataset.slide, 10) || 0;
      goToSlide(idx);
    });
  });

  const viewport = $('sliderViewport');
  if (viewport) {
    let touchStartX = 0;
    let touchStartY = 0;

    viewport.addEventListener('touchstart', e => {
      if (e.touches && e.touches[0]) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });

    viewport.addEventListener('touchend', e => {
      if (e.changedTouches && e.changedTouches[0]) {
        const deltaX = touchStartX - e.changedTouches[0].clientX;
        const deltaY = touchStartY - e.changedTouches[0].clientY;

        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 35) {
          if (deltaX > 0) {
            goToSlide(1);
          } else {
            goToSlide(0);
          }
        }
      }
    }, { passive: true });
  }
}

