(function (root) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showTooltip(evt, htmlContent) {
    var tip = document.getElementById('chartTooltip');
    if (!tip) return;
    tip.innerHTML = htmlContent;
    tip.classList.add('visible');
    tip.setAttribute('aria-hidden', 'false');
    moveTooltip(evt);
  }

  function moveTooltip(evt) {
    var tip = document.getElementById('chartTooltip');
    if (!tip) return;
    var x = evt.clientX + 14;
    var y = evt.clientY + 14;
    if (x + 270 > window.innerWidth) x = Math.max(8, evt.clientX - 260);
    if (y + 110 > window.innerHeight) y = Math.max(8, evt.clientY - 100);
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  function hideTooltip() {
    var tip = document.getElementById('chartTooltip');
    if (!tip) return;
    tip.classList.remove('visible');
    tip.setAttribute('aria-hidden', 'true');
  }

  function renderWaterfall(container, model, lang) {
    var labels = root.SpendI18n.t(lang, 'wfLabels');
    var steps = model.waterfall;
    var gross = Math.max(10, model.kpis.grossSpendM || 500);
    var maxVal = gross * 1.12;

    var W = 720, H = 310;
    var padL = 52, padR = 20, padT = 32, padB = 64;
    var cw = W - padL - padR, ch = H - padT - padB;
    var sw = cw / steps.length;
    var bw = Math.min(66, sw * 0.62);

    function yPos(v) { return padT + ch - (Math.max(0, v) / maxVal) * ch; }

    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" dir="ltr" style="direction:ltr;unicode-bidi:isolate;" role="img" aria-label="Savings Waterfall Bridge">'];
    for (var g = 0; g <= 4; g++) {
      var gv = (maxVal / 4) * g;
      var gy = yPos(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="#E2E8F0" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#64748B">' + Math.round(gv) + '</text>');
    }

    steps.forEach(function (st, idx) {
      var cx = padL + idx * sw + sw / 2;
      var x = cx - bw / 2;
      var topY = yPos(Math.max(st.start, st.end));
      var botY = yPos(Math.min(st.start, st.end));
      var h = Math.max(3, botY - topY);

      var fill = '#0F172A';
      if (st.type === 'delta') fill = '#059669';
      else if (st.type === 'final') fill = '#0F766E';

      if (idx > 0) {
        var prev = steps[idx - 1];
        var prevEnd = prev.type === 'delta' ? prev.start : prev.end;
        var cy = yPos(prevEnd);
        var prevX = padL + (idx - 1) * sw + sw / 2 + bw / 2;
        svg.push('<line x1="' + prevX.toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="#94A3B8" stroke-dasharray="3,2"/>');
      }

      var lbl = labels[st.key] || st.key;
      var pct = ((Math.abs(st.value) / gross) * 100).toFixed(1);
      svg.push('<g class="wf-group" tabindex="0" data-label="' + esc(lbl) + '" data-val="' + st.value.toFixed(1) + '" data-pct="' + pct + '" style="cursor:pointer;">');
      svg.push('<rect class="wf-bar" x="' + x.toFixed(1) + '" y="' + topY.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="4" fill="' + fill + '"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (topY - 7).toFixed(1) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="' + fill + '">' + st.value.toFixed(1) + 'M</text>');

      var words = lbl.split(' ');
      var l1 = words.slice(0, Math.ceil(words.length / 2)).join(' ');
      var l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 36) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">' + esc(l1) + '</text>');
      if (l2) svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">' + esc(l2) + '</text>');
      svg.push('</g>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');

    container.querySelectorAll('.wf-group').forEach(function (el) {
      el.addEventListener('mouseenter', function (ev) {
        showTooltip(ev, '<strong>' + esc(el.getAttribute('data-label')) + '</strong><br>SAR ' + esc(el.getAttribute('data-val')) + 'M (' + esc(el.getAttribute('data-pct')) + '% of gross)');
      });
      el.addEventListener('mousemove', moveTooltip);
      el.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderCategoryBars(container, model, lang, onSelectCat) {
    var cats = model.categories.slice().sort(function (a, b) { return b.spendM - a.spendM; });
    var maxSp = Math.max(20, cats.length ? cats[0].spendM : 120);
    var W = 560, rowH = 38, padL = 165, padR = 110, padT = 10;
    var H = padT + cats.length * rowH + 22;
    var barArea = W - padL - padR;

    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" dir="ltr" style="direction:ltr;unicode-bidi:isolate;" role="img" aria-label="Category Spend & Maverick">'];
    cats.forEach(function (c, idx) {
      var y = padT + idx * rowH;
      var wAll = Math.max(6, (c.spendM / maxSp) * barArea);
      var wMav = Math.max(3, (c.maverickM / maxSp) * barArea);
      var nm = (lang === 'ar' ? c.name_ar : c.name_en);
      if (nm.length > 24) nm = nm.slice(0, 22) + '…';

      svg.push('<g class="cat-bar-row" tabindex="0" data-id="' + c.id + '" style="cursor:pointer;">');
      svg.push('<text x="' + (padL - 8) + '" y="' + (y + 20) + '" text-anchor="end" font-size="11" font-weight="600" fill="#0F172A">' + esc(nm) + '</text>');
      svg.push('<rect x="' + padL + '" y="' + (y + 6) + '" width="' + barArea + '" height="18" rx="4" fill="#F1F5F9"/>');
      svg.push('<rect x="' + padL + '" y="' + (y + 6) + '" width="' + wAll.toFixed(1) + '" height="18" rx="4" fill="#0F766E"/>');
      svg.push('<rect x="' + padL + '" y="' + (y + 6) + '" width="' + wMav.toFixed(1) + '" height="18" rx="4" fill="#C2410C"/>');
      svg.push('<text x="' + (W - 6) + '" y="' + (y + 19) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="#334155">' + c.spendM.toFixed(1) + 'M (' + c.maverickPct + '%)</text>');
      svg.push('</g>');
    });
    svg.push('<rect x="' + padL + '" y="' + (H - 14) + '" width="10" height="10" rx="2" fill="#0F766E"/><text x="' + (padL + 15) + '" y="' + (H - 5) + '" font-size="10" fill="#475569">Contracted</text>');
    svg.push('<rect x="' + (padL + 90) + '" y="' + (H - 14) + '" width="10" height="10" rx="2" fill="#C2410C"/><text x="' + (padL + 105) + '" y="' + (H - 5) + '" font-size="10" fill="#475569">Maverick Off-Contract</text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');

    container.querySelectorAll('.cat-bar-row').forEach(function (el) {
      el.addEventListener('click', function () { onSelectCat(el.getAttribute('data-id')); });
    });
  }

  function renderKraljic(container, model, lang, onSelectCat) {
    var W = 760, H = 410;
    var padL = 56, padR = 26, padT = 26, padB = 46;
    var cw = W - padL - padR, ch = H - padT - padB;
    var midX = padL + cw / 2, midY = padT + ch / 2;

    var quadColors = {
      Strategic: '#0F172A',
      Bottleneck: '#C2410C',
      Leverage: '#0F766E',
      'Non-Critical': '#64748B'
    };

    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" dir="ltr" style="direction:ltr;unicode-bidi:isolate;" role="img" aria-label="Kraljic 2x2 Matrix">'];
    // 4 quadrant fills
    svg.push('<rect x="' + padL + '" y="' + padT + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="#F0FDFA" stroke="#CBD5E1"/>');
    svg.push('<rect x="' + midX + '" y="' + padT + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="#EFF6FF" stroke="#CBD5E1"/>');
    svg.push('<rect x="' + padL + '" y="' + midY + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="#F8FAFC" stroke="#CBD5E1"/>');
    svg.push('<rect x="' + midX + '" y="' + midY + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="#FFF7ED" stroke="#CBD5E1"/>');

    svg.push('<text x="' + (padL + 12) + '" y="' + (padT + 20) + '" font-size="12" font-weight="700" fill="#0F766E">LEVERAGE (Re-tender &amp; Bundle)</text>');
    svg.push('<text x="' + (W - padR - 12) + '" y="' + (padT + 20) + '" text-anchor="end" font-size="12" font-weight="700" fill="#0F172A">STRATEGIC (Partner &amp; SLA)</text>');
    svg.push('<text x="' + (padL + 12) + '" y="' + (H - padB - 10) + '" font-size="12" font-weight="700" fill="#64748B">NON-CRITICAL (Automate Tail)</text>');
    svg.push('<text x="' + (W - padR - 12) + '" y="' + (H - padB - 10) + '" text-anchor="end" font-size="12" font-weight="700" fill="#C2410C">BOTTLENECK (Dual-Source)</text>');

    model.categories.forEach(function (c) {
      var x = padL + (c.supplyRisk / 100) * cw;
      var y = padT + ch - (c.profitImpact / 100) * ch;
      var r = Math.max(14, Math.sqrt(c.spendM) * 3.1);
      var col = quadColors[c.quadrant] || '#0F766E';
      var nm = lang === 'ar' ? c.name_ar : c.name_en;

      svg.push('<g class="kral-node" tabindex="0" data-id="' + c.id + '" data-name="' + esc(nm) + '" data-spend="' + c.spendM.toFixed(1) + '" data-sav="' + c.totalSavingsM.toFixed(1) + '" data-quad="' + c.quadrant + '" style="cursor:pointer;">');
      svg.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + col + '" fill-opacity="0.86" stroke="#FFFFFF" stroke-width="2"/>');
      svg.push('<text x="' + x.toFixed(1) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFFFFF">' + c.id.replace('CAT-', 'C') + '</text>');
      svg.push('<text x="' + x.toFixed(1) + '" y="' + (y + r + 13).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="600" fill="#0F172A">' + c.spendM.toFixed(0) + 'M</text>');
      svg.push('</g>');
    });

    svg.push('<text x="' + midX + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="#334155">Supply Market Risk (0–100) →</text>');
    svg.push('<text x="16" y="' + midY + '" transform="rotate(-90 16 ' + midY + ')" text-anchor="middle" font-size="11.5" font-weight="700" fill="#334155">Profit &amp; Cost Impact (0–100) →</text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');

    container.querySelectorAll('.kral-node').forEach(function (el) {
      el.addEventListener('click', function () {
        hideTooltip();
        onSelectCat(el.getAttribute('data-id'));
      });
      el.addEventListener('mouseenter', function (ev) {
        showTooltip(ev, '<strong>' + esc(el.getAttribute('data-id')) + ' · ' + esc(el.getAttribute('data-quad')) + '</strong><br>' + esc(el.getAttribute('data-name')) + '<br>Spend: SAR ' + esc(el.getAttribute('data-spend')) + 'M · Savings: SAR ' + esc(el.getAttribute('data-sav')) + 'M');
      });
      el.addEventListener('mousemove', moveTooltip);
      el.addEventListener('mouseleave', hideTooltip);
    });
  }

  root.SpendCharts = {
    renderWaterfall: renderWaterfall,
    renderCategoryBars: renderCategoryBars,
    renderKraljic: renderKraljic
  };
}(typeof self !== 'undefined' ? self : this));
