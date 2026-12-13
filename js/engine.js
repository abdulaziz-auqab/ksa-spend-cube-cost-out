(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SpendEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function r1(n) { return Math.round((n + Number.EPSILON) * 10) / 10; }
  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function computeSpend(data, filters, simState) {
    filters = filters || {};
    simState = simState || {};

    var quadrantFilter = filters.quadrant || 'ALL';
    var waveFilter = filters.wave || 'ALL';
    var search = (filters.search || '').trim().toLowerCase();

    var mavCapture = Math.max(0, Math.min(95, simState.maverickCapturePct !== undefined ? Number(simState.maverickCapturePct) : 65));
    var tailConsol = Math.max(0, Math.min(90, simState.tailConsolidationPct !== undefined ? Number(simState.tailConsolidationPct) : 60));
    var priceHarm = Math.max(0, Math.min(95, simState.priceHarmonizationPct !== undefined ? Number(simState.priceHarmonizationPct) : 65));
    var lcgpaTarget = Math.max(40, Math.min(80, simState.lcgpaTargetPct !== undefined ? Number(simState.lcgpaTargetPct) : 65));

    var allCats = data.categories.map(function (c) {
      var mavSav = r2(c.maverickM * (mavCapture / 100) * 0.18);
      var tailSav = r2(c.tailM * (tailConsol / 100) * 0.14);
      var priceSav = r2(c.varianceLeakM * (priceHarm / 100) * 0.75);
      var lcgpaGap = Math.max(0, lcgpaTarget - c.lcgpaPct);
      var lcgpaShiftM = r2(c.spendM * (lcgpaGap / 100));
      var lcgpaRebate = r2(lcgpaShiftM * 0.03);
      var totalSav = r2(mavSav + tailSav + priceSav + lcgpaRebate);
      var netSpendM = r2(Math.max(0, c.spendM - totalSav));
      var savingsPct = c.spendM > 0 ? r1((totalSav / c.spendM) * 100) : 0;

      return Object.assign({}, c, {
        mavSavingsM: mavSav,
        tailSavingsM: tailSav,
        priceSavingsM: priceSav,
        lcgpaRebateM: lcgpaRebate,
        lcgpaShiftM: lcgpaShiftM,
        totalSavingsM: totalSav,
        netSpendM: netSpendM,
        savingsPct: savingsPct,
        simLcgpaPct: Math.max(c.lcgpaPct, lcgpaTarget)
      });
    });

    var filteredCats = allCats.filter(function (c) {
      if (quadrantFilter !== 'ALL' && c.quadrant !== quadrantFilter) return false;
      if (waveFilter !== 'ALL' && c.wave !== waveFilter) return false;
      if (search) {
        var hay = (c.id + ' ' + c.name_en + ' ' + c.name_ar + ' ' + c.quadrant + ' ' + c.wave).toLowerCase();
        if (hay.indexOf(search) === -1) return false;
      }
      return true;
    });

    var grossSpendM = 0, maverickM = 0, tailM = 0, varianceM = 0;
    var mavSavSum = 0, tailSavSum = 0, priceSavSum = 0, lcgpaRebSum = 0;
    var poSum = 0, lcgpaWeighted = 0, simLcgpaWeighted = 0;

    filteredCats.forEach(function (c) {
      grossSpendM += c.spendM;
      maverickM += c.maverickM;
      tailM += c.tailM;
      varianceM += c.varianceLeakM;
      mavSavSum += c.mavSavingsM;
      tailSavSum += c.tailSavingsM;
      priceSavSum += c.priceSavingsM;
      lcgpaRebSum += c.lcgpaRebateM;
      poSum += c.poCount;
      lcgpaWeighted += c.spendM * c.lcgpaPct;
      simLcgpaWeighted += c.spendM * c.simLcgpaPct;
    });

    grossSpendM = r2(grossSpendM);
    maverickM = r2(maverickM);
    tailM = r2(tailM);
    varianceM = r2(varianceM);
    mavSavSum = r2(mavSavSum);
    tailSavSum = r2(tailSavSum);
    priceSavSum = r2(priceSavSum);
    lcgpaRebSum = r2(lcgpaRebSum);

    var totalSavingsM = r2(mavSavSum + tailSavSum + priceSavSum + lcgpaRebSum);
    var netSpendM = r2(Math.max(0, grossSpendM - totalSavingsM));
    var savingsPct = grossSpendM > 0 ? r1((totalSavingsM / grossSpendM) * 100) : 0;
    var maverickPct = grossSpendM > 0 ? r1((maverickM / grossSpendM) * 100) : 0;
    var baseLcgpaPct = grossSpendM > 0 ? r1(lcgpaWeighted / grossSpendM) : 0;
    var simLcgpaPct = grossSpendM > 0 ? r1(simLcgpaWeighted / grossSpendM) : 0;
    var localShiftM = r2(grossSpendM * (Math.max(0, simLcgpaPct - baseLcgpaPct) / 100));

    var s1 = r2(grossSpendM - mavSavSum);
    var s2 = r2(s1 - tailSavSum);
    var s3 = r2(s2 - priceSavSum);
    var waterfall = [
      { key: 'gross', type: 'total', start: 0, end: grossSpendM, value: grossSpendM },
      { key: 'maverick', type: 'delta', start: s1, end: grossSpendM, value: -mavSavSum },
      { key: 'tail', type: 'delta', start: s2, end: s1, value: -tailSavSum },
      { key: 'price', type: 'delta', start: s3, end: s2, value: -priceSavSum },
      { key: 'lcgpa', type: 'delta', start: netSpendM, end: s3, value: -lcgpaRebSum },
      { key: 'net', type: 'final', start: 0, end: netSpendM, value: netSpendM }
    ];

    var waveRollup = ['Wave 1', 'Wave 2', 'Wave 3'].map(function (w) {
      var list = filteredCats.filter(function (c) { return c.wave === w; });
      var sp = 0, sav = 0;
      list.forEach(function (c) { sp += c.spendM; sav += c.totalSavingsM; });
      return { wave: w, count: list.length, spendM: r2(sp), savingsM: r2(sav) };
    });

    var visibleCatIds = {};
    filteredCats.forEach(function (c) { visibleCatIds[c.id] = true; });
    var vendors = (data.topVendors || []).filter(function (v) { return visibleCatIds[v.categoryId]; });

    var headlineEn = 'Diagnostic Conclusion: Across ' + poSum.toLocaleString('en-US') + ' synthetic POs (SAR ' + grossSpendM.toFixed(1) + 'M spend), ' + maverickPct + '% (' + maverickM.toFixed(1) + 'M) is off-contract Maverick spend — targeted Wave 1–3 levers unlock SAR ' + totalSavingsM.toFixed(1) + 'M (' + savingsPct + '%) cost-out while lifting LCGPA local content from ' + baseLcgpaPct + '% to ' + simLcgpaPct + '%.';
    var headlineAr = 'الخلاصة التنفيذية: عبر ' + poSum.toLocaleString('en-US') + ' أمر شراء استرشادي (بإجمالي ' + grossSpendM.toFixed(1) + ' مليون ريال)، يبلغ الشراء خارج العقود ' + maverickPct + '% (' + maverickM.toFixed(1) + ' مليون ريال) — وتتيح حزم التفاوض وتوحيد الموردين تحقيق وفر قدره ' + totalSavingsM.toFixed(1) + ' مليون ريال (' + savingsPct + '%) مع رفع المحتوى المحلي إلى ' + simLcgpaPct + '%.';

    return {
      categories: filteredCats,
      allCategories: allCats,
      regions: data.regions || [],
      topVendors: vendors,
      waterfall: waterfall,
      waveRollup: waveRollup,
      headline_en: headlineEn,
      headline_ar: headlineAr,
      simParams: {
        maverickCapturePct: mavCapture,
        tailConsolidationPct: tailConsol,
        priceHarmonizationPct: priceHarm,
        lcgpaTargetPct: lcgpaTarget
      },
      kpis: {
        poCount: poSum,
        categoryCount: filteredCats.length,
        grossSpendM: grossSpendM,
        netSpendM: netSpendM,
        maverickM: maverickM,
        maverickPct: maverickPct,
        tailM: tailM,
        varianceM: varianceM,
        mavSavSumM: mavSavSum,
        tailSavSumM: tailSavSum,
        priceSavSumM: priceSavSum,
        lcgpaRebSumM: lcgpaRebSum,
        totalSavingsM: totalSavingsM,
        savingsPct: savingsPct,
        baseLcgpaPct: baseLcgpaPct,
        simLcgpaPct: simLcgpaPct,
        localShiftM: localShiftM
      }
    };
  }

  return {
    computeSpend: computeSpend
  };
}));
