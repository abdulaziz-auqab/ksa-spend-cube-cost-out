(function (root) {
  'use strict';

  var uidSeq = 0;
  function uid(prefix) { return prefix + '_' + (++uidSeq); }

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
    if (!container) return;
    var labels = root.SpendI18n.t(lang, 'wfLabels');
    var steps = model.waterfall;
    var maxVal = Math.max(50, model.kpis.grossSpendM * 1.12);
    var W = 680, H = 310, padL = 52, padR = 20, padT = 34, padB = 64;
    var cw = W - padL - padR, ch = H - padT - padB;
    var sw = cw / steps.length, bw = Math.min(58, sw * 0.62);
    function yPos(v) { return padT + ch - (Math.max(0, v) / maxVal) * ch; }

    var idSlate = uid('spSlate'), idTeal = uid('spTeal'), idEm = uid('spEm');
    var svg = [svgOpen(W, H, lang === 'ar' ? 'شلال وفورات كفاءة الإنفاق' : 'Savings Waterfall Bridge')];
    svg.push('<defs>' +
      '<linearGradient id="' + idSlate + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--ch-slate)"/><stop offset="100%" stop-color="var(--ch-slate-deep)"/></linearGradient>' +
      '<linearGradient id="' + idTeal + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14B8A6"/><stop offset="100%" stop-color="#0F766E"/></linearGradient>' +
      '<linearGradient id="' + idEm + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10B981"/><stop offset="100%" stop-color="#047857"/></linearGradient>' +
    '</defs>');

    for (var g = 0; g <= 4; g++) {
      var gv = (maxVal / 4) * g, gy = yPos(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--s-border)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + Math.round(gv) + '</text>');
    }
    steps.forEach(function (st, idx) {
      var cx = padL + idx * sw + sw / 2, x = cx - bw / 2;
      var topY = yPos(Math.max(st.start, st.end)), botY = yPos(Math.min(st.start, st.end)), h = Math.max(4, botY - topY);
      var fill = st.type === 'delta' ? 'url(#' + idTeal + ')' : (st.type === 'final' ? 'url(#' + idEm + ')' : 'url(#' + idSlate + ')');
      var tc = st.type === 'delta' ? 'var(--s-brand)' : (st.type === 'final' ? 'var(--s-accent)' : 'var(--s-ink)');
      if (idx > 0) {
        var prev = steps[idx - 1], cy = yPos(prev.type === 'delta' ? prev.start : prev.end);
        svg.push('<line x1="' + (padL + (idx - 1) * sw + sw / 2 + bw / 2).toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="var(--s-border-strong)" stroke-dasharray="3,2"/>');
      }
      var lbl = labels[st.key] || st.key, valStr = (st.value < 0 ? '-' : '') + Math.abs(st.value).toFixed(1) + 'M';
      svg.push('<g class="wf-group" tabindex="0" data-label="' + esc(lbl) + '" data-val="' + valStr + '">');
      svg.push('<rect class="wf-bar" x="' + x.toFixed(1) + '" y="' + topY.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="' + fill + '"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (topY - 8).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + tc + '">' + esc(valStr) + '</text>');
      var words = lbl.split(' '), l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 36) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(l1) + '</text>');
      if (l2) svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(l2) + '</text>');
      svg.push('</g>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
    var sarTxt = lang === 'ar' ? 'م.ر ' : 'SAR ';
    container.querySelectorAll('.wf-group').forEach(function (el) {
      el.addEventListener('mouseenter', function (ev) { showTooltip(ev, '<strong>' + esc(el.getAttribute('data-label')) + '</strong><br>' + sarTxt + esc(el.getAttribute('data-val'))); });
      el.addEventListener('mousemove', moveTooltip); el.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderSpendTrajectory(container, model, horizonMonths, lang) {
    if (!container) return;
    var hM = horizonMonths || 12, isAr = lang === 'ar';
    var k = model.kpis;
    var monthsAll = isAr
      ? ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
      : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var months = monthsAll.slice(12 - hM);
    var wSav = [0.06, 0.14, 0.24, 0.34, 0.45, 0.56, 0.67, 0.76, 0.84, 0.91, 0.96, 1.0].slice(12 - hM);
    var wMav = [0.08, 0.17, 0.27, 0.37, 0.48, 0.58, 0.69, 0.78, 0.86, 0.92, 0.97, 1.0].slice(12 - hM);
    var ptsTot = months.map(function (m, i) { return { m: m, v: +(k.totalSavingsM * wSav[i]).toFixed(1) }; });
    var ptsMav = months.map(function (m, i) { return { m: m, v: +(k.mavSavSumM * wMav[i]).toFixed(1) }; });

    var W = 560, H = 310, padL = 46, padR = 72, padT = 30, padB = 46;
    var cw = W - padL - padR, ch = H - padT - padB;
    var maxV = Math.max(10, k.totalSavingsM * 1.18);
    function xp(i) { return padL + (months.length > 1 ? (i / (months.length - 1)) * cw : cw / 2); }
    function yp(v) { return padT + ch - (v / maxV) * ch; }

    var idAreaE = uid('spAreaEm'), idAreaT = uid('spAreaTl');
    var svg = [svgOpen(W, H, isAr ? 'المسار التراكمي للوفورات' : 'Cumulative Cost-Out Trajectory')];
    svg.push('<defs>' +
      '<linearGradient id="' + idAreaE + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#059669" stop-opacity="0.34"/><stop offset="100%" stop-color="#059669" stop-opacity="0.03"/></linearGradient>' +
      '<linearGradient id="' + idAreaT + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0F766E" stop-opacity="0.28"/><stop offset="100%" stop-color="#0F766E" stop-opacity="0.02"/></linearGradient>' +
    '</defs>');
    for (var g = 0; g <= 4; g++) {
      var gv = (maxV / 4) * g, gy = yp(gv);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--s-border)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + Math.round(gv) + '</text>');
    }
    var pT = ptsTot.map(function (p, i) { return (i === 0 ? 'M' : 'L') + xp(i).toFixed(1) + ',' + yp(p.v).toFixed(1); }).join(' ');
    var pM = ptsMav.map(function (p, i) { return (i === 0 ? 'M' : 'L') + xp(i).toFixed(1) + ',' + yp(p.v).toFixed(1); }).join(' ');
    svg.push('<path d="' + pT + ' L' + xp(ptsTot.length - 1).toFixed(1) + ',' + (padT + ch) + ' L' + xp(0).toFixed(1) + ',' + (padT + ch) + ' Z" fill="url(#' + idAreaE + ')"/>');
    svg.push('<path d="' + pM + ' L' + xp(ptsMav.length - 1).toFixed(1) + ',' + (padT + ch) + ' L' + xp(0).toFixed(1) + ',' + (padT + ch) + ' Z" fill="url(#' + idAreaT + ')"/>');
    svg.push('<path d="' + pT + '" fill="none" stroke="#059669" stroke-width="3" stroke-linecap="round"/>');
    svg.push('<path d="' + pM + '" fill="none" stroke="#0F766E" stroke-width="2.5" stroke-dasharray="5,3" stroke-linecap="round"/>');

    months.forEach(function (m, i) {
      var x = xp(i);
      if (i % Math.ceil(months.length / 6) === 0 || i === months.length - 1) {
        svg.push('<text x="' + x.toFixed(1) + '" y="' + (H - 16) + '" text-anchor="middle" font-size="12" fill="var(--s-muted)">' + esc(m) + '</text>');
      }
      svg.push('<circle class="spt-pt" cx="' + x.toFixed(1) + '" cy="' + yp(ptsTot[i].v).toFixed(1) + '" r="4.5" fill="#059669" stroke="#FFFFFF" stroke-width="1.5" data-m="' + esc(m) + '" data-tot="' + ptsTot[i].v + '" data-mav="' + ptsMav[i].v + '"/>');
    });

    var yTot = yp(k.totalSavingsM), yMav = yp(k.mavSavSumM);
    if (Math.abs(yMav - yTot) < 26) {
      yTot = Math.max(padT + 12, Math.min(yTot, yMav) - 13);
      yMav = Math.min(padT + ch - 12, yTot + 26);
    }
    svg.push('<rect x="' + (W - padR + 6) + '" y="' + (yTot - 12).toFixed(1) + '" width="62" height="24" rx="12" fill="#047857"/><text x="' + (W - padR + 37) + '" y="' + (yTot + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF">' + k.totalSavingsM.toFixed(1) + 'M</text>');
    svg.push('<rect x="' + (W - padR + 6) + '" y="' + (yMav - 12).toFixed(1) + '" width="62" height="24" rx="12" fill="#0F766E"/><text x="' + (W - padR + 37) + '" y="' + (yMav + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF">' + k.mavSavSumM.toFixed(1) + 'M</text>');
    svg.push('<circle cx="' + (padL + 10) + '" cy="14" r="5" fill="#059669"/><text x="' + (padL + 20) + '" y="18" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(isAr ? 'إجمالي الوفورات' : 'Total Savings') + '</text>');
    svg.push('<circle cx="' + (padL + 136) + '" cy="14" r="5" fill="#0F766E"/><text x="' + (padL + 146) + '" y="18" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(isAr ? 'استرداد Maverick' : 'Maverick Recovery') + '</text>');

    svg.push('<g class="xhair" style="opacity:0;pointer-events:none;">' +
      '<line class="xh-line" x1="0" y1="' + padT + '" x2="0" y2="' + (padT + ch) + '" stroke="var(--s-ink)" stroke-dasharray="4,3" stroke-opacity="0.55"/>' +
      '<circle class="xh-ct" cx="0" cy="0" r="6" fill="#059669" stroke="#FFFFFF" stroke-width="2"/>' +
      '<circle class="xh-cm" cx="0" cy="0" r="6" fill="#0F766E" stroke="#FFFFFF" stroke-width="2"/>' +
    '</g>');
    svg.push('<rect class="xh-hit" x="' + padL + '" y="' + padT + '" width="' + cw + '" height="' + ch + '" fill="transparent" style="cursor:crosshair;"/>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');

    var hit = container.querySelector('.xh-hit'), xg = container.querySelector('.xhair'), xLine = container.querySelector('.xh-line'), ct = container.querySelector('.xh-ct'), cm = container.querySelector('.xh-cm'), svgEl = container.querySelector('svg');
    if (hit && svgEl) {
      hit.addEventListener('mousemove', function (ev) {
        var r = svgEl.getBoundingClientRect();
        var mx = ((ev.clientX - r.left) / r.width) * W;
        var ratio = Math.max(0, Math.min(1, (mx - padL) / cw));
        var idx = Math.round(ratio * (months.length - 1));
        var px = xp(idx);
        xg.style.opacity = '1';
        xLine.setAttribute('x1', px.toFixed(1)); xLine.setAttribute('x2', px.toFixed(1));
        ct.setAttribute('cx', px.toFixed(1)); ct.setAttribute('cy', yp(ptsTot[idx].v).toFixed(1));
        cm.setAttribute('cx', px.toFixed(1)); cm.setAttribute('cy', yp(ptsMav[idx].v).toFixed(1));
        var hdr = isAr ? (ptsTot[idx].m + ' · التراكم الشهري') : (ptsTot[idx].m + ' Run-Rate');
        var l1 = isAr ? 'إجمالي الوفورات: ' : 'Total Savings: SAR ';
        var l2 = isAr ? 'استرداد Maverick: ' : 'Maverick Recovery: SAR ';
        showTooltip(ev, '<strong>' + esc(hdr) + '</strong><br>' + l1 + ptsTot[idx].v.toFixed(1) + 'M<br>' + l2 + ptsMav[idx].v.toFixed(1) + 'M');
      });
      hit.addEventListener('mouseleave', function () { xg.style.opacity = '0'; hideTooltip(); });
    }
    container.querySelectorAll('.spt-pt').forEach(function (el) {
      el.addEventListener('mouseenter', function (ev) {
        var hdr = isAr ? (el.getAttribute('data-m') + ' · التراكم الشهري') : (el.getAttribute('data-m') + ' Run-Rate');
        var l1 = isAr ? 'إجمالي الوفورات: ' : 'Total Savings: SAR ';
        var l2 = isAr ? 'استرداد Maverick: ' : 'Maverick Capture: SAR ';
        showTooltip(ev, '<strong>' + esc(hdr) + '</strong><br>' + l1 + esc(el.getAttribute('data-tot')) + 'M<br>' + l2 + esc(el.getAttribute('data-mav')) + 'M');
      });
      el.addEventListener('mousemove', moveTooltip); el.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderSpendSankey(container, model, lang, activeQuadrant, onSelectQuadrant) {
    if (!container) return;
    var interactive = typeof onSelectQuadrant === 'function';
    var sarUnit = lang === 'ar' ? 'م.ر ' : 'SAR ';
    var cats = model.allCategories || model.categories || [];
    var quadOrder = [
      { key: 'Leverage', en: 'Leverage', ar: 'فئات الرافعة', col: '#0F766E' },
      { key: 'Strategic', en: 'Strategic', ar: 'فئات استراتيجية', col: 'var(--ch-slate)' },
      { key: 'Bottleneck', en: 'Bottleneck', ar: 'عنق الزجاجة', col: '#92400E' },
      { key: 'Non-Critical', en: 'Non-Critical', ar: 'روتينية', col: '#047857' }
    ];
    var qData = quadOrder.map(function (qd) {
      var list = cats.filter(function (c) { return c.quadrant === qd.key; });
      var sp = 0, mav = 0, sav = 0, mavSav = 0;
      list.forEach(function (c) {
        sp += c.spendM;
        mav += c.maverickM;
        sav += c.totalSavingsM;
        mavSav += Math.min(c.maverickM, c.mavSavingsM || 0);
      });
      var comp = Math.max(0, sp - mav);
      var compSav = Math.min(comp, Math.max(0, sav - mavSav));
      return {
        key: qd.key, col: qd.col,
        label: lang === 'ar' ? qd.ar : qd.en,
        spendM: sp, compM: comp, mavM: mav, savM: sav, mavSav: mavSav, compSav: compSav
      };
    });

    var totSpend = Math.max(1, qData.reduce(function (s, q) { return s + q.spendM; }, 0));
    var totComp = qData.reduce(function (s, q) { return s + q.compM; }, 0);
    var totMav = qData.reduce(function (s, q) { return s + q.mavM; }, 0);
    var totSav = qData.reduce(function (s, q) { return s + q.savM; }, 0);
    var totNet = Math.max(0, totSpend - totSav);
    var compSavTot = qData.reduce(function (s, q) { return s + q.compSav; }, 0);
    var mavSavTot = qData.reduce(function (s, q) { return s + q.mavSav; }, 0);

    var W = 920, H = 295, lx = 175, mx = 450, rx = 725, nw = 20;
    var scale = 198 / totSpend;

    var qPos = {}, cy = 20;
    qData.forEach(function (q) {
      var bh = Math.max(20, q.spendM * scale);
      qPos[q.key] = { y: cy, h: bh, cur: cy, q: q };
      cy += bh + 16;
    });

    var midNodes = [
      { key: 'comp', label: lang === 'ar' ? 'إنفاق متوافق مع العقود' : 'Contract-Compliant Spend', val: totComp, col: '#0F766E' },
      { key: 'mav', label: lang === 'ar' ? 'شراء خارج العقود' : 'Maverick Off-Contract', val: totMav, col: '#92400E' }
    ];
    var mPos = {}, cyM = 28;
    midNodes.forEach(function (m) {
      var bh = Math.max(24, m.val * scale);
      mPos[m.key] = { y: cyM, h: bh, inCur: cyM, outCur: cyM, m: m };
      cyM += bh + 28;
    });

    var outNodes = [
      { key: 'net', label: lang === 'ar' ? 'صافي الإنفاق المحسّن' : 'Net Optimized Spend', val: totNet, col: 'var(--ch-slate)' },
      { key: 'sav', label: lang === 'ar' ? 'الوفورات القابلة للتحقيق' : 'Addressable Cost-Out', val: totSav, col: '#047857' }
    ];
    var oPos = {}, cyO = 28;
    outNodes.forEach(function (o) {
      var bh = Math.max(22, o.val * scale);
      oPos[o.key] = { y: cyO, h: bh, cur: cyO, o: o };
      cyO += bh + 28;
    });

    function ribbon(x0, y0, h0, x1, y1, h1, col, op) {
      var mx1 = x0 + (x1 - x0) * 0.45, mx2 = x1 - (x1 - x0) * 0.45;
      return '<path d="M' + x0.toFixed(1) + ',' + y0.toFixed(1) + ' C' + mx1.toFixed(1) + ',' + y0.toFixed(1) + ' ' + mx2.toFixed(1) + ',' + y1.toFixed(1) + ' ' + x1.toFixed(1) + ',' + y1.toFixed(1) +
        ' L' + x1.toFixed(1) + ',' + (y1 + h1).toFixed(1) + ' C' + mx2.toFixed(1) + ',' + (y1 + h1).toFixed(1) + ' ' + mx1.toFixed(1) + ',' + (y0 + h0).toFixed(1) + ' ' + x0.toFixed(1) + ',' + (y0 + h0).toFixed(1) + ' Z" fill="' + col + '" fill-opacity="' + op + '"/>';
    }

    var svg = [svgOpen(W, H, lang === 'ar' ? 'خريطة تدفق الإنفاق والوفورات' : 'End-to-End Spend Flow Sankey')];
    qData.forEach(function (q) {
      var qp = qPos[q.key], isDim = activeQuadrant && activeQuadrant !== 'ALL' && activeQuadrant !== q.key;
      var op = isDim ? 0.14 : 0.34;
      [['comp', q.compM], ['mav', q.mavM]].forEach(function (pair) {
        var mp = mPos[pair[0]], rh = Math.max(3, pair[1] * scale);
        svg.push(ribbon(lx + nw, qp.cur, rh, mx, mp.inCur, rh, mp.m.col, op));
        qp.cur += rh; mp.inCur += rh;
      });
    });

    [
      ['comp', 'net', totComp - compSavTot, '#0F766E'],
      ['comp', 'sav', compSavTot, '#047857'],
      ['mav', 'net', totMav - mavSavTot, '#92400E'],
      ['mav', 'sav', mavSavTot, '#047857']
    ].forEach(function (seg) {
      if (seg[2] <= 0.1) return;
      var mp = mPos[seg[0]], op = oPos[seg[1]], rh = Math.max(3, seg[2] * scale);
      svg.push(ribbon(mx + nw, mp.outCur, rh, rx, op.cur, rh, seg[3], 0.34));
      mp.outCur += rh; op.cur += rh;
    });

    qData.forEach(function (q) {
      var qp = qPos[q.key], isAct = activeQuadrant === q.key;
      var attr = interactive ? ' tabindex="0" role="button" style="cursor:pointer;"' : '';
      svg.push('<g class="sk-quad" data-q="' + q.key + '"' + attr + '>');
      svg.push('<rect x="' + lx + '" y="' + qp.y.toFixed(1) + '" width="' + nw + '" height="' + qp.h.toFixed(1) + '" rx="4" fill="' + q.col + '"' + (isAct ? ' stroke="var(--s-brand)" stroke-width="2.5"' : '') + '/>');
      svg.push('<text x="' + (lx - 10) + '" y="' + (qp.y + qp.h / 2 - 2).toFixed(1) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + esc(q.label) + '</text>');
      svg.push('<text x="' + (lx - 10) + '" y="' + (qp.y + qp.h / 2 + 14).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--s-muted)">' + esc(sarUnit) + q.spendM.toFixed(1) + 'M</text>');
      svg.push('</g>');
    });

    midNodes.forEach(function (m) {
      var mp = mPos[m.key], my = mp.y + mp.h / 2;
      svg.push('<rect x="' + mx + '" y="' + mp.y.toFixed(1) + '" width="' + nw + '" height="' + mp.h.toFixed(1) + '" rx="4" fill="' + m.col + '"/>');
      svg.push('<rect x="' + (mx + nw / 2 - 88) + '" y="' + (my - 18).toFixed(1) + '" width="176" height="36" rx="6" fill="var(--s-surface)" fill-opacity="0.94" stroke="var(--s-border-strong)"/>');
      svg.push('<text x="' + (mx + nw / 2) + '" y="' + (my - 3).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">' + esc(m.label) + '</text>');
      svg.push('<text x="' + (mx + nw / 2) + '" y="' + (my + 13).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-muted)">' + esc(sarUnit) + m.val.toFixed(1) + 'M (' + Math.round((m.val / totSpend) * 100) + '%)</text>');
    });

    outNodes.forEach(function (o) {
      var op = oPos[o.key], oy = op.y + op.h / 2;
      svg.push('<rect x="' + rx + '" y="' + op.y.toFixed(1) + '" width="' + nw + '" height="' + op.h.toFixed(1) + '" rx="4" fill="' + o.col + '"/>');
      svg.push('<text x="' + (rx + nw + 10) + '" y="' + (oy - 2).toFixed(1) + '" text-anchor="start" font-size="12" font-weight="700" fill="var(--s-ink)">' + esc(o.label) + '</text>');
      svg.push('<text x="' + (rx + nw + 10) + '" y="' + (oy + 14).toFixed(1) + '" text-anchor="start" font-size="12" font-weight="700" fill="' + (o.key === 'sav' ? 'var(--s-accent)' : 'var(--s-muted)') + '">' + esc(sarUnit) + o.val.toFixed(1) + 'M (' + Math.round((o.val / totSpend) * 100) + '%)</text>');
    });

    svg.push('</svg>');
    container.innerHTML = svg.join('');
    if (interactive) {
      container.querySelectorAll('.sk-quad').forEach(function (el) {
        el.addEventListener('click', function () { onSelectQuadrant(el.getAttribute('data-q')); });
        el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onSelectQuadrant(el.getAttribute('data-q')); } });
      });
    }
  }

  function renderLcgpaGauge(container, model, lang) {
    if (!container) return;
    var isAr = lang === 'ar';
    var cur = model.kpis.baseLcgpaPct, tgt = model.kpis.simLcgpaPct;
    var W = 540, H = 310, cx = 270, cy = 165, R = 112;
    function pt(pct) {
      var a = Math.PI - (Math.max(0, Math.min(100, pct)) / 100) * Math.PI;
      return [cx + R * Math.cos(a), cy - R * Math.sin(a)];
    }
    var pCur = pt(cur), pTgt = pt(tgt);
    var svg = [svgOpen(W, H, isAr ? 'مؤشر المحتوى المحلي LCGPA' : 'LCGPA Local Content Speedometer')];
    svg.push('<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0,1 ' + (cx + R) + ',' + cy + '" fill="none" stroke="var(--s-surface-alt)" stroke-width="24" stroke-linecap="round"/>');
    svg.push('<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0,1 ' + pCur[0].toFixed(1) + ',' + pCur[1].toFixed(1) + '" fill="none" stroke="#92400E" stroke-width="24" stroke-linecap="round"/>');
    svg.push('<path d="M' + pCur[0].toFixed(1) + ',' + pCur[1].toFixed(1) + ' A' + R + ',' + R + ' 0 0,1 ' + pTgt[0].toFixed(1) + ',' + pTgt[1].toFixed(1) + '" fill="none" stroke="#0F766E" stroke-width="24" stroke-linecap="round"/>');

    svg.push('<circle cx="' + pTgt[0].toFixed(1) + '" cy="' + pTgt[1].toFixed(1) + '" r="8" fill="#047857" stroke="#FFFFFF" stroke-width="2.5"/>');
    svg.push('<text x="' + cx + '" y="' + (cy - 30) + '" text-anchor="middle" font-size="22" font-weight="700" fill="var(--s-ink)">' + cur.toFixed(1) + '% → ' + tgt.toFixed(1) + '%</text>');
    var shiftLbl = isAr
      ? ('تحول المحتوى المحلي (+' + model.kpis.localShiftM.toFixed(1) + 'م م.ر)')
      : ('LCGPA Local Content Shift (+SAR ' + model.kpis.localShiftM.toFixed(1) + 'M)');
    svg.push('<text x="' + cx + '" y="' + (cy - 8) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--s-muted)">' + esc(shiftLbl) + '</text>');

    var mavShort = isAr ? 'خارج العقود' : 'Mav';
    (model.regions || []).slice(0, 4).forEach(function (reg, i) {
      var y = 200 + i * 26;
      var nm = isAr ? reg.name_ar : reg.name_en;
      if (nm.length > 22) nm = nm.slice(0, 20) + '…';
      var bw = (reg.lcgpaPct / 100) * 190;
      svg.push('<text x="20" y="' + (y + 14) + '" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(nm) + '</text>');
      svg.push('<rect x="210" y="' + (y + 3) + '" width="190" height="12" rx="6" fill="var(--s-surface-alt)"/>');
      svg.push('<rect x="210" y="' + (y + 3) + '" width="' + bw.toFixed(1) + '" height="12" rx="6" fill="#0F766E"/>');
      svg.push('<text x="520" y="' + (y + 14) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + reg.lcgpaPct + '% · ' + mavShort + ' ' + reg.maverickPct + '%</text>');
    });
    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderCategoryBars(container, model, lang, onSelect) {
    if (!container) return;
    var interactive = typeof onSelect === 'function';
    var isAr = lang === 'ar';
    var cats = model.categories.slice().sort(function (a, b) { return b.spendM - a.spendM; });
    var maxS = Math.max(20, Math.max.apply(null, cats.map(function (c) { return c.spendM; }).concat([20])) * 1.18);
    var W = 740, rowH = 38, padL = 185, padR = 136, padT = 16;
    var H = padT + Math.max(1, cats.length) * rowH + 26, barArea = W - padL - padR;

    var svg = [svgOpen(W, H, isAr ? 'توزيع الإنفاق والشراء خارج العقود حسب الفئة' : 'Spend and Maverick by Category')];
    var mavTag = isAr ? 'خارج العقود' : 'Mav';
    cats.forEach(function (c, idx) {
      var y = padT + idx * rowH, totalW = (c.spendM / maxS) * barArea, mavW = (c.maverickM / maxS) * barArea;
      var nm = isAr ? c.name_ar : c.name_en;
      if (nm.length > 22) nm = nm.slice(0, 20) + '…';
      var attr = interactive ? ' tabindex="0" role="button" style="cursor:pointer;"' : '';
      svg.push('<g class="cat-row" data-id="' + c.id + '"' + attr + '>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (y + 20) + '" text-anchor="end" font-size="12" font-weight="600" fill="var(--s-ink)">' + esc(nm) + '</text>');
      svg.push('<rect x="' + padL + '" y="' + (y + 6) + '" width="' + totalW.toFixed(1) + '" height="18" rx="4" fill="#0F766E"/>');
      svg.push('<rect x="' + (padL + totalW - mavW).toFixed(1) + '" y="' + (y + 6) + '" width="' + mavW.toFixed(1) + '" height="18" rx="4" fill="#B45309"/>');
      svg.push('<text x="' + (W - 8) + '" y="' + (y + 20) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + c.spendM.toFixed(1) + 'M (' + c.maverickPct + '% ' + mavTag + ')</text>');
      svg.push('</g>');
    });
    var leg1 = isAr ? '■ متوافق مع العقود   ' : '■ Contract Compliant   ';
    var leg2 = isAr ? '■ شراء خارج العقود' : '■ Maverick Spend';
    svg.push('<text x="' + padL + '" y="' + (H - 6) + '" font-size="12" font-weight="600" fill="var(--s-brand)">' + esc(leg1) + '<tspan fill="var(--s-warning)">' + esc(leg2) + '</tspan></text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');
    if (interactive) {
      container.querySelectorAll('.cat-row').forEach(function (el) {
        el.addEventListener('click', function () { onSelect(el.getAttribute('data-id')); });
        el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onSelect(el.getAttribute('data-id')); } });
      });
    }
  }

  function renderKraljic(container, model, lang, onSelect) {
    if (!container) return;
    var interactive = typeof onSelect === 'function';
    var isAr = lang === 'ar';
    var W = 680, H = 330, padL = 64, padR = 26, padT = 24, padB = 46;
    var cw = W - padL - padR, ch = H - padT - padB;
    function xp(r) { return padL + (r / 100) * cw; }
    function yp(p) { return padT + ch - (p / 100) * ch; }

    var svg = [svgOpen(W, H, isAr ? 'مصفوفة كراليك' : 'Kraljic Matrix')];
    svg.push('<rect x="' + padL + '" y="' + padT + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="var(--s-surface-accent)"/>');
    svg.push('<rect x="' + (padL + cw / 2) + '" y="' + padT + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="var(--s-surface-alt)"/>');
    svg.push('<rect x="' + padL + '" y="' + (padT + ch / 2) + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="var(--s-accent-bg)"/>');
    svg.push('<rect x="' + (padL + cw / 2) + '" y="' + (padT + ch / 2) + '" width="' + (cw / 2) + '" height="' + (ch / 2) + '" fill="var(--s-warning-bg)"/>');

    svg.push('<line x1="' + (padL + cw / 2) + '" y1="' + padT + '" x2="' + (padL + cw / 2) + '" y2="' + (padT + ch) + '" stroke="var(--s-border-strong)" stroke-dasharray="4,3"/>');
    svg.push('<line x1="' + padL + '" y1="' + (padT + ch / 2) + '" x2="' + (padL + cw) + '" y2="' + (padT + ch / 2) + '" stroke="var(--s-border-strong)" stroke-dasharray="4,3"/>');

    svg.push('<text x="' + (padL + 10) + '" y="' + (padT + 18) + '" font-size="12" font-weight="700" fill="var(--s-brand)">' + esc(isAr ? 'فئات الرافعة' : 'LEVERAGE') + '</text>');
    svg.push('<text x="' + (W - padR - 10) + '" y="' + (padT + 18) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-ink)">' + esc(isAr ? 'استراتيجية' : 'STRATEGIC') + '</text>');
    svg.push('<text x="' + (padL + 10) + '" y="' + (padT + ch - 10) + '" font-size="12" font-weight="700" fill="var(--s-accent)">' + esc(isAr ? 'روتينية' : 'NON-CRITICAL') + '</text>');
    svg.push('<text x="' + (W - padR - 10) + '" y="' + (padT + ch - 10) + '" text-anchor="end" font-size="12" font-weight="700" fill="var(--s-warning)">' + esc(isAr ? 'عنق الزجاجة' : 'BOTTLENECK') + '</text>');

    var colors = { Strategic: 'var(--ch-slate)', Leverage: '#0F766E', Bottleneck: '#92400E', 'Non-Critical': '#047857' };
    model.categories.forEach(function (c) {
      var cx = xp(c.supplyRisk), cy = yp(c.profitImpact), rad = Math.max(12, Math.min(26, Math.sqrt(c.spendM) * 2.5));
      var nm = isAr ? c.name_ar : c.name_en, col = colors[c.quadrant] || 'var(--ch-slate)';
      var attr = interactive ? ' tabindex="0" role="button" style="cursor:pointer;"' : '';
      svg.push('<g class="kr-node" data-id="' + c.id + '" data-name="' + esc(nm) + '" data-spend="' + c.spendM.toFixed(1) + '" data-sav="' + c.totalSavingsM.toFixed(1) + '"' + attr + '>');
      svg.push('<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + rad.toFixed(1) + '" fill="' + col + '" fill-opacity="0.88" stroke="#FFFFFF" stroke-width="2"/>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF">' + c.id + '</text>');
      svg.push('</g>');
    });
    svg.push('<text x="' + (padL + cw / 2) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--s-ink)">' + esc(isAr ? 'تعقيد مخاطر التوريد ←' : 'Supply Risk Complexity →') + '</text>');
    svg.push('</svg>');
    container.innerHTML = svg.join('');

    container.querySelectorAll('.kr-node').forEach(function (el) {
      if (interactive) {
        el.addEventListener('click', function () { hideTooltip(); onSelect(el.getAttribute('data-id')); });
        el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); hideTooltip(); onSelect(el.getAttribute('data-id')); } });
      }
      var lSp = isAr ? 'الإنفاق: ' : 'Spend: SAR ';
      var lSv = isAr ? 'الوفورات: ' : 'Savings: SAR ';
      el.addEventListener('mouseenter', function (ev) { showTooltip(ev, '<strong>' + esc(el.getAttribute('data-id')) + ' · ' + esc(el.getAttribute('data-name')) + '</strong><br>' + lSp + esc(el.getAttribute('data-spend')) + 'M<br>' + lSv + esc(el.getAttribute('data-sav')) + 'M'); });
      el.addEventListener('mousemove', moveTooltip); el.addEventListener('mouseleave', hideTooltip);
    });
  }

  root.SpendCharts = {
    renderWaterfall: renderWaterfall,
    renderSpendTrajectory: renderSpendTrajectory,
    renderLcgpaGauge: renderLcgpaGauge,
    renderCategoryBars: renderCategoryBars,
    renderKraljic: renderKraljic,
    renderSpendSankey: renderSpendSankey
  };
}(typeof self !== 'undefined' ? self : this));
