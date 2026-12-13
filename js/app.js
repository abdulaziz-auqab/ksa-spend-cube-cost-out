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

  function initGlobe(model) {
    var host = document.getElementById('earthGlobe');
    if (!host || !root.EarthHero) return;
    earthHero = root.EarthHero.create(host, {
      assets: 'assets/earth/',
      view: 'header', mode: 'night', border: true, cities: 'major',
      labels: true, drag: true, wheel: false, intro: 'subtle', pulse: true,
      poster: 'assets/hero-spend-supply.jpg',
      events: buildHubEvents(model),
      onProject: drawSupplyArcs,
      onEvent: function (ev) { if (ev && earthHero) { earthHero.go(ev.city); earthHero.select(ev.id); } }
    });
    if (!earthHero || !earthHero.ok) earthHero = null;
  }

  function buildHubEvents(model) {
    var regMap = {};
    (model.regions || []).forEach(function (r) { regMap[r.id] = r; });
    return SPEND_HUBS.map(function (h) {
      var r = regMap[h.regId] || { spendM: 0, maverickPct: 0, lcgpaPct: 54 };
      return {
        id: h.id, city: h.city,
        title: (state.lang === 'ar' ? h.name_ar : h.name_en),
        sub: 'SAR ' + r.spendM.toFixed(0) + 'M · Mav ' + r.maverickPct + '% · LCGPA ' + r.lcgpaPct + '%'
      };
    });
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
    qSel.innerHTML = '<option value="ALL">' + esc(t('allQuadrants')) + '</option>' + ['Strategic', 'Leverage', 'Bottleneck', 'Non-Critical'].map(function (q) { return '<option value="' + q + '">' + q + '</option>'; }).join('');
    qSel.value = qp;
    var wSel = document.getElementById('filterWave'), wp = state.filters.wave;
    wSel.innerHTML = '<option value="ALL">' + esc(t('allWaves')) + '</option>' + ['Wave 1', 'Wave 2', 'Wave 3'].map(function (w) { return '<option value="' + w + '">' + w + '</option>'; }).join('');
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

  function renderKpis(model) {
    var k = model.kpis;
    var cards = [
      { label: t('kpiGrossSpend'), unit: 'SAR', num: k.grossSpendM.toFixed(1) + 'M', cls: '', sub: t('kpiGrossSub'), right: k.poCount.toLocaleString('en-US') + ' POs', sp: [420, 445, 468, 482, 491, k.grossSpendM], col: '#0F172A' },
      { label: t('kpiMaverick'), unit: 'SAR', num: k.maverickM.toFixed(1) + 'M', cls: 'copper', sub: t('kpiMaverickSub'), right: k.maverickPct + '%', sp: [185, 178, 172, 168, 164, k.maverickM], col: '#92400E' },
      { label: t('kpiSavings'), unit: 'SAR', num: k.totalSavingsM.toFixed(1) + 'M', cls: 'emerald', sub: t('kpiSavingsSub'), right: k.savingsPct + '%', sp: [6, 13, 21, 29, 36, k.totalSavingsM], col: '#047857' },
      { label: t('kpiTail'), unit: 'SAR', num: k.tailM.toFixed(1) + 'M', cls: '', sub: t('kpiTailSub'), right: data.meta.tailVendorCount + ' vnd', sp: [82, 79, 77, 75, 73, k.tailM], col: '#0F766E' },
      { label: t('kpiLcgpa'), unit: '%', num: String(k.simLcgpaPct), cls: 'teal', sub: t('kpiLcgpaSub'), right: k.baseLcgpaPct + '% → ' + k.simLcgpaPct + '%', sp: [k.baseLcgpaPct, 55, 58, 61, 63, k.simLcgpaPct], col: '#0F766E' }
    ];
    document.getElementById('kpiGrid').innerHTML = cards.map(function (c) {
      return '<article class="kpi-card"><div class="kpi-top"><span class="kpi-label">' + esc(c.label) + '</span><span class="kpi-period">FY 2026</span></div><div class="kpi-val-row"><span class="kpi-unit">' + esc(c.unit) + '</span><span class="kpi-num num ' + c.cls + '">' + esc(c.num) + '</span></div>' + sparkSvg(c.sp, c.col) + '<div class="kpi-sub"><span>' + esc(c.sub) + '</span><strong class="num">' + esc(c.right) + '</strong></div></article>';
    }).join('');
  }

  function renderOverviewTable(model) {
    var rows = model.categories.slice().sort(function (a, b) { return b.totalSavingsM - a.totalSavingsM; });
    var maxSav = Math.max(1, rows.length ? rows[0].totalSavingsM : 1);
    document.getElementById('overviewTable').innerHTML =
      '<table><thead><tr><th>ID</th><th>Category</th><th>Quadrant</th><th>Wave</th><th>Spend (SAR M)</th><th>Maverick %</th><th>LCGPA %</th><th>Cost-Out Savings</th></tr></thead><tbody>' +
      rows.map(function (c) {
        var qCls = c.quadrant === 'Strategic' ? 'badge-slate' : (c.quadrant === 'Leverage' ? 'badge-teal' : (c.quadrant === 'Bottleneck' ? 'badge-copper' : 'badge-emerald'));
        var pctW = Math.round((c.totalSavingsM / maxSav) * 100);
        return '<tr class="ov-cat" data-id="' + c.id + '" style="cursor:pointer;"><td class="num"><strong>' + c.id + '</strong></td><td><strong>' + esc(field(c, 'name')) + '</strong></td><td><span class="badge ' + qCls + '">' + c.quadrant + '</span></td><td class="num">' + c.wave + '</td><td class="num">' + c.spendM.toFixed(1) + 'M</td><td class="num">' + c.maverickPct + '%</td><td class="num">' + c.lcgpaPct + '%</td><td><div class="meter-track"><div class="meter-fill" style="width:' + pctW + '%;"></div></div><strong class="num" style="color:var(--s-accent);">' + c.totalSavingsM.toFixed(1) + 'M</strong></td></tr>';
      }).join('') + '</tbody></table>';
    document.querySelectorAll('.ov-cat').forEach(function (el) { el.addEventListener('click', function () { openDrawer(el.getAttribute('data-id')); }); });

    var csvLines = ['ID,Category,Quadrant,Wave,Spend_M,Maverick_M,Maverick_Pct,LCGPA_Pct,Savings_M'];
    rows.forEach(function (c) {
      csvLines.push([c.id, '"' + c.name_en.replace(/"/g, '""') + '"', c.quadrant, c.wave, c.spendM.toFixed(2), c.maverickM.toFixed(2), c.maverickPct, c.lcgpaPct, c.totalSavingsM.toFixed(2)].join(','));
    });
    document.getElementById('btnExportCsv').setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvLines.join('\n')));
  }

  function renderKraljicTable(model) {
    document.getElementById('kraljicTable').innerHTML =
      '<table><thead><tr><th>ID</th><th>Category</th><th>Quadrant</th><th>Wave</th><th>Spend</th><th>Maverick</th><th>Savings</th><th>Action</th></tr></thead><tbody>' +
      model.categories.map(function (c) {
        var qCls = c.quadrant === 'Strategic' ? 'badge-slate' : (c.quadrant === 'Leverage' ? 'badge-teal' : (c.quadrant === 'Bottleneck' ? 'badge-copper' : 'badge-emerald'));
        return '<tr><td class="num"><strong>' + c.id + '</strong></td><td><strong>' + esc(field(c, 'name')) + '</strong></td><td><span class="badge ' + qCls + '">' + c.quadrant + '</span></td><td class="num">' + c.wave + '</td><td class="num">' + c.spendM.toFixed(1) + 'M</td><td class="num">' + c.maverickM.toFixed(1) + 'M (' + c.maverickPct + '%)</td><td class="num" style="color:var(--s-accent);font-weight:700;">' + c.totalSavingsM.toFixed(1) + 'M</td><td><button type="button" class="btn btn-ghost btn-sm cat-inspect" data-id="' + c.id + '">Playbook</button></td></tr>';
      }).join('') + '</tbody></table>';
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
      { m: 'Net Post-Negotiation Spend (SAR M)', b: bk.netSpendM.toFixed(1), s: sk.netSpendM.toFixed(1), d: (sk.netSpendM - bk.netSpendM).toFixed(1) },
      { m: 'Maverick Clawback Savings (SAR M)', b: '0.0', s: sk.mavSavSumM.toFixed(1), d: '+' + sk.mavSavSumM.toFixed(1) },
      { m: 'Tail Consolidation Savings (SAR M)', b: '0.0', s: sk.tailSavSumM.toFixed(1), d: '+' + sk.tailSavSumM.toFixed(1) },
      { m: 'Price Variance Recovery (SAR M)', b: '0.0', s: sk.priceSavSumM.toFixed(1), d: '+' + sk.priceSavSumM.toFixed(1) },
      { m: 'Total Addressable Cost-Out (SAR M)', b: '0.0', s: sk.totalSavingsM.toFixed(1), d: '+' + sk.totalSavingsM.toFixed(1) },
      { m: 'LCGPA Local Content (%)', b: bk.baseLcgpaPct + '%', s: sk.simLcgpaPct + '%', d: '+' + (sk.simLcgpaPct - bk.baseLcgpaPct).toFixed(1) + '%' }
    ];
    document.getElementById('simCompareTable').innerHTML =
      '<table><thead><tr><th>Metric</th><th>Unoptimized</th><th>Target Plan</th><th>Impact</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r.m) + '</td><td class="num">' + esc(r.b) + '</td><td class="num"><strong>' + esc(r.s) + '</strong></td><td class="num" style="color:var(--s-accent);font-weight:700;">' + esc(r.d) + '</td></tr>'; }).join('') + '</tbody></table>';
  }

  function renderVendorsAndRegions(model) {
    document.getElementById('regionsTable').innerHTML =
      '<table><thead><tr><th>Region</th><th>POs</th><th>Spend (SAR M)</th><th>Maverick (SAR M)</th><th>Maverick %</th><th>LCGPA %</th></tr></thead><tbody>' +
      model.regions.map(function (r) {
        return '<tr><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.poCount.toLocaleString('en-US') + '</td><td class="num">' + r.spendM.toFixed(1) + 'M</td><td class="num">' + r.maverickM.toFixed(1) + 'M</td><td><span class="badge num ' + (r.maverickPct > 38 ? 'badge-copper' : 'badge-teal') + '">' + r.maverickPct + '%</span></td><td class="num">' + r.lcgpaPct + '%</td></tr>';
      }).join('') + '</tbody></table>';
    document.getElementById('vendorsTable').innerHTML =
      '<table><thead><tr><th>Vendor ID</th><th>Supplier</th><th>Cat</th><th>POs</th><th>Spend</th><th>Maverick</th><th>Price Leakage</th><th>LCGPA</th></tr></thead><tbody>' +
      model.topVendors.map(function (v) {
        return '<tr><td class="num"><strong>' + v.id + '</strong></td><td>' + esc(field(v, 'name')) + '</td><td class="num">' + v.categoryId + '</td><td class="num">' + v.poCount + '</td><td class="num">' + v.spendM.toFixed(2) + 'M</td><td class="num">' + v.maverickM.toFixed(2) + 'M</td><td class="num">' + v.varianceLeakM.toFixed(2) + 'M</td><td class="num">' + v.lcgpaPct + '%</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function renderMethodology(model) {
    document.getElementById('wavesTable').innerHTML =
      '<table><thead><tr><th>Sourcing Wave</th><th>Categories</th><th>Total Spend</th><th>Projected Cost-Out</th></tr></thead><tbody>' +
      model.waveRollup.map(function (w) {
        return '<tr><td><span class="badge badge-teal">' + w.wave + '</span></td><td class="num">' + w.count + '</td><td class="num">SAR ' + w.spendM.toFixed(1) + 'M</td><td class="num" style="color:var(--s-accent);font-weight:700;">SAR ' + w.savingsM.toFixed(1) + 'M</td></tr>';
      }).join('') + '</tbody></table>';
    document.getElementById('formulaList').innerHTML = t('methFormulas').map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    document.getElementById('authorCardTitle').textContent = t('authorCardTitle');
    document.getElementById('authorSummary').textContent = t('authorSummary');
    document.getElementById('disclaimerBox').textContent = field(data.meta, 'disclaimer');
  }

  function openDrawer(catId) {
    var model = Engine.computeSpend(data, {}, state.sim);
    var c = model.allCategories.find(function (x) { return x.id === catId; });
    if (!c) return;
    var html = '<div class="drawer-head"><div><span class="badge badge-teal">' + c.id + ' · ' + c.quadrant + ' · ' + c.wave + '</span>' +
      '<h3 style="margin:6px 0 0;color:var(--s-ink);font-size:var(--p-fs-lg);">' + esc(field(c, 'name')) + '</h3></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeDrawerBtn">' + esc(t('flashClose')) + '</button></div>' +
      '<p><strong>Spend:</strong> SAR ' + c.spendM.toFixed(1) + 'M (' + c.poCount + ' POs, ' + c.vendorCount + ' suppliers)</p>' +
      '<p><strong>Maverick Off-Contract:</strong> SAR ' + c.maverickM.toFixed(1) + 'M (' + c.maverickPct + '%)</p>' +
      '<p><strong>Tail Spend Pool:</strong> SAR ' + c.tailM.toFixed(1) + 'M | <strong>Price Leakage:</strong> SAR ' + c.varianceLeakM.toFixed(1) + 'M</p>' +
      '<p><strong>LCGPA Local Content:</strong> ' + c.lcgpaPct + '% → Target ' + c.simLcgpaPct + '%</p>' +
      '<div style="padding:12px;background:var(--s-surface-accent);border-radius:8px;margin-top:12px;"><strong>Sourcing Playbook Lever:</strong><br>' + esc(field(c, 'lever')) + '</div>' +
      '<div style="padding:12px;background:var(--s-accent-bg);border-radius:8px;margin-top:10px;"><strong>Projected Net Cost-Out:</strong> <span class="num" style="color:var(--s-accent);font-weight:700;">SAR ' + c.totalSavingsM.toFixed(2) + 'M (' + c.savingsPct + '%)</span></div>';
    var dr = document.getElementById('catDrawer');
    dr.innerHTML = html;
    document.getElementById('catDrawerBackdrop').classList.add('open');
    if (root.SpendMotion) root.SpendMotion.animateDrawerOpen(dr);
    document.getElementById('closeDrawerBtn').addEventListener('click', function () { document.getElementById('catDrawerBackdrop').classList.remove('open'); });
  }

  function openFlashReport() {
    var model = Engine.computeSpend(data, state.filters, state.sim);
    var k = model.kpis;
    var html = '<div class="modal-actions no-print"><strong style="color:var(--s-ink);">' + esc(t('flashTitle')) + '</strong>' +
      '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-primary btn-sm" id="printFlashBtn">' + esc(t('flashPrint')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeFlashBtn">' + esc(t('flashClose')) + '</button></div></div>' +
      '<h2 style="margin:0 0 6px;color:var(--s-ink);font-size:var(--p-fs-lg);">' + esc(t('flashTitle')) + '</h2>' +
      '<p style="margin:0 0 12px;font-size:var(--p-fs-xs);color:var(--s-muted);">Illustrative / Synthetic KSA Dataset · 10,000 POs · Abdulaziz Auqab Alharbi</p>' +
      '<p style="padding:10px 12px;background:var(--s-surface-alt);border-inline-start:4px solid var(--s-brand);font-weight:600;">' + esc(field(model, 'headline')) + '</p>' +
      '<div class="flash-grid">' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiGrossSpend')) + '</div><div class="kpi-num num" style="font-size:var(--p-fs-lg);">SAR ' + k.grossSpendM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiMaverick')) + '</div><div class="kpi-num num copper" style="font-size:var(--p-fs-lg);">SAR ' + k.maverickM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiSavings')) + '</div><div class="kpi-num num emerald" style="font-size:var(--p-fs-lg);">SAR ' + k.totalSavingsM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiLcgpa')) + '</div><div class="kpi-num num teal" style="font-size:var(--p-fs-lg);">' + k.simLcgpaPct + '%</div></div></div>' +
      '<table><thead><tr><th>Wave</th><th>Categories</th><th>Spend</th><th>Projected Savings</th></tr></thead><tbody>' +
      model.waveRollup.map(function (w) { return '<tr><td><strong>' + w.wave + '</strong></td><td class="num">' + w.count + '</td><td class="num">SAR ' + w.spendM.toFixed(1) + 'M</td><td class="num">SAR ' + w.savingsM.toFixed(1) + 'M</td></tr>'; }).join('') + '</tbody></table>';
    document.getElementById('flashModalContent').innerHTML = html;
    document.getElementById('flashModal').classList.add('open');
    document.getElementById('closeFlashBtn').addEventListener('click', function () { document.getElementById('flashModal').classList.remove('open'); });
    document.getElementById('printFlashBtn').addEventListener('click', function () { window.print(); });
  }

  function renderAll() {
    var model = Engine.computeSpend(data, state.filters, state.sim);
    document.getElementById('answerText').textContent = field(model, 'headline');
    renderKpis(model);
    if (Charts.renderSpendSankey) {
      Charts.renderSpendSankey(document.getElementById('spendSankeyChart'), model, state.lang, state.filters.quadrant, function (q) {
        state.filters.quadrant = state.filters.quadrant === q ? 'ALL' : q;
        document.getElementById('filterQuadrant').value = state.filters.quadrant;
        renderAll();
      });
    }
    Charts.renderWaterfall(document.getElementById('waterfallChart'), model, state.lang);
    Charts.renderSpendTrajectory(document.getElementById('spendTrajectoryChart'), model, state.horizonMonths);
    Charts.renderKraljic(document.getElementById('overviewKraljicChart'), model, state.lang, openDrawer);
    Charts.renderLcgpaGauge(document.getElementById('lcgpaGaugeChart'), model, state.lang);
    Charts.renderCategoryBars(document.getElementById('categoryBarsChart'), model, state.lang, openDrawer);
    Charts.renderKraljic(document.getElementById('kraljicChart'), model, state.lang, openDrawer);
    renderOverviewTable(model);
    renderKraljicTable(model);
    renderSimulator(model);
    renderVendorsAndRegions(model);
    renderMethodology(model);
    if (earthHero) earthHero.setEvents(buildHubEvents(model));
    if (root.SpendMotion) root.SpendMotion.animateChartBars(document.getElementById('tab-overview'));
    if (root.gsap && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      document.querySelectorAll('#kpiGrid .kpi-num').forEach(function (el) {
        var txt = el.textContent || '', m = txt.match(/([\d.]+)/);
        if (!m) return;
        var tgt = parseFloat(m[1]), obj = { v: 0 };
        root.gsap.to(obj, { v: tgt, duration: 0.5, ease: 'power2.out', onUpdate: function () { el.textContent = txt.replace(m[1], obj.v.toFixed(txt.indexOf('.') >= 0 ? 1 : 0)); } });
      });
    }
  }

  function renderPresentSlide(idx) {
    var model = Engine.computeSpend(data, state.filters, state.sim), k = model.kpis;
    var stage = document.getElementById('presentStage');
    var slides = [
      {
        topic: '01 · Answer-First Spend Diagnostic',
        title: 'SAR ' + k.maverickM.toFixed(1) + 'M Maverick Exposure vs. SAR ' + k.totalSavingsM.toFixed(1) + 'M Cost-Out',
        sub: field(model, 'headline'),
        render: function (el) {
          el.innerHTML = '<div class="flash-grid" style="margin:8px 0 16px;">' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiGrossSpend')) + '</div><div class="kpi-num num">SAR ' + k.grossSpendM.toFixed(1) + 'M</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiMaverick')) + '</div><div class="kpi-num num copper">SAR ' + k.maverickM.toFixed(1) + 'M</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiSavings')) + '</div><div class="kpi-num num emerald">SAR ' + k.totalSavingsM.toFixed(1) + 'M</div></div>' +
            '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiLcgpa')) + '</div><div class="kpi-num num teal">' + k.simLcgpaPct + '%</div></div></div>' +
            '<div id="presChart0" class="chart-box"></div>';
          Charts.renderWaterfall(document.getElementById('presChart0'), model, state.lang);
        }
      },
      {
        topic: '02 · End-to-End Spend Flow Sankey',
        title: 'Spend Discipline Flow Across Kraljic Quadrants',
        sub: 'Tracing compliant vs. maverick spend from category portfolios into net savings.',
        render: function (el) { el.innerHTML = '<div id="presChart1" class="chart-box"></div>'; Charts.renderSpendSankey(document.getElementById('presChart1'), model, state.lang, state.filters.quadrant, null); }
      },
      {
        topic: '03 · Kraljic 2×2 Sourcing Matrix',
        title: 'Supply Risk vs. Profit Impact Positioning',
        sub: 'Bubble area reflects annualized SAR spend across 8 MECE procurement categories.',
        render: function (el) { el.innerHTML = '<div id="presChart2" class="chart-box"></div>'; Charts.renderKraljic(document.getElementById('presChart2'), model, state.lang, openDrawer); }
      },
      {
        topic: '04 · 12-Month Savings Trajectory',
        title: 'Cumulative Cost-Out Run-Rate & Maverick Recovery',
        sub: 'Reconciled Wave 1–3 delivery curve over the 12-month sourcing horizon.',
        render: function (el) { el.innerHTML = '<div id="presChart3" class="chart-box"></div>'; Charts.renderSpendTrajectory(document.getElementById('presChart3'), model, state.horizonMonths); }
      },
      {
        topic: '05 · LCGPA Local Content Speedometer',
        title: 'National Content Uplift (+SAR ' + k.localShiftM.toFixed(1) + 'M Shift)',
        sub: 'Moving weighted portfolio LCGPA from ' + k.baseLcgpaPct + '% baseline toward ' + k.simLcgpaPct + '% target.',
        render: function (el) { el.innerHTML = '<div id="presChart4" class="chart-box"></div>'; Charts.renderLcgpaGauge(document.getElementById('presChart4'), model, state.lang); }
      },
      {
        topic: '06 · Wave 1–3 Execution Roadmap',
        title: '16-Week Cost-Out Rollout & Category Allocation',
        sub: 'Quick-win PO controls in Weeks 1–4 paired with tail catalogs & strategic tenders.',
        render: function (el) {
          el.innerHTML = '<table><thead><tr><th>Wave</th><th>Categories</th><th>Analyzed Spend</th><th>Projected Cost-Out</th></tr></thead><tbody>' +
            model.waveRollup.map(function (w) { return '<tr><td><strong>' + w.wave + '</strong></td><td class="num">' + w.count + '</td><td class="num">SAR ' + w.spendM.toFixed(1) + 'M</td><td class="num" style="color:var(--s-accent);font-weight:700;">SAR ' + w.savingsM.toFixed(1) + 'M</td></tr>'; }).join('') +
            '</tbody></table>';
        }
      }
    ];
    presentIdx = (idx + slides.length) % slides.length;
    var s = slides[presentIdx];
    document.getElementById('presentCounter').textContent = (presentIdx + 1) + ' / ' + slides.length;
    document.getElementById('presentTopic').textContent = s.topic;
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
    document.getElementById('btnViewHeader').addEventListener('click', function () { if (earthHero) { earthHero.select(null); earthHero.go('header'); } });
    document.getElementById('btnViewKsa').addEventListener('click', function () { if (earthHero) { earthHero.select(null); earthHero.go('ksa'); } });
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
      if (!m || !m.classList.contains('open')) return;
      if (ev.key === 'Escape') closePresentMode();
      else if (ev.key === 'ArrowRight') renderPresentSlide(presentIdx + 1);
      else if (ev.key === 'ArrowLeft') renderPresentSlide(presentIdx - 1);
    });
    document.getElementById('catDrawerBackdrop').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('open'); });
    document.getElementById('flashModal').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.classList.remove('open'); });
    document.getElementById('presentModal').addEventListener('click', function (e) { if (e.target === e.currentTarget) closePresentMode(); });
  }

  applyTheme(state.theme);
  applyTranslations();
  syncSliders();
  initGlobe(Engine.computeSpend(data, state.filters, state.sim));
  bindEvents();
  renderAll();
  if (root.SpendMotion) root.SpendMotion.animateEntrance();
}(typeof self !== 'undefined' ? self : this));
