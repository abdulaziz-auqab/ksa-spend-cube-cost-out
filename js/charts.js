(function (root) {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function showTooltip(evt, html) {
    var t = document.getElementById('chartTooltip');
    if (!t) return;
    t.innerHTML = html; t.classList.add('visible'); t.setAttribute('aria-hidden', 'false'); moveTooltip(evt);
  }
  function moveTooltip(evt) {
    var t = document.getElementById('chartTooltip');
    if (!t) return;
    var x = evt.clientX + 14, y = evt.clientY + 14;
    if (x + 260 > window.innerWidth) x = Math.max(8, evt.clientX - 250);
    if (y + 110 > window.innerHeight) y = Math.max(8, evt.clientY - 100);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }
  function hideTooltip() {
    var t = document.getElementById('chartTooltip');
    if (!t) return; t.classList.remove('visible'); t.setAttribute('aria-hidden', 'true');
  }
  function svgOpen(W, H, label) {
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" dir="ltr" style="min-width:' + W + 'px;width:100%;height:auto;display:block;direction:ltr;unicode-bidi:isolate;" role="img" aria-label="' + esc(label) + '">';
  }

  function renderWaterfall(container, model, lang) {
    var labels = root.SpendI18n.t(lang, 'wfLabels');
    var steps = model.waterfall;
    var maxVal = Math.max(50, model.kpis.grossSpendM * 1.12);
    var W = 680, H = 310, padL = 52, padR = 20, padT = 34, padB = 64;
    var cw = W - padL - padR, ch = H - padT - padB;
    var sw = cw / steps.length, bw = Math.min(58, sw * 0.62);
    function yPos(v) { return padT + ch - (Math.max(0, v) / maxVal) * ch; }

    var svg = [svgOpen(W, H, 'Savings Waterfall Bridge')];
    svg.push('<defs>' +
      '<linearGradient id="spSlate" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>' +
      '<linearGradient id="spTeal" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14B8A6"/><stop offset="100%" stop-color="#0F766E"/></linearGradient>' +
      '<linearGradient id="spEm" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10B981"/><stop offset="100%" stop-color="#047857"/></linearGradient>' +
    '</defs>');

    for (var g = 0; g <= 4; g++) {
      var gv = (maxVal / 4) * g, gy = yPos(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--s-border)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + Math.round(gv) + '</text>');
    }
    steps.forEach(function (st, idx) {
      var cx = padL + idx * sw + sw / 2, x = cx - bw / 2;
      var topY = yPos(Math.max(st.start, st.end)), botY = yPos(Math.min(st.start, st.end)), h = Math.max(4, botY - topY);
      var fill = st.type === 'delta' ? 'url(#spTeal)' : (st.type === 'final' ? 'url(#spEm)' : 'url(#spSlate)');
      var tc = st.type === 'delta' ? 'var(--s-brand)' : (st.type === 'final' ? 'var(--s-accent)' : 'var(--s-ink)');
      if (idx > 0) {
        var prev = steps[idx - 1], cy = yPos(prev.type === 'delta' ? prev.start : prev.end);
        svg.push('<line x1="' + (padL + (idx - 1) * sw + sw / 2 + bw / 2).toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="var(--s-border-strong)" stroke-dasharray="3,2"/>');
      }
      var lbl = labels[st.key] || st.key, valStr = (st.value < 0 ? '-' : '') + Math.abs(st.value).toFixed(1) + 'M';
      svg.push('<g class="wf-group" tabindex="0" data-label="' + esc(lbl) + '" data-val="' + valStr + '" style="cursor:pointer;">');
      svg.push('<rect class="wf-bar" x="' + x.toFixed(1) + '" y="' + topY.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="' + fill + '"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (topY - 8).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + tc + '">' + esc(valStr) + '</text>');
      var words = lbl.split(' '), l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 36) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(l1) + '</text>');
      if (l2) svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(l2) + '</text>');
      svg.push('</g>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
    container.querySelectorAll('.wf-group').forEach(function (el) {
      el.addEventListener('mouseenter', function (ev) { showTooltip(ev, '<strong>' + esc(el.getAttribute('data-label')) + '</strong><br>SAR ' + esc(el.getAttribute('data-val'))); });
      el.addEventListener('mousemove', moveTooltip); el.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderSpendTrajectory(container, model, horizonMonths) {
    var hM = horizonMonths || 12;
    var k = model.kpis;
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].slice(12 - hM);
    var wSav = [0.06, 0.14, 0.24, 0.34, 0.45, 0.56, 0.67, 0.76, 0.84, 0.91, 0.96, 1.0].slice(12 - hM);
    var wMav = [0.08, 0.17, 0.27, 0.37, 0.48, 0.58, 0.69, 0.78, 0.86, 0.92, 0.97, 1.0].slice(12 - hM);
    var ptsTot = months.map(function (m, i) { return { m: m, v: +(k.totalSavingsM * wSav[i]).toFixed(1) }; });
    var ptsMav = months.map(function (m, i) { return { m: m, v: +(k.mavSavSumM * wMav[i]).toFixed(1) }; });

    var W = 560, H = 310, padL = 46, padR = 72, padT = 30, padB = 46;
    var cw = W - padL - padR, ch = H - padT - padB;
    var maxV = Math.max(10, k.totalSavingsM * 1.18);
    function xp(i) { return padL + (months.length > 1 ? (i / (months.length - 1)) * cw : cw / 2); }
    function yp(v) { return padT + ch - (v / maxV) * ch; }

    var svg = [svgOpen(W, H, 'Cumulative Cost-Out Trajectory')];
    svg.push('<defs>' +
      '<linearGradient id="spAreaEm" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#059669" stop-opacity="0.34"/><stop offset="100%" stop-color="#059669" stop-opacity="0.03"/></linearGradient>' +
      '<linearGradient id="spAreaTl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0F766E" stop-opacity="0.28"/><stop offset="100%" stop-color="#0F766E" stop-opacity="0.02"/></linearGradient>' +
    '</defs>');
    for (var g = 0; g <= 4; g++) {
      var gv = (maxV / 4) * g, gy = yp(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--s-border)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + Math.round(gv) + '</text>');
    }
    var pT = ptsTot.map(function (p, i) { return (i === 0 ? 'M' : 'L') + xp(i).toFixed(1) + ',' + yp(p.v).toFixed(1); }).join(' ');
    var pM = ptsMav.map(function (p, i) { return (i === 0 ? 'M' : 'L') + xp(i).toFixed(1) + ',' + yp(p.v).toFixed(1); }).join(' ');
    svg.push('<path d="' + pT + ' L' + xp(ptsTot.length - 1).toFixed(1) + ',' + (padT + ch) + ' L' + xp(0).toFixed(1) + ',' + (padT + ch) + ' Z" fill="url(#spAreaEm)"/>');
    svg.push('<path d="' + pM + ' L' + xp(ptsMav.length - 1).toFixed(1) + ',' + (padT + ch) + ' L' + xp(0).toFixed(1) + ',' + (padT + ch) + ' Z" fill="url(#spAreaTl)"/>');
    svg.push('<path d="' + pT + '" fill="none" stroke="#059669" stroke-width="3" stroke-linecap="round"/>');
    svg.push('<path d="' + pM + '" fill="none" stroke="#0F766E" stroke-width="2.5" stroke-dasharray="5,3" stroke-linecap="round"/>');

    months.forEach(function (m, i) {
      var x = xp(i);
      if (i % Math.ceil(months.length / 6) === 0 || i === months.length - 1) {
        svg.push('<text x="' + x.toFixed(1) + '" y="' + (H - 16) + '" text-anchor="middle" font-size="12" fill="var(--s-muted)">' + m + '</text>');
      }
      svg.push('<circle class="spt-pt" cx="' + x.toFixed(1) + '" cy="' + yp(ptsTot[i].v).toFixed(1) + '" r="4.5" fill="#059669" stroke="#FFFFFF" stroke-width="1.5" data-m="' + m + '" data-tot="' + ptsTot[i].v + '" data-mav="' + ptsMav[i].v + '" style="cursor:pointer;"/>');
    });

    svg.push('<rect x="' + (W - padR + 6) + '" y="' + (yp(k.totalSavingsM) - 12).toFixed(1) + '" width="62" height="24" rx="12" fill="#047857"/><text x="' + (W - padR + 37) + '" y="' + (yp(k.totalSavingsM) + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF">' + k.totalSavingsM.toFixed(1) + 'M</text>');
    svg.push('<rect x="' + (W - padR + 6) + '" y="' + (yp(k.mavSavSumM) - 12).toFixed(1) + '" width="62" height="24" rx="12" fill="#0F766E"/><text x="' + (W - padR + 37) + '" y="' + (yp(k.mavSavSumM) + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF">' + k.mavSavSumM.toFixed(1) + 'M</text>');
    svg.push('<circle cx="' + (padL + 10) + '" cy="14" r="5" fill="#059669"/><text x="' + (padL + 20) + '" y="18" font-size="12" font-weight="600" fill="var(--s-ink)">Total Savings</text>');
    svg.push('<circle cx="' + (padL + 120) + '" cy="14" r="5" fill="#0F766E"/><text x="' + (padL + 130) + '" y="18" font-size="12" font-weight="600" fill="var(--s-ink)">Maverick Recovery</text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');

    container.querySelectorAll('.spt-pt').forEach(function (el) {
      el.addEventListener('mouseenter', function (ev) { showTooltip(ev, '<strong>' + esc(el.getAttribute('data-m')) + ' Run-Rate</strong><br>Total Savings: SAR ' + esc(el.getAttribute('data-tot')) + 'M<br>Maverick Capture: SAR ' + esc(el.getAttribute('data-mav')) + 'M'); });
      el.addEventListener('mousemove', moveTooltip); el.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderLcgpaGauge(container, model, lang) {
    var cur = model.kpis.baseLcgpaPct, tgt = model.kpis.simLcgpaPct;
    var W = 540, H = 310, cx = 270, cy = 165, R = 112;
    function pt(pct) {
      var a = Math.PI - (Math.max(0, Math.min(100, pct)) / 100) * Math.PI;
      return [cx + R * Math.cos(a), cy - R * Math.sin(a)];
    }
    var pCur = pt(cur), pTgt = pt(tgt);
    var svg = [svgOpen(W, H, 'LCGPA Local Content Speedometer')];
    svg.push('<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0,1 ' + (cx + R) + ',' + cy + '" fill="none" stroke="var(--s-surface-alt)" stroke-width="24" stroke-linecap="round"/>');
    svg.push('<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0,1 ' + pCur[0].toFixed(1) + ',' + pCur[1].toFixed(1) + '" fill="none" stroke="#92400E" stroke-width="24" stroke-linecap="round"/>');
    svg.push('<path d="M' + pCur[0].toFixed(1) + ',' + pCur[1].toFixed(1) + ' A' + R + ',' + R + ' 0 0,1 ' + pTgt[0].toFixed(1) + ',' + pTgt[1].toFixed(1) + '" fill="none" stroke="#0F766E" stroke-width="24" stroke-linecap="round"/>');

    svg.push('<circle cx="' + pTgt[0].toFixed(1) + '" cy="' + pTgt[1].toFixed(1) + '" r="8" fill="#047857" stroke="#FFFFFF" stroke-width="2.5"/>');
    svg.push('<text x="' + cx + '" y="' + (cy - 30) + '" text-anchor="middle" font-size="22" font-weight="700" fill="var(--s-ink)">' + cur.toFixed(1) + '% → ' + tgt.toFixed(1) + '%</text>');
    svg.push('<text x="' + cx + '" y="' + (cy - 8) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">LCGPA Local Content Shift (+SAR ' + model.kpis.localShiftM.toFixed(1) + 'M)</text>');

    // 4-Region mini bars at bottom
    (model.regions || []).slice(0, 4).forEach(function (reg, i) {
      var y = 200 + i * 26;
      var nm = lang === 'ar' ? reg.name_ar : reg.name_en;
      if (nm.length > 22) nm = nm.slice(0, 20) + '…';
      var bw = (reg.lcgpaPct / 100) * 190;
      svg.push('<text x="20" y="' + (y + 14) + '" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(nm) + '</text>');
      svg.push('<rect x="210" y="' + (y + 3) + '" width="190" height="12" rx="6" fill="var(--s-surface-alt)"/>');
      svg.push('<rect x="210" y="' + (y + 3) + '" width="' + bw.toFixed(1) + '" height="12" rx="6" fill="#0F766E"/>');
      svg.push('<text x="520" y="' + (y + 14) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + reg.lcgpaPct + '% · Mav ' + reg.maverickPct + '%</text>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderCategoryBars(container, model, lang, onSelect) {
    var cats = model.categories.slice().sort(function (a, b) { return b.spendM - a.spendM; });
    var maxS = Math.max(20, Math.max.apply(null, cats.map(function (c) { return c.spendM; })) * 1.18);
    var W = 740, rowH = 38, padL = 185, padR = 128, padT = 16;
    var H = padT + cats.length * rowH + 22, barArea = W - padL - padR;

    var svg = [svgOpen(W, H, 'Spend and Maverick by Category')];
    cats.forEach(function (c, idx) {
      var y = padT + idx * rowH, totalW = (c.spendM / maxS) * barArea, mavW = (c.maverickM / maxS) * barArea;
      var nm = lang === 'ar' ? c.name_ar : c.name_en;
      if (nm.length > 22) nm = nm.slice(0, 20) + '…';
      svg.push('<g class="cat-row" tabindex="0" data-id="' + c.id + '" style="cursor:pointer;">');
      svg.push('<text x="' + (padL - 8) + '" y="' + (y + 20) + '" text-anchor="end" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(nm) + '</text>');
      svg.push('<rect x="' + padL + '" y="' + (y + 6) + '" width="' + totalW.toFixed(1) + '" height="18" rx="4" fill="#0F766E"/>');
      svg.push('<rect x="' + (padL + totalW - mavW).toFixed(1) + '" y="' + (y + 6) + '" width="' + mavW.toFixed(1) + '" height="18" rx="4" fill="#B45309"/>');
      svg.push('<text x="' + (W - 8) + '" y="' + (y + 20) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + c.spendM.toFixed(1) + 'M (' + c.maverickPct + '% Mav)</text>');
      svg.push('</g>');
    });
    svg.push('<text x="' + padL + '" y="' + (H - 4) + '" font-size="12" font-weight="600" fill="var(--s-brand)">■ Contract Compliant   <tspan fill="var(--s-warning)">■ Maverick Spend</tspan></text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');
    container.querySelectorAll('.cat-row').forEach(function (el) { el.addEventListener('click', function () { onSelect(el.getAttribute('data-id')); }); });
  }

  function renderKraljic(container, model, lang, onSelect) {
    var W = 680, H = 330, padL = 64, padR = 26, padT = 24, padB = 46;
    var cw = W - padL - padR, ch = H - padT - padB;
    function xp(r) { return padL + (r / 100) * cw; }
    function yp(p) { return padT + ch - (p / 100) * ch; }

    var svg = [svgOpen(W, H, 'Kraljic Matrix')];
    svg.push('<rect x="' + padL + '" y="' + padT + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="var(--s-surface-accent)"/>');
    svg.push('<rect x="' + (padL + cw / 2) + '" y="' + padT + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="var(--s-surface-alt)"/>');
    svg.push('<rect x="' + padL + '" y="' + (padT + ch / 2) + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="var(--s-accent-bg)"/>');
    svg.push('<rect x="' + (padL + cw / 2) + '" y="' + (padT + ch / 2) + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="var(--s-warning-bg)"/>');

    svg.push('<line x1="' + (padL + cw / 2) + '" y1="' + padT + '" x2="' + (padL + cw / 2) + '" y2="' + (padT + ch) + '" stroke="var(--s-border-strong)" stroke-dasharray="4,3"/>');
    svg.push('<line x1="' + padL + '" y1="' + (padT + ch / 2) + '" x2="' + (padL + cw) + '" y2="' + (padT + ch / 2) + '" stroke="var(--s-border-strong)" stroke-dasharray="4,3"/>');

    svg.push('<text x="' + (padL + 10) + '" y="' + (padT + 18) + '" font-size="12" font-weight="700" fill="var(--s-brand)">LEVERAGE</text>');
    svg.push('<text x="' + (W - padR - 10) + '" y="' + (padT + 18) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">STRATEGIC</text>');
    svg.push('<text x="' + (padL + 10) + '" y="' + (padT + ch - 10) + '" font-size="12" font-weight="700" fill="var(--s-accent)">NON-CRITICAL</text>');
    svg.push('<text x="' + (W - padR - 10) + '" y="' + (padT + ch - 10) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-warning)">BOTTLENECK</text>');

    var colors = { Strategic: '#1E293B', Leverage: '#0F766E', Bottleneck: '#92400E', 'Non-Critical': '#047857' };
    model.categories.forEach(function (c) {
      var cx = xp(c.supplyRisk), cy = yp(c.profitImpact), rad = Math.max(12, Math.min(26, Math.sqrt(c.spendM) * 2.5));
      var nm = lang === 'ar' ? c.name_ar : c.name_en, col = colors[c.quadrant] || '#0F172A';
      svg.push('<g class="kr-node" tabindex="0" data-id="' + c.id + '" data-name="' + esc(nm) + '" data-spend="' + c.spendM.toFixed(1) + '" data-sav="' + c.totalSavingsM.toFixed(1) + '" style="cursor:pointer;">');
      svg.push('<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + rad.toFixed(1) + '" fill="' + col + '" fill-opacity="0.88" stroke="#FFFFFF" stroke-width="2"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF">' + c.id + '</text>');
      svg.push('</g>');
    });
    svg.push('<text x="' + (padL + cw / 2) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">Supply Risk Complexity →</text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');

    container.querySelectorAll('.kr-node').forEach(function (el) {
      el.addEventListener('click', function () { hideTooltip(); onSelect(el.getAttribute('data-id')); });
      el.addEventListener('mouseenter', function (ev) { showTooltip(ev, '<strong>' + esc(el.getAttribute('data-id')) + ' · ' + esc(el.getAttribute('data-name')) + '</strong><br>Spend: SAR ' + esc(el.getAttribute('data-spend')) + 'M<br>Savings: SAR ' + esc(el.getAttribute('data-sav')) + 'M'); });
      el.addEventListener('mousemove', moveTooltip); el.addEventListener('mouseleave', hideTooltip);
    });
  }

  root.SpendCharts = {
    renderWaterfall: renderWaterfall,
    renderSpendTrajectory: renderSpendTrajectory,
    renderLcgpaGauge: renderLcgpaGauge,
    renderCategoryBars: renderCategoryBars,
    renderKraljic: renderKraljic
  };
}(typeof self !== 'undefined' ? self : this));
