(function (root) {
  'use strict';

  var data = root.SPEND_DATA;
  var Engine = root.SpendEngine;
  var I18n = root.SpendI18n;
  var Charts = root.SpendCharts;

  var state = {
    lang: 'en',
    tab: 'overview',
    filters: { quadrant: 'ALL', wave: 'ALL', search: '' },
    sim: { maverickCapturePct: 65, tailConsolidationPct: 60, priceHarmonizationPct: 65, lcgpaTargetPct: 65 }
  };

  function t(k) { return I18n.t(state.lang, k); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function field(obj, base) { return obj[base + '_' + state.lang] || obj[base + '_en'] || ''; }

  function populateSelects() {
    var qSel = document.getElementById('filterQuadrant');
    var qp = state.filters.quadrant;
    qSel.innerHTML = '<option value="ALL">' + esc(t('allQuadrants')) + '</option>' +
      ['Strategic', 'Leverage', 'Bottleneck', 'Non-Critical'].map(function (q) {
        return '<option value="' + q + '">' + q + '</option>';
      }).join('');
    qSel.value = qp;

    var wSel = document.getElementById('filterWave');
    var wp = state.filters.wave;
    wSel.innerHTML = '<option value="ALL">' + esc(t('allWaves')) + '</option>' +
      ['Wave 1', 'Wave 2', 'Wave 3'].map(function (w) {
        return '<option value="' + w + '">' + w + '</option>';
      }).join('');
    wSel.value = wp;
  }

  function applyTranslations() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('appTitle').textContent = field(data.meta, 'title');
    document.getElementById('appSubtitle').textContent = field(data.meta, 'subtitle');
    document.getElementById('syntheticBadge').textContent = t('syntheticBadge');
    document.getElementById('btnLangToggle').textContent = t('btnLang');
    document.getElementById('footerDisclaimer').textContent = field(data.meta, 'disclaimer');
    document.getElementById('filterSearch').placeholder = state.lang === 'ar' ? 'ابحث مثل Fleet أو MRO...' : 'Search Fleet, Cloud, MRO...';

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      var v = t(k);
      if (typeof v === 'string') el.textContent = v;
    });
    populateSelects();
  }

  function renderKpis(model) {
    var k = model.kpis;
    var cards = [
      { label: t('kpiGrossSpend'), val: 'SAR ' + k.grossSpendM.toFixed(1) + 'M', cls: '', sub: t('kpiGrossSub'), right: k.poCount.toLocaleString('en-US') + ' POs' },
      { label: t('kpiMaverick'), val: 'SAR ' + k.maverickM.toFixed(1) + 'M', cls: 'copper', sub: t('kpiMaverickSub'), right: k.maverickPct + '%' },
      { label: t('kpiSavings'), val: 'SAR ' + k.totalSavingsM.toFixed(1) + 'M', cls: 'emerald', sub: t('kpiSavingsSub'), right: k.savingsPct + '%' },
      { label: t('kpiTail'), val: 'SAR ' + k.tailM.toFixed(1) + 'M', cls: '', sub: t('kpiTailSub'), right: data.meta.tailVendorCount + ' vnd' },
      { label: t('kpiLcgpa'), val: k.simLcgpaPct + '%', cls: 'teal', sub: t('kpiLcgpaSub'), right: k.baseLcgpaPct + '% → ' + k.simLcgpaPct + '%' }
    ];
    document.getElementById('kpiGrid').innerHTML = cards.map(function (c) {
      return '<article class="kpi-card"><div class="kpi-label">' + esc(c.label) + '</div><div class="kpi-value num ' + c.cls + '">' + esc(c.val) + '</div><div class="kpi-sub"><span>' + esc(c.sub) + '</span><strong class="num">' + esc(c.right) + '</strong></div></article>';
    }).join('');
  }

  function renderKraljicTable(model) {
    document.getElementById('kraljicTable').innerHTML =
      '<table><thead><tr><th>ID</th><th>Category</th><th>Quadrant</th><th>Wave</th><th>Spend</th><th>Maverick</th><th>Savings</th><th>Action</th></tr></thead><tbody>' +
      model.categories.map(function (c) {
        var qCls = c.quadrant === 'Strategic' ? 'badge-slate' : (c.quadrant === 'Leverage' ? 'badge-teal' : (c.quadrant === 'Bottleneck' ? 'badge-copper' : 'badge-emerald'));
        return '<tr><td class="num"><strong>' + c.id + '</strong></td><td><strong>' + esc(field(c, 'name')) + '</strong></td><td><span class="badge ' + qCls + '">' + c.quadrant + '</span></td><td class="num">' + c.wave + '</td><td class="num">' + c.spendM.toFixed(1) + 'M</td><td class="num">' + c.maverickM.toFixed(1) + 'M (' + c.maverickPct + '%)</td><td class="num" style="color:var(--emerald);font-weight:700;">' + c.totalSavingsM.toFixed(1) + 'M</td><td><button type="button" class="btn btn-ghost btn-sm cat-inspect" data-id="' + c.id + '">Playbook</button></td></tr>';
      }).join('') + '</tbody></table>';

    document.querySelectorAll('.cat-inspect').forEach(function (b) {
      b.addEventListener('click', function () { openDrawer(b.getAttribute('data-id')); });
    });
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
      rows.map(function (r) {
        return '<tr><td>' + esc(r.m) + '</td><td class="num">' + esc(r.b) + '</td><td class="num"><strong>' + esc(r.s) + '</strong></td><td class="num" style="color:var(--emerald);font-weight:700;">' + esc(r.d) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function renderVendorsAndRegions(model) {
    document.getElementById('regionsTable').innerHTML =
      '<table><thead><tr><th>Region</th><th>POs</th><th>Spend (SAR M)</th><th>Maverick (SAR M)</th><th>Maverick %</th><th>LCGPA %</th></tr></thead><tbody>' +
      model.regions.map(function (r) {
        var cls = r.maverickPct > 38 ? 'badge-copper' : 'badge-teal';
        return '<tr><td><strong>' + esc(field(r, 'name')) + '</strong></td><td class="num">' + r.poCount.toLocaleString('en-US') + '</td><td class="num">' + r.spendM.toFixed(1) + 'M</td><td class="num">' + r.maverickM.toFixed(1) + 'M</td><td><span class="badge num ' + cls + '">' + r.maverickPct + '%</span></td><td class="num">' + r.lcgpaPct + '%</td></tr>';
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
        return '<tr><td><span class="badge badge-teal">' + w.wave + '</span></td><td class="num">' + w.count + '</td><td class="num">SAR ' + w.spendM.toFixed(1) + 'M</td><td class="num" style="color:var(--emerald);font-weight:700;">SAR ' + w.savingsM.toFixed(1) + 'M</td></tr>';
      }).join('') + '</tbody></table>';

    document.getElementById('formulaList').innerHTML = t('methFormulas').map(function (x) {
      return '<li>' + esc(x) + '</li>';
    }).join('');
    document.getElementById('authorCardTitle').textContent = t('authorCardTitle');
    document.getElementById('authorSummary').textContent = t('authorSummary');
    document.getElementById('disclaimerBox').textContent = field(data.meta, 'disclaimer');
  }

  function openDrawer(catId) {
    var model = Engine.computeSpend(data, {}, state.sim);
    var c = model.allCategories.find(function (x) { return x.id === catId; });
    if (!c) return;
    var html = '<div class="drawer-head"><div><span class="badge badge-teal">' + c.id + ' · ' + c.quadrant + ' · ' + c.wave + '</span>' +
      '<h3 style="margin:6px 0 0;color:var(--slate-dark);">' + esc(field(c, 'name')) + '</h3></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeDrawerBtn">' + esc(t('flashClose')) + '</button></div>' +
      '<p><strong>Spend:</strong> SAR ' + c.spendM.toFixed(1) + 'M (' + c.poCount + ' POs, ' + c.vendorCount + ' suppliers)</p>' +
      '<p><strong>Maverick Off-Contract:</strong> SAR ' + c.maverickM.toFixed(1) + 'M (' + c.maverickPct + '%)</p>' +
      '<p><strong>Tail Spend Pool:</strong> SAR ' + c.tailM.toFixed(1) + 'M | <strong>Price Leakage:</strong> SAR ' + c.varianceLeakM.toFixed(1) + 'M</p>' +
      '<p><strong>LCGPA Local Content:</strong> ' + c.lcgpaPct + '% → Target ' + c.simLcgpaPct + '%</p>' +
      '<div style="padding:12px;background:var(--teal-bg);border-radius:8px;margin-top:12px;"><strong>Sourcing Playbook Lever:</strong><br>' + esc(field(c, 'lever')) + '</div>' +
      '<div style="padding:12px;background:var(--emerald-bg);border-radius:8px;margin-top:10px;"><strong>Projected Net Cost-Out:</strong> <span class="num" style="color:var(--emerald);font-weight:700;">SAR ' + c.totalSavingsM.toFixed(2) + 'M (' + c.savingsPct + '%)</span></div>';

    var dr = document.getElementById('catDrawer');
    dr.innerHTML = html;
    document.getElementById('catDrawerBackdrop').classList.add('open');
    if (root.SpendMotion) root.SpendMotion.animateDrawerOpen(dr);
    document.getElementById('closeDrawerBtn').addEventListener('click', function () {
      document.getElementById('catDrawerBackdrop').classList.remove('open');
    });
  }

  function openFlashReport() {
    var model = Engine.computeSpend(data, state.filters, state.sim);
    var k = model.kpis;
    var html = '<div class="modal-actions no-print"><strong style="color:var(--slate-dark);">' + esc(t('flashTitle')) + '</strong>' +
      '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-primary btn-sm" id="printFlashBtn">' + esc(t('flashPrint')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="closeFlashBtn">' + esc(t('flashClose')) + '</button></div></div>' +
      '<h2 style="margin:0 0 6px;color:var(--slate-dark);">' + esc(t('flashTitle')) + '</h2>' +
      '<p style="margin:0 0 12px;font-size:12px;color:var(--muted);">Illustrative / Synthetic KSA Dataset · 10,000 POs · Abdulaziz Auqab Alharbi</p>' +
      '<p style="padding:10px 12px;background:var(--surface-alt);border-inline-start:4px solid var(--teal);font-weight:600;">' + esc(field(model, 'headline')) + '</p>' +
      '<div class="flash-grid">' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiGrossSpend')) + '</div><div class="kpi-value num" style="font-size:19px;">SAR ' + k.grossSpendM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiMaverick')) + '</div><div class="kpi-value num copper" style="font-size:19px;">SAR ' + k.maverickM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiSavings')) + '</div><div class="kpi-value num emerald" style="font-size:19px;">SAR ' + k.totalSavingsM.toFixed(1) + 'M</div></div>' +
      '<div class="flash-box"><div class="kpi-label">' + esc(t('kpiLcgpa')) + '</div><div class="kpi-value num teal" style="font-size:19px;">' + k.simLcgpaPct + '%</div></div></div>' +
      '<table><thead><tr><th>Wave</th><th>Categories</th><th>Spend</th><th>Projected Savings</th></tr></thead><tbody>' +
      model.waveRollup.map(function (w) {
        return '<tr><td><strong>' + w.wave + '</strong></td><td class="num">' + w.count + '</td><td class="num">SAR ' + w.spendM.toFixed(1) + 'M</td><td class="num">SAR ' + w.savingsM.toFixed(1) + 'M</td></tr>';
      }).join('') + '</tbody></table>';

    document.getElementById('flashModalContent').innerHTML = html;
    document.getElementById('flashModal').classList.add('open');
    document.getElementById('closeFlashBtn').addEventListener('click', function () { document.getElementById('flashModal').classList.remove('open'); });
    document.getElementById('printFlashBtn').addEventListener('click', function () { window.print(); });
  }

  function renderAll() {
    var model = Engine.computeSpend(data, state.filters, state.sim);
    document.getElementById('answerText').textContent = field(model, 'headline');
    renderKpis(model);
    Charts.renderWaterfall(document.getElementById('waterfallChart'), model, state.lang);
    Charts.renderCategoryBars(document.getElementById('categoryBarsChart'), model, state.lang, openDrawer);
    Charts.renderKraljic(document.getElementById('kraljicChart'), model, state.lang, openDrawer);
    renderKraljicTable(model);
    renderSimulator(model);
    renderVendorsAndRegions(model);
    renderMethodology(model);
    if (root.SpendMotion) root.SpendMotion.animateChartBars(document.getElementById('tab-overview'));
  }

  function syncSliders() {
    document.getElementById('slMav').value = state.sim.maverickCapturePct;
    document.getElementById('slTail').value = state.sim.tailConsolidationPct;
    document.getElementById('slPrice').value = state.sim.priceHarmonizationPct;
    document.getElementById('slLcgpa').value = state.sim.lcgpaTargetPct;
  }

  function bindEvents() {
    document.getElementById('btnLangToggle').addEventListener('click', function () {
      state.lang = state.lang === 'en' ? 'ar' : 'en';
      applyTranslations();
      renderAll();
    });
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.tab = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
        document.querySelectorAll('.tab-panel').forEach(function (p) {
          var act = p.id === 'tab-' + state.tab;
          p.classList.toggle('active', act);
          if (act && root.SpendMotion) root.SpendMotion.animateTabSwitch(p);
        });
      });
    });
    document.getElementById('filterQuadrant').addEventListener('change', function (e) { state.filters.quadrant = e.target.value; renderAll(); });
    document.getElementById('filterWave').addEventListener('change', function (e) { state.filters.wave = e.target.value; renderAll(); });
    document.getElementById('filterSearch').addEventListener('input', function (e) { state.filters.search = e.target.value; renderAll(); });
    document.getElementById('btnResetFilters').addEventListener('click', function () {
      state.filters = { quadrant: 'ALL', wave: 'ALL', search: '' };
      document.getElementById('filterQuadrant').value = 'ALL';
      document.getElementById('filterWave').value = 'ALL';
      document.getElementById('filterSearch').value = '';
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
        syncSliders();
        renderAll();
      });
    });

    document.getElementById('btnFlashReport').addEventListener('click', openFlashReport);
    document.getElementById('catDrawerBackdrop').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) e.currentTarget.classList.remove('open');
    });
    document.getElementById('flashModal').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) e.currentTarget.classList.remove('open');
    });
  }

  applyTranslations();
  syncSliders();
  bindEvents();
  renderAll();
  if (root.SpendMotion) root.SpendMotion.animateEntrance();
}(typeof self !== 'undefined' ? self : this));
