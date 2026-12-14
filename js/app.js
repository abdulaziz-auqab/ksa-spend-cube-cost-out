(function (root) {
  'use strict';

  var data = root.SPEND_DATA;
  var Engine = root.SpendEngine;
  var I18n = root.SpendI18n;
  var Charts = root.SpendCharts;

  var savedTheme = 'light';
  try { savedTheme = localStorage.getItem('spend_theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch (e) {}

  var state = {
    lang: 'en',
    theme: savedTheme,
    horizonMonths: 12,
    tab: 'overview',
    filters: { quadrant: 'ALL', wave: 'ALL', search: '' },
    sim: { maverickCapturePct: 65, tailConsolidationPct: 60, priceHarmonizationPct: 65, lcgpaTargetPct: 65 }
  };

  var earthHero = null, presentIdx = 0;
  var activeKpiTweens = [], lastEventsSig = '';
  var CORRIDORS = [
    { from: [21.4858, 39.1925], to: [24.0895, 38.0618], col: '#2DD4BF', dash: '', w: 2.2 },
    { from: [24.0895, 38.0618], to: [24.7136, 46.6753], col: '#2DD4BF', dash: '', w: 2.2 },
    { from: [26.4207, 50.0888], to: [27.0174, 49.6583], col: '#34D399', dash: '', w: 2.2 },
    { from: [27.0174, 49.6583], to: [24.7136, 46.6753], col: '#34D399', dash: '', w: 2.2 },
    { from: [24.7136, 46.6753], to: [26.3260, 43.9750], col: '#FBBF24', dash: '5,4', w: 1.7 },
    { from: [24.7136, 46.6753], to: [28.3835, 36.5662], col: '#FBBF24', dash: '5,4', w: 1.7 },
    { from: [24.7136, 46.6753], to: [18.2164, 42.5053], col: '#FBBF24', dash: '5,4', w: 1.7 }
  ];
  var SPEND_HUBS = [
    { id: 'HUB-RYD', city: 'الرياض', name_en: 'Riyadh HQ Hub', name_ar: 'الرياض (المقر الرئيسي)', regId: 'REG-RYD' },
    { id: 'HUB-DMM', city: 'الدمام', name_en: 'Dammam Logistics Hub', name_ar: 'الدمام (المركز اللوجستي)', regId: 'REG-EST' },
    { id: 'HUB-JUB', city: 'الجبيل', name_en: 'Jubail Industrial', name_ar: 'الجبيل الصناعية', regId: 'REG-EST' },
    { id: 'HUB-JED', city: 'جدة', name_en: 'Jeddah Red Sea Port', name_ar: 'جدة (ميناء البحر الأحمر)', regId: 'REG-WST' },
    { id: 'HUB-YNB', city: 'ينبع', name_en: 'Yanbu Industrial Hub', name_ar: 'ينبع الصناعية', regId: 'REG-WST' },
    { id: 'HUB-QAS', city: 'بريدة', name_en: 'Qassim Central Depot', name_ar: 'القصيم (بريدة)', regId: 'REG-NRD' },
    { id: 'HUB-TBK', city: 'تبوك', name_en: 'Tabuk North Corridor', name_ar: 'تبوك (الممر الشمالي)', regId: 'REG-NRD' },
    { id: 'HUB-ABH', city: 'أبها', name_en: 'Abha South Ops', name_ar: 'أبها (عمليات الجنوب)', regId: 'REG-NRD' }
  ];

  function t(k) { return I18n.t(state.lang, k); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function field(obj, base) { return obj[base + '_' + state.lang] || obj[base + '_en'] || ''; }

  function quadLabel(q) {
    if (q === 'Strategic') return t('quadStrategic');
    if (q === 'Leverage') return t('quadLeverage');
    if (q === 'Bottleneck') return t('quadBottleneck');
    if (q === 'Non-Critical') return t('quadNonCritical');
    return q;
  }
  function waveLabel(w) {
    if (w === 'Wave 1') return t('wave1');
    if (w === 'Wave 2') return t('wave2');
    if (w === 'Wave 3') return t('wave3');
    return w;
  }

  function applyTheme(th) {
    state.theme = th;
    document.documentElement.setAttribute('data-theme', th);
    try { localStorage.setItem('spend_theme', th); } catch (e) {}
    var btn = document.getElementById('btnThemeToggle');
    if (btn) btn.textContent = th === 'dark' ? t('themeLight') : t('themeDark');
  }

  function drawSupplyArcs(proj, w, h) {
    var svg = document.getElementById('supplyArcsSvg');
    if (!svg || !proj) return;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    var out = ['<defs><filter id="spGlow"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'];
    CORRIDORS.forEach(function (c) {
      var a = proj(c.from[0], c.from[1]), b = proj(c.to[0], c.to[1]);
      if (!a || !b || a.z < 0.08 || b.z < 0.08) return;
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - Math.hypot(b.x - a.x, b.y - a.y) * 0.22;
      var dash = c.dash ? ' stroke-dasharray="' + c.dash + '"' : '';
      out.push('<path d="M' + a.x.toFixed(1) + ',' + a.y.toFixed(1) + ' Q' + mx.toFixed(1) + ',' + my.toFixed(1) + ' ' + b.x.toFixed(1) + ',' + b.y.toFixed(1) + '" fill="none" stroke="' + c.col + '" stroke-width="' + c.w + '" stroke-opacity="0.82"' + dash + ' filter="url(#spGlow)"/>');
    });
    svg.innerHTML = out.join('');
  }

  function flyHorizon(dur) {
    if (!earthHero) return;
    earthHero.fly(function (w, h) {
      return { lat: 24.1, lon: 44.6, r: Math.max(w, h) * 0.50, cx: w * 0.50, cy: h * 0.44 };
    }, dur || 0);
  }

  function flyKsaZoom(dur) {
    if (!earthHero) return;
    earthHero.fly(function (w, h) {
      return { lat: 23.2, lon: 44.7, r: Math.max(w, h) * 0.60, cx: w * 0.50, cy: h * 0.47 };
    }, dur || 0);
  }

  function buildHubEvents(model) {
    var regMap = {};
    (model.regions || []).forEach(function (r) { regMap[r.id] = r; });
    var isAr = state.lang === 'ar';
    return SPEND_HUBS.map(function (h) {
      var r = regMap[h.regId] || { spendM: 0, maverickPct: 0, lcgpaPct: 54 };
      return {
        id: h.id, city: h.city, regId: h.regId,
        title: (isAr ? h.name_ar : h.name_en),
        sub: isAr
          ? (r.spendM.toFixed(0) + 'م م.ر · خارج العقود ' + r.maverickPct + '% · محلي ' + r.lcgpaPct + '%')
          : ('SAR ' + r.spendM.toFixed(0) + 'M · Mav ' + r.maverickPct + '% · LCGPA ' + r.lcgpaPct + '%')
      };
    });
  }

  function eventsSignature(evs) {
    return evs.map(function (e) { return e.id + ':' + e.title + ':' + e.sub; }).join('|');
  }

  function initGlobe(model) {
    var host = document.getElementById('earthGlobe');
    if (!host || !root.EarthHero) return;
    var evs = buildHubEvents(model);
    lastEventsSig = eventsSignature(evs);
    earthHero = root.EarthHero.create(host, {
      assets: 'assets/earth/',
      view: 'header', mode: 'night', border: true, cities: 'major',
      labels: true, drag: true, wheel: false, intro: 'subtle', pulse: true,
      poster: 'assets/hero-spend-supply.jpg',
      events: evs,
      onProject: drawSupplyArcs,
      onEvent: function (ev) {
        if (!ev) return;
        if (earthHero) { earthHero.go(ev.city); earthHero.select(ev.id); }
        openRegionDrawer(ev.regId || 'REG-RYD', ev);
      }
    });
    if (!earthHero || !earthHero.ok) { earthHero = null; return; }
    flyHorizon(0);
  }

  function sparkSvg(vals, strokeCol) {
    var w = 140, h = 26, maxV = Math.max.apply(null, vals) || 1, minV = Math.min.apply(null, vals), span = Math.max(0.1, maxV - minV);
    var d = vals.map(function (v, idx) {
      var x = (idx / Math.max(1, vals.length - 1)) * (w - 4) + 2;
      var y = h - 3 - ((v - minV) / span) * (h - 6);
      return (idx === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    return '<svg class="kpi-spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><path d="' + d + ' L' + (w - 2) + ',' + (h - 2) + ' L2,' + (h - 2) + ' Z" fill="' + strokeCol + '" fill-opacity="0.14"/><path d="' + d + '" fill="none" stroke="' + strokeCol + '" stroke-width="2" stroke-linecap="round"/></svg>';
  }

  function populateSelects() {
    var qSel = document.getElementById('filterQuadrant'), qp = state.filters.quadrant;
    qSel.innerHTML = '<option value="ALL">' + esc(t('allQuadrants')) + '</option>' + ['Strategic', 'Leverage', 'Bottleneck', 'Non-Critical'].map(function (q) { return '<option value="' + q + '">' + esc(quadLabel(q)) + '</option>'; }).join('');
    qSel.value = qp;
    var wSel = document.getElementById('filterWave'), wp = state.filters.wave;
    wSel.innerHTML = '<option value="ALL">' + esc(t('allWaves')) + '</option>' + ['Wave 1', 'Wave 2', 'Wave 3'].map(function (w) { return '<option value="' + w + '">' + esc(waveLabel(w)) + '</option>'; }).join('');
    wSel.value = wp;
  }

  function applyTranslations() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('appTitle').textContent = field(data.meta, 'title');
    document.getElementById('appSubtitle').textContent = field(data.meta, 'subtitle');
    document.getElementById('syntheticBadge').textContent = t('syntheticBadge');
    document.getElementById('btnLangToggle').textContent = t('btnLang');
    document.getElementById('btnThemeToggle').textContent = state.theme === 'dark' ? t('themeLight') : t('themeDark');
    document.getElementById('trustUpdated').textContent = state.lang === 'ar' ? 'آخر تحديث: 2026-12-13' : 'Last updated: 2026-12-13';
    document.getElementById('trustSource').textContent = state.lang === 'ar' ? 'المصدر: بيانات محاكاة استرشادية (10,000 أمر شراء · 185 مورداً)' : 'Source: Illustrative / Synthetic KSA Dataset (10,000 POs · 185 Suppliers)';
    document.getElementById('trustCadence').textContent = state.lang === 'ar' ? 'الدورية: مراجعة ربع سنوية · مؤشر LCGPA' : 'Cadence: Quarterly Category SteerCo · LCGPA Benchmark';
    document.getElementById('btnExportCsv').textContent = state.lang === 'ar' ? 'تنزيل CSV' : 'Download CSV';
    document.getElementById('footerDisclaimer').textContent = field(data.meta, 'disclaimer');
    document.getElementById('filterSearch').placeholder = state.lang === 'ar' ? 'ابحث مثل Fleet أو MRO...' : 'Search Fleet, Cloud, MRO...';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n'));
      if (typeof v === 'string') el.textContent = v;
    });
    populateSelects();
  }

  function killKpiTweens() {
    while (activeKpiTweens.length) {
      var tw = activeKpiTweens.pop();
      if (tw && tw.kill) tw.kill();
    }
  }

  function renderKpis(model, animate) {
    killKpiTweens();
    var k = model.kpis, sarUnit = t('unitSar'), fyPeriod = t('kpiPeriodFy');
    var cards = [
      { label: t('kpiGrossSpend'), unit: sarUnit, num: k.grossSpendM.toFixed(1) + 'M', cls: '', sub: t('kpiGrossSub'), right: k.poCount.toLocaleString('en-US') + ' ' + t('unitPos'), sp: [420, 445, 468, 482, 491, k.grossSpendM], col: '#64748B' },
      { label: t('kpiMaverick'), unit: sarUnit, num: k.maverickM.toFixed(1) + 'M', cls: 'copper', sub: t('kpiMaverickSub'), right: k.maverickPct + '%', sp: [185, 178, 172, 168, 164, k.maverickM], col: '#92400E' },
      { label: t('kpiSavings'), unit: sarUnit, num: k.totalSavingsM.toFixed(1) + 'M', cls: 'emerald', sub: t('kpiSavingsSub'), right: k.savingsPct + '%', sp: [6, 13, 21, 29, 36, k.totalSavingsM], col: '#047857' },
      { label: t('kpiTail'), unit: sarUnit, num: k.tailM.toFixed(1) + 'M', cls: '', sub: t('kpiTailSub'), right: data.meta.tailVendorCount + ' ' + t('unitVnd'), sp: [82, 79, 77, 75, 73, k.tailM], col: '#0F766E' },
      { label: t('kpiLcgpa'), unit: '%', num: String(k.simLcgpaPct), cls: 'teal', sub: t('kpiLcgpaSub'), right: k.baseLcgpaPct + '% → ' + k.simLcgpaPct + '%', sp: [k.baseLcgpaPct, 55, 58, 61, 63, k.simLcgpaPct], col: '#0F766E' }
    ];
    document.getElementById('kpiGrid').innerHTML = cards.map(function (c) {
      return '<article class="kpi-card"><div class="kpi-top"><span class="kpi-label">' + esc(c.label) + '</span><span class="kpi-period">' + esc(fyPeriod) + '</span></div><div class="kpi-val-row"><span class="kpi-unit">' + esc(c.unit) + '</span><span class="kpi-num num ' + c.cls + '">' + esc(c.num) + '</span></div>' + sparkSvg(c.sp, c.col) + '<div class="kpi-sub"><span>' + esc(c.sub) + '</span><strong class="num">' + esc(c.right) + '</strong></div></article>';
    }).join('');

    if (animate && root.gsap && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      document.querySelectorAll('#kpiGrid .kpi-num').forEach(function (el) {
        var txt = el.textContent || '', m = txt.match(/([\d.]+)/);
        if (!m) return;
        var tgt = parseFloat(m[1]), obj = { v: tgt * 0.7 };
        activeKpiTweens.push(root.gsap.to(obj, { v: tgt, duration: 0.45, ease: 'power2.out', onUpdate: function () { el.textContent = txt.replace(m[1], obj.v.toFixed(txt.indexOf('.') >= 0 ? 1 : 0)); } }));
      });
    }
  }

  function renderOverviewTable(model) {
    var rows = model.categories.slice().sort(function (a, b) { return b.totalSavingsM - a.totalSavingsM; });
    var maxSav = Math.max(1, rows.length ? rows[0].totalSavingsM : 1);
    var body = rows.length
      ? rows.map(function (c) {
          var qCls = c.quadrant === 'Strategic' ? 'badge-slate' : (c.quadrant === 'Leverage' ? 'badge-teal' : (c.quadrant === 'Bottleneck' ? 'badge-copper' : 'badge-emerald'));
          var pctW = Math.round((c.totalSavingsM / maxSav) * 100);
          return '<tr class="ov-cat" data-id="' + c.id + '" style="cursor:pointer;"><td class="num"><strong>' + c.id + '</strong></td><td><strong>' + esc(field(c, 'name')) + '</strong></td><td><span class="badge ' + qCls + '">' + esc(quadLabel(c.quadrant)) + '</span></td><td class="num">' + esc(waveLabel(c.wave)) + '</td><td class="num">' + c.spendM.toFixed(1) + 'M</td><td class="num">' + c.maverickPct + '%</td><td class="num">' + c.lcgpaPct + '%</td><td><div class="meter-track"><div class="meter-fill" style="width:' + pctW + '%;"></div></div><strong class="num" style="color:var(--s-accent);">' + c.totalSavingsM.toFixed(1) + 'M</strong></td></tr>';
        }).join('')
      : '<tr><td colspan="8" class="empty-state-cell">' + esc(t('emptyState')) + '</td></tr>';
    document.getElementById('overviewTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colId')) + '</th><th>' + esc(t('colCategory')) + '</th><th>' + esc(t('colQuadrant')) + '</th><th>' + esc(t('colWave')) + '</th><th>' + esc(t('colSpendM')) + '</th><th>' + esc(t('colMavPct')) + '</th><th>' + esc(t('colLcgpaPct')) + '</th><th>' + esc(t('colCostOut')) + '</th></tr></thead><tbody>' +
      body + '</tbody></table>';
    document.querySelectorAll('.ov-cat').forEach(function (el) { el.addEventListener('click', function () { openDrawer(el.getAttribute('data-id')); }); });

    var csvLines = ['ID,Category,Quadrant,Wave,Spend_M,Maverick_M,Maverick_Pct,LCGPA_Pct,Savings_M'];
    rows.forEach(function (c) {
      csvLines.push([c.id, '"' + c.name_en.replace(/"/g, '""') + '"', c.quadrant, c.wave, c.spendM.toFixed(2), c.maverickM.toFixed(2), c.maverickPct, c.lcgpaPct, c.totalSavingsM.toFixed(2)].join(','));
    });
    document.getElementById('btnExportCsv').setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvLines.join('\n')));
  }

  function renderKraljicTable(model) {
    var body = model.categories.length
      ? model.categories.map(function (c) {
          var qCls = c.quadrant === 'Strategic' ? 'badge-slate' : (c.quadrant === 'Leverage' ? 'badge-teal' : (c.quadrant === 'Bottleneck' ? 'badge-copper' : 'badge-emerald'));
          return '<tr><td class="num"><strong>' + c.id + '</strong></td><td><strong>' + esc(field(c, 'name')) + '</strong></td><td><span class="badge ' + qCls + '">' + esc(quadLabel(c.quadrant)) + '</span></td><td class="num">' + esc(waveLabel(c.wave)) + '</td><td class="num">' + c.spendM.toFixed(1) + 'M</td><td class="num">' + c.maverickM.toFixed(1) + 'M (' + c.maverickPct + '%)</td><td class="num" style="color:var(--s-accent);font-weight:700;">' + c.totalSavingsM.toFixed(1) + 'M</td><td><button type="button" class="btn btn-ghost btn-sm cat-inspect" data-id="' + c.id + '">' + esc(t('playbookBtn')) + '</button></td></tr>';
        }).join('')
      : '<tr><td colspan="8" class="empty-state-cell">' + esc(t('emptyState')) + '</td></tr>';
    document.getElementById('kraljicTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colId')) + '</th><th>' + esc(t('colCategory')) + '</th><th>' + esc(t('colQuadrant')) + '</th><th>' + esc(t('colWave')) + '</th><th>' + esc(t('colSpend')) + '</th><th>' + esc(t('colMav')) + '</th><th>' + esc(t('colSavings')) + '</th><th>' + esc(t('colAction')) + '</th></tr></thead><tbody>' +
      body + '</tbody></table>';
    document.querySelectorAll('.cat-inspect').forEach(function (b) { b.addEventListener('click', function () { openDrawer(b.getAttribute('data-id')); }); });
  }

  function renderSimulator(model) {
    var base = Engine.computeSpend(data, state.filters, { maverickCapturePct: 0, tailConsolidationPct: 0, priceHarmonizationPct: 0, lcgpaTargetPct: data.meta.baselineLcgpaPct });
    var bk = base.kpis, sk = model.kpis;
    document.getElementById('slMavVal').textContent = state.sim.maverickCapturePct + '%';
    document.getElementById('slTailVal').textContent = state.sim.tailConsolidationPct + '%';
    document.getElementById('slPriceVal').textContent = state.sim.priceHarmonizationPct + '%';
    document.getElementById('slLcgpaVal').textContent = state.sim.lcgpaTargetPct + '%';
    var rows = [
      { m: t('simMetricNet'), b: bk.netSpendM.toFixed(1), s: sk.netSpendM.toFixed(1), d: (sk.netSpendM - bk.netSpendM).toFixed(1) },
      { m: t('simMetricMav'), b: '0.0', s: sk.mavSavSumM.toFixed(1), d: '+' + sk.mavSavSumM.toFixed(1) },
      { m: t('simMetricTail'), b: '0.0', s: sk.tailSavSumM.toFixed(1), d: '+' + sk.tailSavSumM.toFixed(1) },
      { m: t('simMetricPrice'), b: '0.0', s: sk.priceSavSumM.toFixed(1), d: '+' + sk.priceSavSumM.toFixed(1) },
      { m: t('simMetricTot'), b: '0.0', s: sk.totalSavingsM.toFixed(1), d: '+' + sk.totalSavingsM.toFixed(1) },
      { m: t('simMetricLcgpa'), b: bk.baseLcgpaPct + '%', s: sk.simLcgpaPct + '%', d: '+' + (sk.simLcgpaPct - bk.baseLcgpaPct).toFixed(1) + '%' }
    ];
    document.getElementById('simCompareTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colMetric')) + '</th><th>' + esc(t('colUnoptimized')) + '</th><th>' + esc(t('colTargetPlan')) + '</th><th>' + esc(t('colImpact')) + '</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r.m) + '</td><td class="num">' + esc(r.b) + '</td><td class="num"><strong>' + esc(r.s) + '</strong></td><td class="num" style="color:var(--s-accent);font-weight:700;">' + esc(r.d) + '</td></tr>'; }).join('') + '</tbody></table>';
  }

  function renderVendorsAndRegions(model) {
    document.getElementById('regionsTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colRegion')) + '</th><th>' + esc(t('colPos')) + '</th><th>' + esc(t('colSpendM')) + '</th><th>' + esc(t('colMavSarM')) + '</th><th>' + esc(t('colMavPct')) + '</th><th>' + esc(t('colLcgpaPct')) + '</th></tr></thead><tbody>' +
      model.regions.map(function (r) {
        return '<tr class="reg-row" data-rid="' + r.id + '" style="cursor:pointer;"><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.poCount.toLocaleString('en-US') + '</td><td class="num">' + r.spendM.toFixed(1) + 'M</td><td class="num">' + r.maverickM.toFixed(1) + 'M</td><td><span class="badge num ' + (r.maverickPct > 38 ? 'badge-copper' : 'badge-teal') + '">' + r.maverickPct + '%</span></td><td class="num">' + r.lcgpaPct + '%</td></tr>';
      }).join('') + '</tbody></table>';
    document.querySelectorAll('#regionsTable .reg-row').forEach(function (el) {
      el.addEventListener('click', function () { openRegionDrawer(el.getAttribute('data-rid'), null); });
    });

    var vBody = model.topVendors.length
      ? model.topVendors.map(function (v) {
          return '<tr><td class="num"><strong>' + v.id + '</strong></td><td>' + esc(field(v, 'name')) + '</td><td class="num">' + v.categoryId + '</td><td class="num">' + v.poCount + '</td><td class="num">' + v.spendM.toFixed(2) + 'M</td><td class="num">' + v.maverickM.toFixed(2) + 'M</td><td class="num">' + v.varianceLeakM.toFixed(2) + 'M</td><td class="num">' + v.lcgpaPct + '%</td></tr>';
        }).join('')
      : '<tr><td colspan="8" class="empty-state-cell">' + esc(t('emptyVendorState')) + '</td></tr>';
    document.getElementById('vendorsTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colVendorId')) + '</th><th>' + esc(t('colSupplier')) + '</th><th>' + esc(t('colCat')) + '</th><th>' + esc(t('colPos')) + '</th><th>' + esc(t('colSpend')) + '</th><th>' + esc(t('colMav')) + '</th><th>' + esc(t('colPriceLeak')) + '</th><th>' + esc(t('colLcgpa')) + '</th></tr></thead><tbody>' +
      vBody + '</tbody></table>';
  }

  function renderMethodology(model) {
    var sarUnit = t('unitSar');
    document.getElementById('wavesTable').innerHTML =
      '<table><thead><tr><th>' + esc(t('colSourcingWave')) + '</th><th>' + esc(t('colCategories')) + '</th><th>' + esc(t('colTotalSpend')) + '</th><th>' + esc(t('colProjCostOut')) + '</th></tr></thead><tbody>' +
      model.waveRollup.map(function (w) {
        return '<tr><td><span class="badge badge-teal">' + esc(waveLabel(w.wave)) + '</span></td><td class="num">' + w.count + '</td><td class="num">' + esc(sarUnit) + ' ' + w.spendM.toFixed(1) + 'M</td><td class="num" style="color:var(--s-accent);font-weight:700;">' + esc(sarUnit) + ' ' + w.savingsM.toFixed(1) + 'M</td></tr>';
      }).join('') + '</tbody></table>';
    document.getElementById('formulaList').innerHTML = t('methFormulas').map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    document.getElementById('authorCardTitle').textContent = t('authorCardTitle');
    document.getElementById('authorSummary').textContent = t('authorSummary');
    document.getElementById('disclaimerBox').textContent = field(data.meta, 'disclaimer');
  }

  function closeDrawer() {
    var bd = document.getElementById('catDrawerBackdrop');
    bd.classList.remove('open');
    bd.setAttribute('aria-hidden', 'true');
  }

  function showDrawerHtml(html) {
    var dr = document.getElementById('catDrawer');
    var bd = document.getElementById('catDrawerBackdrop');
    dr.innerHTML = html;
    bd.classList.add('open');
    bd.setAttribute('aria-hidden', 'false');
    if (root.SpendMotion) root.SpendMotion.animateDrawerOpen(dr);
    document.getElementById('closeDrawerBtn').addEventListener('click', closeDrawer);
  }

  function openDrawer(catId) {
    var model = Engine.computeSpend(data, {}, state.sim), sarUnit = t('unitSar');
    var c = model.allCategories.find(function (x) { return x.id === catId; });
    if (!c) return;
    var html = '<div class="drawer-head"><div><span class="badge badge-teal">' + c.id + ' · ' + esc(quadLabel(c.quadrant)) + ' · ' + esc(waveLabel(c.wave)) + '</span>' +
      '<h3 style="margin:6px 0 0;color:var(--s-ink);font-size:var(--p-fs-lg);">' + esc(field(c, 'name')) + '</h3></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeDrawerBtn">' + esc(t('flashClose')) + '</button></div>' +
      '<p><strong>' + esc(t('drawerSpend')) + ':</strong> ' + esc(sarUnit) + ' ' + c.spendM.toFixed(1) + 'M (' + c.poCount + ' ' + esc(t('drawerPos')) + ', ' + c.vendorCount + ' ' + esc(t('drawerSuppliers')) + ')</p>' +
      '<p><strong>' + esc(t('drawerMavOff')) + ':</strong> ' + esc(sarUnit) + ' ' + c.maverickM.toFixed(1) + 'M (' + c.maverickPct + '%)</p>' +
      '<p><strong>' + esc(t('drawerTailPool')) + ':</strong> ' + esc(sarUnit) + ' ' + c.tailM.toFixed(1) + 'M | <strong>' + esc(t('drawerPriceLeak')) + ':</strong> ' + esc(sarUnit) + ' ' + c.varianceLeakM.toFixed(1) + 'M</p>' +
      '<p><strong>' + esc(t('drawerLcgpa')) + ':</strong> ' + c.lcgpaPct + '% → ' + esc(t('drawerTarget')) + ' ' + c.simLcgpaPct + '%</p>' +
      '<div style="padding:12px;background:var(--s-surface-accent);border-radius:8px;margin-top:12px;"><strong>' + esc(t('drawerPlaybookLever')) + ':</strong><br>' + esc(field(c, 'lever')) + '</div>' +
      '<div style="padding:12px;background:var(--s-accent-bg);border-radius:8px;margin-top:10px;"><strong>' + esc(t('drawerNetCostOut')) + ':</strong> <span class="num" style="color:var(--s-accent);font-weight:700;">' + esc(sarUnit) + ' ' + c.totalSavingsM.toFixed(2) + 'M (' + c.savingsPct + '%)</span></div>';
    showDrawerHtml(html);
  }

  function openRegionDrawer(regId, hubEv) {
    var model = Engine.computeSpend(data, {}, state.sim), sarUnit = t('unitSar');
    var r = (model.regions || []).find(function (x) { return x.id === regId; }) || (model.regions || [])[0];
    if (!r) return;
    var hubs = SPEND_HUBS.filter(function (h) { return h.regId === r.id; }).map(function (h) { return field(h, 'name'); });
    var title = hubEv ? hubEv.title : field(r, 'name');
    var html = '<div class="drawer-head"><div><span class="badge badge-teal">' + esc(r.id + ' · ' + field(r, 'name')) + '</span>' +
      '<h3 style="margin:6px 0 0;color:var(--s-ink);font-size:var(--p-fs-lg);">' + esc(title) + '</h3></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeDrawerBtn">' + esc(t('flashClose')) + '</button></div>' +
      '<p><strong>' + esc(t('regDrawerTitle')) + ':</strong> ' + esc(field(r, 'name')) + ' (' + r.poCount.toLocaleString('en-US') + ' ' + esc(t('drawerPos')) + ')</p>' +
      '<p><strong>' + esc(t('drawerSpend')) + ':</strong> ' + esc(sarUnit) + ' ' + r.spendM.toFixed(1) + 'M</p>' +
      '<p><strong>' + esc(t('drawerMavOff')) + ':</strong> ' + esc(sarUnit) + ' ' + r.maverickM.toFixed(1) + 'M (' + r.maverickPct + '%)</p>' +
      '<p><strong>' + esc(t('drawerLcgpa')) + ':</strong> ' + r.lcgpaPct + '%</p>' +
      '<p><strong>' + esc(t('regDrawerHubCount')) + ':</strong> ' + esc(hubs.join(' · ')) + '</p>' +
      '<div style="padding:12px;background:var(--s-surface-accent);border-radius:8px;margin-top:10px;"><strong>' + esc(t('regDrawerActionTitle')) + ':</strong><br>' + esc(t('regDrawerActionDesc')) + '</div>';
    showDrawerHtml(html);
  }

  function closeFlashReport() {
    var fm = document.getElementById('flashModal');
    fm.classList.remove('open');
    fm.setAttribute('aria-hidden', 'true');
    document.getElementById('flashModalContent').innerHTML = '';
  }

  function openFlashReport() {
    var model = Engine.computeSpend(data, state.filters, state.sim);
    var k = model.kpis, sarUnit = t('unitSar');
    var html = '<div class="modal-actions no-print"><strong style="color:var(--s-ink);">' + esc(t('flashTitle')) + '</strong>' +
      '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-primary btn-sm" id="printFlashBtn">' + esc(t('flashPrint')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeFlashBtn">' + esc(t('flashClose')) + '</button></div></div>' +
      '<h2 style="margin:0 0 6px;color:var(--s-ink);font-size:var(--p-fs-lg);">' + esc(t('flashTitle')) + '</h2>' +
      '<p style="margin:0 0 12px;font-size:var(--p-fs-xs);color:var(--s-muted);">' + esc(t('flashSub')) + '</p>' +
      '<p style="padding:10px 12px;background:var(--s-surface-alt);border-inline-start:4px solid var(--s-brand);font-weight:600;">' + esc(field(model, 'headline')) + '</p>' +
      '<div class="flash-grid">' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiGrossSpend')) + '</div><div class="kpi-num num" style="font-size:var(--p-fs-lg);">' + esc(sarUnit) + ' ' + k.grossSpendM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiMaverick')) + '</div><div class="kpi-num num copper" style="font-size:var(--p-fs-lg);">' + esc(sarUnit) + ' ' + k.maverickM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiSavings')) + '</div><div class="kpi-num num emerald" style="font-size:var(--p-fs-lg);">' + esc(sarUnit) + ' ' + k.totalSavingsM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiLcgpa')) + '</div><div class="kpi-num num teal" style="font-size:var(--p-fs-lg);">' + k.simLcgpaPct + '%</div></div></div>' +
      '<table><thead><tr><th>' + esc(t('colWave')) + '</th><th>' + esc(t('colCategories')) + '</th><th>' + esc(t('colSpend')) + '</th><th>' + esc(t('colProjCostOut')) + '</th></tr></thead><tbody>' +
      model.waveRollup.map(function (w) { return '<tr><td><strong>' + esc(waveLabel(w.wave)) + '</strong></td><td class="num">' + w.count + '</td><td class="num">' + esc(sarUnit) + ' ' + w.spendM.toFixed(1) + 'M</td><td class="num">' + esc(sarUnit) + ' ' + w.savingsM.toFixed(1) + 'M</td></tr>'; }).join('') + '</tbody></table>';
    document.getElementById('flashModalContent').innerHTML = html;
    var fm = document.getElementById('flashModal');
    fm.classList.add('open');
    fm.setAttribute('aria-hidden', 'false');
    document.getElementById('closeFlashBtn').addEventListener('click', closeFlashReport);
    document.getElementById('printFlashBtn').addEventListener('click', function () { window.print(); });
  }

  function renderAll(opts) {
    var model = Engine.computeSpend(data, state.filters, state.sim);
    document.getElementById('answerText').textContent = field(model, 'headline');
    renderKpis(model, Boolean(opts && opts.animateKpis));
    if (Charts.renderSpendSankey) {
      Charts.renderSpendSankey(document.getElementById('spendSankeyChart'), model, state.lang, state.filters.quadrant, function (q) {
        state.filters.quadrant = state.filters.quadrant === q ? 'ALL' : q;
        document.getElementById('filterQuadrant').value = state.filters.quadrant;
        renderAll();
      });
    }
    Charts.renderWaterfall(document.getElementById('waterfallChart'), model, state.lang);
    Charts.renderSpendTrajectory(document.getElementById('spendTrajectoryChart'), model, state.horizonMonths, state.lang);
    Charts.renderKraljic(document.getElementById('overviewKraljicChart'), model, state.lang, openDrawer);
    Charts.renderLcgpaGauge(document.getElementById('lcgpaGaugeChart'), model, state.lang);
    Charts.renderCategoryBars(document.getElementById('categoryBarsChart'), model, state.lang, openDrawer);
    Charts.renderKraljic(document.getElementById('kraljicChart'), model, state.lang, openDrawer);
    renderOverviewTable(model);
    renderKraljicTable(model);
    renderSimulator(model);
    renderVendorsAndRegions(model);
    renderMethodology(model);
    if (earthHero) {
      var evs = buildHubEvents(model), sig = eventsSignature(evs);
      if (sig !== lastEventsSig) {
        lastEventsSig = sig;
        earthHero.setEvents(evs);
      }
    }
    var pm = document.getElementById('presentModal');
    if (pm && pm.classList.contains('open')) renderPresentSlide(presentIdx);
    if (root.SpendMotion) root.SpendMotion.animateChartBars(document.getElementById('tab-overview'));
  }

  function renderPresentSlide(idx) {
    var model = Engine.computeSpend(data, state.filters, state.sim), k = model.kpis;
    var isAr = state.lang === 'ar', sarUnit = t('unitSar');
    var stage = document.getElementById('presentStage');
    var slides = [
      {
        topic: t('presSlide1Topic'),
        title: isAr
          ? (k.maverickM.toFixed(1) + ' م.ر شراء خارج العقود مقابل ' + k.totalSavingsM.toFixed(1) + ' م.ر وفورات مستهدفة')
          : ('SAR ' + k.maverickM.toFixed(1) + 'M Maverick Exposure vs. SAR ' + k.totalSavingsM.toFixed(1) + 'M Cost-Out'),
        sub: field(model, 'headline'),
        render: function (el) {
          el.innerHTML = '<div class="flash-grid" style="margin:8px 0 16px;">' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiGrossSpend')) + '</div><div class="kpi-num num">' + esc(sarUnit) + ' ' + k.grossSpendM.toFixed(1) + 'M</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiMaverick')) + '</div><div class="kpi-num num copper">' + esc(sarUnit) + ' ' + k.maverickM.toFixed(1) + 'M</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiSavings')) + '</div><div class="kpi-num num emerald">' + esc(sarUnit) + ' ' + k.totalSavingsM.toFixed(1) + 'M</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiLcgpa')) + '</div><div class="kpi-num num teal">' + k.simLcgpaPct + '%</div></div></div>' +
            '<div id="presChart0" class="chart-box"></div>';
          Charts.renderWaterfall(document.getElementById('presChart0'), model, state.lang);
        }
      },
      {
        topic: t('presSlide2Topic'),
        title: t('presSlide2Title'),
        sub: t('presSlide2Sub'),
        render: function (el) { el.innerHTML = '<div id="presChart1" class="chart-box"></div>'; Charts.renderSpendSankey(document.getElementById('presChart1'), model, state.lang, state.filters.quadrant, null); }
      },
      {
        topic: t('presSlide3Topic'),
        title: t('presSlide3Title'),
        sub: t('presSlide3Sub'),
        render: function (el) { el.innerHTML = '<div id="presChart2" class="chart-box"></div>'; Charts.renderKraljic(document.getElementById('presChart2'), model, state.lang, null); }
      },
      {
        topic: t('presSlide4Topic'),
        title: t('presSlide4Title'),
        sub: t('presSlide4Sub'),
        render: function (el) { el.innerHTML = '<div id="presChart3" class="chart-box"></div>'; Charts.renderSpendTrajectory(document.getElementById('presChart3'), model, state.horizonMonths, state.lang); }
      },
      {
        topic: t('presSlide5Topic'),
        title: isAr
          ? ('رفع المحتوى المحلي (+' + k.localShiftM.toFixed(1) + ' مليون ريال تحول)')
          : ('National Content Uplift (+SAR ' + k.localShiftM.toFixed(1) + 'M Shift)'),
        sub: isAr
          ? (t('presSlide5SubBase') + ' ' + k.baseLcgpaPct + '% إلى المستهدف ' + k.simLcgpaPct + '%.')
          : (t('presSlide5SubBase') + ' ' + k.baseLcgpaPct + '% baseline toward ' + k.simLcgpaPct + '% target.'),
        render: function (el) { el.innerHTML = '<div id="presChart4" class="chart-box"></div>'; Charts.renderLcgpaGauge(document.getElementById('presChart4'), model, state.lang); }
      },
      {
        topic: t('presSlide6Topic'),
        title: t('presSlide6Title'),
        sub: t('presSlide6Sub'),
        render: function (el) {
          el.innerHTML = '<table><thead><tr><th>' + esc(t('colWave')) + '</th><th>' + esc(t('colCategories')) + '</th><th>' + esc(t('presColAnalyzedSpend')) + '</th><th>' + esc(t('colProjCostOut')) + '</th></tr></thead><tbody>' +
            model.waveRollup.map(function (w) { return '<tr><td><strong>' + esc(waveLabel(w.wave)) + '</strong></td><td class="num">' + w.count + '</td><td class="num">' + esc(sarUnit) + ' ' + w.spendM.toFixed(1) + 'M</td><td class="num" style="color:var(--s-accent);font-weight:700;">' + esc(sarUnit) + ' ' + w.savingsM.toFixed(1) + 'M</td></tr>'; }).join('') +
            '</tbody></table>';
        }
      }
    ];
    presentIdx = (idx + slides.length) % slides.length;
    var s = slides[presentIdx];
    document.getElementById('presentCounter').textContent = (presentIdx + 1) + ' / ' + slides.length;
    document.getElementById('presentTopic').textContent = s.topic || t('presBarTopic');
    stage.innerHTML = '<h2 class="present-title">' + esc(s.title) + '</h2><p class="present-sub">' + esc(s.sub) + '</p><div id="presentBody"></div>';
    s.render(document.getElementById('presentBody'));
  }

  function openPresentMode() {
    document.getElementById('presentModal').classList.add('open');
    document.getElementById('presentModal').setAttribute('aria-hidden', 'false');
    renderPresentSlide(0);
  }
  function closePresentMode() {
    document.getElementById('presentModal').classList.remove('open');
    document.getElementById('presentModal').setAttribute('aria-hidden', 'true');
  }

  function syncSliders() {
    document.getElementById('slMav').value = state.sim.maverickCapturePct;
    document.getElementById('slTail').value = state.sim.tailConsolidationPct;
    document.getElementById('slPrice').value = state.sim.priceHarmonizationPct;
    document.getElementById('slLcgpa').value = state.sim.lcgpaTargetPct;
  }

  function bindEvents() {
    document.getElementById('btnThemeToggle').addEventListener('click', function () { applyTheme(state.theme === 'dark' ? 'light' : 'dark'); });
    document.getElementById('btnViewHeader').addEventListener('click', function () { if (earthHero) { earthHero.select(null); flyHorizon(600); } });
    document.getElementById('btnViewKsa').addEventListener('click', function () { if (earthHero) { earthHero.select(null); flyKsaZoom(600); } });
    document.getElementById('btnViewGlobe').addEventListener('click', function () { if (earthHero) { earthHero.select(null); earthHero.go('globe'); } });
    document.getElementById('btnLangToggle').addEventListener('click', function () { state.lang = state.lang === 'en' ? 'ar' : 'en'; applyTranslations(); renderAll(); });
    document.querySelectorAll('.horizon-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.horizonMonths = Number(btn.getAttribute('data-horizon'));
        document.querySelectorAll('.horizon-btn').forEach(function (b) { b.classList.toggle('active-pill', b === btn); });
        renderAll();
      });
    });
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.tab = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(function (b) { var act = b === btn; b.classList.toggle('active', act); b.setAttribute('aria-selected', act ? 'true' : 'false'); });
        document.querySelectorAll('.tab-panel').forEach(function (p) { var act = p.id === 'tab-' + state.tab; p.classList.toggle('active', act); if (act && root.SpendMotion) root.SpendMotion.animateTabSwitch(p); });
      });
    });
    document.getElementById('filterQuadrant').addEventListener('change', function (e) { state.filters.quadrant = e.target.value; renderAll(); });
    document.getElementById('filterWave').addEventListener('change', function (e) { state.filters.wave = e.target.value; renderAll(); });
    document.getElementById('filterSearch').addEventListener('input', function (e) { state.filters.search = e.target.value; renderAll(); });
    document.getElementById('btnResetFilters').addEventListener('click', function () {
      state.filters = { quadrant: 'ALL', wave: 'ALL', search: '' };
      document.getElementById('filterQuadrant').value = 'ALL'; document.getElementById('filterWave').value = 'ALL'; document.getElementById('filterSearch').value = '';
      if (earthHero) { earthHero.select(null); flyHorizon(600); }
      renderAll();
    });
    document.getElementById('slMav').addEventListener('input', function (e) { state.sim.maverickCapturePct = Number(e.target.value); renderAll(); });
    document.getElementById('slTail').addEventListener('input', function (e) { state.sim.tailConsolidationPct = Number(e.target.value); renderAll(); });
    document.getElementById('slPrice').addEventListener('input', function (e) { state.sim.priceHarmonizationPct = Number(e.target.value); renderAll(); });
    document.getElementById('slLcgpa').addEventListener('input', function (e) { state.sim.lcgpaTargetPct = Number(e.target.value); renderAll(); });
    document.querySelectorAll('.preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.getAttribute('data-preset');
        if (p === 'cons') state.sim = { maverickCapturePct: 45, tailConsolidationPct: 35, priceHarmonizationPct: 40, lcgpaTargetPct: 58 };
        else if (p === 'bal') state.sim = { maverickCapturePct: 65, tailConsolidationPct: 60, priceHarmonizationPct: 65, lcgpaTargetPct: 65 };
        else state.sim = { maverickCapturePct: 85, tailConsolidationPct: 80, priceHarmonizationPct: 85, lcgpaTargetPct: 72 };
        syncSliders(); renderAll();
      });
    });
    document.getElementById('btnFlashReport').addEventListener('click', openFlashReport);
    document.getElementById('btnPresentMode').addEventListener('click', openPresentMode);
    document.getElementById('btnPresPrev').addEventListener('click', function () { renderPresentSlide(presentIdx - 1); });
    document.getElementById('btnPresNext').addEventListener('click', function () { renderPresentSlide(presentIdx + 1); });
    document.getElementById('btnPresClose').addEventListener('click', closePresentMode);
    document.addEventListener('keydown', function (ev) {
      var m = document.getElementById('presentModal');
      var fm = document.getElementById('flashModal');
      var dr = document.getElementById('catDrawerBackdrop');
      if (ev.key === 'Escape') {
        if (m && m.classList.contains('open')) closePresentMode();
        else if (fm && fm.classList.contains('open')) closeFlashReport();
        else if (dr && dr.classList.contains('open')) closeDrawer();
        return;
      }
      if (m && m.classList.contains('open')) {
        var step = state.lang === 'ar' ? -1 : 1;
        if (ev.key === 'ArrowRight') renderPresentSlide(presentIdx + step);
        else if (ev.key === 'ArrowLeft') renderPresentSlide(presentIdx - step);
      }
    });
    document.getElementById('catDrawerBackdrop').addEventListener('click', function (e) { if (e.target === e.currentTarget) closeDrawer(); });
    document.getElementById('flashModal').addEventListener('click', function (e) { if (e.target === e.currentTarget) closeFlashReport(); });
    document.getElementById('presentModal').addEventListener('click', function (e) { if (e.target === e.currentTarget) closePresentMode(); });
  }

  applyTheme(state.theme);
  applyTranslations();
  syncSliders();
  initGlobe(Engine.computeSpend(data, state.filters, state.sim));
  bindEvents();
  renderAll({ animateKpis: true });
  if (root.SpendMotion) root.SpendMotion.animateEntrance();
}(typeof self !== 'undefined' ? self : this));
