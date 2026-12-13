#!/usr/bin/env python3
"""Generates a 10-slide 16:9 Procurement Cost-Out Executive Deck from data/spend_dataset.json."""
import html
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "spend_dataset.json"
ENGINE_PATH = ROOT / "js" / "engine.js"
DECK_HTML = ROOT / "docs" / "deck.html"
DECK_PDF = ROOT / "docs" / "KSA_Spend_Cube_Executive_Deck.pdf"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def compute_models() -> dict:
    script = f"""
    const fs = require('fs');
    const engine = require({json.dumps(str(ENGINE_PATH))});
    const data = JSON.parse(fs.readFileSync({json.dumps(str(DATA_PATH))}, 'utf8'));
    const base = engine.computeSpend(data, {{}}, {{maverickCapturePct:65, tailConsolidationPct:60, priceHarmonizationPct:65, lcgpaTargetPct:65}});
    const cons = engine.computeSpend(data, {{}}, {{maverickCapturePct:45, tailConsolidationPct:35, priceHarmonizationPct:40, lcgpaTargetPct:58}});
    const agg  = engine.computeSpend(data, {{}}, {{maverickCapturePct:85, tailConsolidationPct:80, priceHarmonizationPct:85, lcgpaTargetPct:72}});
    console.log(JSON.stringify({{base, cons, agg}}));
    """
    res = subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def e(x) -> str:
    return html.escape(str(x))


def svg_waterfall(base: dict) -> str:
    steps = base["waterfall"]
    labels = {
        "gross": "Gross Spend",
        "maverick": "Maverick Clawback",
        "tail": "Tail Consolidation",
        "price": "Price Variance",
        "lcgpa": "LCGPA Shift",
        "net": "Net Spend",
    }
    max_v = max(100.0, base["kpis"]["grossSpendM"] * 1.12)
    w, h = 880, 300
    pl, pr, pt, pb = 54, 20, 30, 50
    cw, ch = w - pl - pr, h - pt - pb
    sw = cw / len(steps)
    bw = 74

    def yp(v):
        return pt + ch - (max(0.0, v) / max_v) * ch

    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;">']
    for g in range(5):
        gv = round((max_v / 4) * g)
        gy = yp(gv)
        out.append(f'<line x1="{pl}" y1="{gy:.1f}" x2="{w-pr}" y2="{gy:.1f}" stroke="#E2E8F0" stroke-dasharray="3,3"/>')
        out.append(f'<text x="{pl-8}" y="{gy+4:.1f}" text-anchor="end" font-size="11" fill="#64748B">{gv}</text>')

    for idx, st in enumerate(steps):
        cx = pl + idx * sw + sw / 2
        x = cx - bw / 2
        top = yp(max(st["start"], st["end"]))
        bot = yp(min(st["start"], st["end"]))
        bh = max(4, bot - top)
        col = "#0F172A" if st["type"] == "total" else ("#059669" if st["type"] == "delta" else "#0F766E")
        if idx > 0:
            prev = steps[idx - 1]
            py = yp(prev["start"] if prev["type"] == "delta" else prev["end"])
            px = pl + (idx - 1) * sw + sw / 2 + bw / 2
            out.append(f'<line x1="{px:.1f}" y1="{py:.1f}" x2="{x:.1f}" y2="{py:.1f}" stroke="#94A3B8" stroke-dasharray="3,2"/>')
        out.append(f'<rect x="{x:.1f}" y="{top:.1f}" width="{bw}" height="{bh:.1f}" rx="4" fill="{col}"/>')
        out.append(f'<text x="{cx:.1f}" y="{top-8:.1f}" text-anchor="middle" font-size="12" font-weight="700" fill="{col}">{st["value"]:.1f}M</text>')
        out.append(f'<text x="{cx:.1f}" y="{h-22}" text-anchor="middle" font-size="11" font-weight="600" fill="#1E293B">{e(labels[st["key"]])}</text>')
    out.append("</svg>")
    return "".join(out)


def svg_kraljic(cats: list) -> str:
    w, h = 860, 320
    pl, pr, pt, pb = 54, 24, 24, 42
    cw, ch = w - pl - pr, h - pt - pb
    mx, my = pl + cw / 2, pt + ch / 2
    qcol = {"Strategic": "#0F172A", "Bottleneck": "#C2410C", "Leverage": "#0F766E", "Non-Critical": "#64748B"}
    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;max-height:105mm;height:auto;display:block;">']
    out.append(f'<rect x="{pl}" y="{pt}" width="{cw/2}" height="{ch/2}" fill="#F0FDFA" stroke="#CBD5E1"/>')
    out.append(f'<rect x="{mx}" y="{pt}" width="{cw/2}" height="{ch/2}" fill="#EFF6FF" stroke="#CBD5E1"/>')
    out.append(f'<rect x="{pl}" y="{my}" width="{cw/2}" height="{ch/2}" fill="#F8FAFC" stroke="#CBD5E1"/>')
    out.append(f'<rect x="{mx}" y="{my}" width="{cw/2}" height="{ch/2}" fill="#FFF7ED" stroke="#CBD5E1"/>')
    out.append(f'<text x="{pl+10}" y="{pt+18}" font-size="11" font-weight="700" fill="#0F766E">LEVERAGE</text>')
    out.append(f'<text x="{w-pr-10}" y="{pt+18}" text-anchor="end" font-size="11" font-weight="700" fill="#0F172A">STRATEGIC</text>')
    out.append(f'<text x="{pl+10}" y="{h-pb-10}" font-size="11" font-weight="700" fill="#64748B">NON-CRITICAL</text>')
    out.append(f'<text x="{w-pr-10}" y="{h-pb-10}" text-anchor="end" font-size="11" font-weight="700" fill="#C2410C">BOTTLENECK</text>')
    for c in cats:
        x = pl + (c["supplyRisk"] / 100.0) * cw
        y = pt + ch - (c["profitImpact"] / 100.0) * ch
        r = max(13, (c["spendM"] ** 0.5) * 2.5)
        col = qcol.get(c["quadrant"], "#0F766E")
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{col}" fill-opacity="0.88" stroke="#fff" stroke-width="2"/>')
        out.append(f'<text x="{x:.1f}" y="{y+4:.1f}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#fff">{c["id"].replace("CAT-","C")}</text>')
        out.append(f'<text x="{x:.1f}" y="{y+r+11:.1f}" text-anchor="middle" font-size="9" font-weight="600" fill="#0F172A">{c["spendM"]:.0f}M</text>')
    out.append(f'<text x="{mx}" y="{h-12}" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">Supply Market Risk →</text>')
    out.append("</svg>")
    return "".join(out)


def slide_wrap(num: int, kicker: str, title: str, body: str) -> str:
    return f"""
    <section class="slide">
      <div class="s-head"><div class="s-kicker">{e(kicker)}</div><h2 class="s-title">{e(title)}</h2></div>
      <div class="s-body">{body}</div>
      <div class="s-foot"><span>KSA Spend Cube &amp; Cost-Out Diagnostic (Illustrative / Synthetic KSA Dataset) · Abdulaziz Auqab Alharbi</span><span class="num">Slide {num} / 10</span></div>
    </section>
    """


def build_html(data: dict, models: dict) -> str:
    base, cons, agg = models["base"], models["cons"], models["agg"]
    k = base["kpis"]
    cats = base["categories"]
    regs = base["regions"]
    waves = base["waveRollup"]

    css = """
    @page { size: 338.67mm 190.5mm; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: 'Inter', Arial, sans-serif; color: #0F172A; background: #fff; }
    .slide { width: 338.67mm; height: 190.5mm; padding: 13mm 16mm 10mm; position: relative; overflow: hidden; page-break-after: always; display: flex; flex-direction: column; justify-content: space-between; background: #fff; }
    .slide:last-child { page-break-after: auto; }
    .cover {
      background-color: #0F172A;
      background-image: linear-gradient(96deg, rgba(15,23,42,0.94) 0%, rgba(15,23,42,0.80) 56%, rgba(15,118,110,0.52) 100%), url('../assets/hero-spend-supply.jpg');
      background-size: cover; background-position: center; color: #fff; justify-content: center; padding: 20mm 22mm;
    }
    .cover-tag { display: inline-block; padding: 4px 12px; border: 1px solid rgba(255,255,255,0.35); border-radius: 999px; font-size: 10.5pt; font-weight: 600; margin-bottom: 14px; color: #99F6E4; }
    .cover h1 { font-size: 31pt; line-height: 1.15; margin: 0 0 12px; font-weight: 700; max-width: 84%; }
    .cover p { font-size: 13.5pt; color: #CBD5E1; max-width: 78%; line-height: 1.5; margin: 0 0 26px; }
    .cover-meta { display: flex; gap: 34px; border-top: 1px solid rgba(255,255,255,0.25); padding-top: 16px; font-size: 10.5pt; color: #E2E8F0; }
    .s-head { border-bottom: 2px solid #0F172A; padding-bottom: 6px; margin-bottom: 10px; }
    .s-kicker { font-size: 9pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #0F766E; margin-bottom: 3px; }
    .s-title { font-size: 17.5pt; font-weight: 700; color: #0F172A; margin: 0; line-height: 1.2; }
    .s-body { flex: 1; display: flex; flex-direction: column; gap: 10px; overflow: hidden; }
    .s-foot { border-top: 1px solid #E2E8F0; padding-top: 5px; display: flex; justify-content: space-between; font-size: 8.5pt; color: #64748B; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .grid-2-eq { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .box { border: 1px solid #E2E8F0; border-radius: 8px; padding: 11px 13px; background: #F8FAFC; }
    .box-white { border: 1px solid #CBD5E1; border-radius: 8px; padding: 11px 13px; background: #fff; }
    .b-teal { border-top: 4px solid #0F766E; } .b-cop { border-top: 4px solid #C2410C; } .b-em { border-top: 4px solid #059669; } .b-sl { border-top: 4px solid #0F172A; }
    .big-num { font-size: 21pt; font-weight: 700; color: #0F172A; margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 9pt; }
    th { background: #0F172A; color: #fff; text-align: left; padding: 6px 8px; font-weight: 600; }
    td { padding: 5.5px 8px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
    tr:nth-child(even) td { background: #F8FAFC; }
    .pill { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 8pt; font-weight: 700; }
    .p-tl { background: #F0FDFA; color: #0F766E; } .p-cp { background: #FFF7ED; color: #C2410C; } .p-em { background: #ECFDF5; color: #059669; }
    ul.clean { margin: 4px 0 0; padding-left: 16px; display: grid; gap: 5px; font-size: 9.5pt; color: #334155; }
    .num { font-variant-numeric: tabular-nums; }
    """

    slides = []
    slides.append(f"""
    <section class="slide cover">
      <div>
        <div class="cover-tag">KSA SPEND CUBE &amp; COST-OUT DIAGNOSTIC · ILLUSTRATIVE SYNTHETIC KSA DATASET</div>
        <h1>Unlocking SAR {k['totalSavingsM']:.1f}M in Addressable Procurement Cost-Out</h1>
        <p>A 10,000-purchase-order diagnostic across SAR {k['grossSpendM']:.1f}M spend, 8 categories, and 185 suppliers — integrating Kraljic 2×2 sourcing strategies, Maverick spend clawback, and LCGPA local content uplift.</p>
        <div class="cover-meta">
          <div><strong>Prepared by</strong><br>Abdulaziz Auqab Alharbi</div>
          <div><strong>Scope</strong><br>10,000 Synthetic POs · 4 KSA Regions</div>
          <div><strong>Visuals</strong><br>Conceptual Visuals · Seed 203002</div>
          <div><strong>Contact</strong><br>abdulaziz.au.alharbi@gmail.com</div>
        </div>
      </div>
    </section>
    """)

    slides.append(slide_wrap(2, "Executive Summary · Answer-First", f"SAR {k['maverickM']:.1f}M ({k['maverickPct']}%) of spend sits off-contract; Wave 1–3 levers capture SAR {k['totalSavingsM']:.1f}M ({k['savingsPct']}%) cost-out", f"""
    <div class="grid-4">
      <div class="box b-sl"><div style="font-size:9pt;color:#475569;font-weight:600;">Analyzed Gross Spend</div><div class="big-num num">SAR {k['grossSpendM']:.1f}M</div><div style="font-size:8.5pt;color:#64748B;">10,000 POs · 185 vendors</div></div>
      <div class="box b-cop"><div style="font-size:9pt;color:#475569;font-weight:600;">Maverick Off-Contract</div><div class="big-num num" style="color:#C2410C;">SAR {k['maverickM']:.1f}M</div><div style="font-size:8.5pt;color:#64748B;">{k['maverickPct']}% outside framework</div></div>
      <div class="box b-em"><div style="font-size:9pt;color:#475569;font-weight:600;">Addressable Cost-Out</div><div class="big-num num" style="color:#059669;">SAR {k['totalSavingsM']:.1f}M</div><div style="font-size:8.5pt;color:#64748B;">{k['savingsPct']}% net spend reduction</div></div>
      <div class="box b-teal"><div style="font-size:9pt;color:#475569;font-weight:600;">LCGPA Target Lift</div><div class="big-num num" style="color:#0F766E;">{k['baseLcgpaPct']}% → {k['simLcgpaPct']}%</div><div style="font-size:8.5pt;color:#64748B;">Local Saudi supplier shift</div></div>
    </div>
    <div class="grid-2-eq">
      <div class="box-white"><h3 style="margin:0 0 6px;font-size:11pt;color:#0F172A;">SCQA Framing</h3><ul class="clean">
        <li><strong>Situation:</strong> SAR {k['grossSpendM']:.1f}M flows across 8 procurement categories and 4 Saudi regions.</li>
        <li><strong>Complication:</strong> {k['maverickPct']}% maverick purchasing and {data['meta']['tailVendorCount']} tail vendors erode unit-price discipline.</li>
        <li><strong>Question:</strong> Which sourcing waves maximize hard SAR savings while raising LCGPA compliance?</li>
        <li><strong>Answer:</strong> Enforce ERP PO blocks in Wave 1 (FM &amp; MRO), consolidate tail catalogs in Wave 2, and re-index Strategic/Bottleneck SLAs in Wave 3.</li>
      </ul></div>
      <div class="box-white"><h3 style="margin:0 0 6px;font-size:11pt;color:#0F172A;">3 Immediate CFO / CPO Actions</h3><ul class="clean">
        <li><strong>1. Maverick Freeze:</strong> Block non-catalog POs &gt; SAR 25k to recover SAR {k['mavSavSumM']:.1f}M.</li>
        <li><strong>2. Regional Price Clawback:</strong> Harmonize MRO &amp; FM rate cards across 4 regions for SAR {k['priceSavSumM']:.1f}M.</li>
        <li><strong>3. Tail Consolidation:</strong> Collapse 123 tail vendors into 2 national punchout catalogs (SAR {k['tailSavSumM']:.1f}M).</li>
      </ul></div>
    </div>
    """))

    cat_rows = "".join(
        f"<tr><td><strong>{c['id']}</strong></td><td>{e(c['name_en'])}</td><td><span class='pill p-tl'>{c['quadrant']}</span></td><td class='num'>{c['poCount']}</td><td class='num'>SAR {c['spendM']:.1f}M</td><td class='num'>{c['maverickPct']}%</td><td class='num'>{c['lcgpaPct']}%</td><td class='num' style='color:#059669;font-weight:700;'>SAR {c['totalSavingsM']:.1f}M</td></tr>"
        for c in cats
    )
    slides.append(slide_wrap(3, "Spend Cube Baseline · 8 MECE Categories", "Two Leverage categories (FM & MRO) and Heavy Fleet account for 53% of spend and 62% of quick-win savings", f"""
    <table><thead><tr><th>ID</th><th>Category</th><th>Kraljic</th><th>POs</th><th>Gross Spend</th><th>Maverick %</th><th>LCGPA %</th><th>Target Savings</th></tr></thead><tbody>{cat_rows}</tbody></table>
    <div class="box"><strong>Key Insight:</strong> Categories CAT-03 (Facilities Management) and CAT-04 (Industrial MRO) combine high spend (SAR 156M combined) with 39%–46% maverick leakage, making them ideal Wave 1 targets.</div>
    """))

    slides.append(slide_wrap(4, "Savings Waterfall Bridge", f"Reconciled levers reduce gross spend from SAR {k['grossSpendM']:.1f}M to SAR {k['netSpendM']:.1f}M net ({k['savingsPct']}% cost-out)", f"""
    <div class="box-white">{svg_waterfall(base)}</div>
    <div class="grid-3">
      <div class="box b-em"><strong>Maverick Clawback: SAR {k['mavSavSumM']:.1f}M</strong><br><span style="font-size:8.8pt;color:#475569;">Recaptures 18% off-contract premium at 65% framework enforcement.</span></div>
      <div class="box b-teal"><strong>Price Variance: SAR {k['priceSavSumM']:.1f}M</strong><br><span style="font-size:8.8pt;color:#475569;">Eliminates inter-regional SKU price gaps via central rate cards.</span></div>
      <div class="box b-cop"><strong>Tail + LCGPA: SAR {k['tailSavSumM'] + k['lcgpaRebSumM']:.1f}M</strong><br><span style="font-size:8.8pt;color:#475569;">Volume rebates from vendor consolidation and qualified local sourcing.</span></div>
    </div>
    """))

    slides.append(slide_wrap(5, "Kraljic 2×2 Sourcing Portfolio", "Category placement dictates tailored levers: competitive re-tenders in Leverage vs. dual-sourcing in Bottleneck", f"""
    <div class="box-white">{svg_kraljic(cats)}</div>
    <div class="grid-2-eq">
      <div class="box b-teal"><strong>Leverage &amp; Non-Critical (CAT-03, 04, 07, 08):</strong> High supplier availability enables aggressive e-auctions, catalog consolidation, and rapid Wave 1–2 savings.</div>
      <div class="box b-cop"><strong>Strategic &amp; Bottleneck (CAT-01, 02, 05, 06):</strong> Focus on SLA indexing, enterprise license true-ups, and qualifying local LCGPA backup suppliers.</div>
    </div>
    """))

    reg_rows = "".join(
        f"<tr><td><strong>{e(r['name_en'])}</strong></td><td class='num'>{r['poCount']:,}</td><td class='num'>SAR {r['spendM']:.1f}M</td><td class='num'>SAR {r['maverickM']:.1f}M</td><td class='num'><span class='pill p-cp'>{r['maverickPct']}%</span></td><td class='num'>{r['lcgpaPct']}%</td></tr>"
        for r in regs
    )
    slides.append(slide_wrap(6, "Maverick & Regional Leakage", "Outlying regions exhibit up to 44% off-contract maverick purchasing, nearly 2x Riyadh HQ rates", f"""
    <table><thead><tr><th>KSA Region</th><th>PO Count</th><th>Spend</th><th>Maverick Spend</th><th>Maverick Rate</th><th>Baseline LCGPA</th></tr></thead><tbody>{reg_rows}</tbody></table>
    <div style="display:grid;grid-template-columns:2.2fr 1fr;gap:12px;align-items:stretch;">
      <div class="box"><strong>Diagnosis:</strong> While Riyadh HQ holds ~44% of spend with tighter contract discipline, outlying branches rely on ad-hoc local POs. Deploying a unified ERP punchout catalog immediately curbs regional price dispersion.</div>
      <div style="border-radius:8px;overflow:hidden;border:1px solid #CBD5E1;height:28mm;position:relative;"><img src="../assets/spend-diorama.jpg" alt="Supply Chain Conceptual Visual" style="width:100%;height:100%;object-fit:cover;display:block;"><span style="position:absolute;bottom:3px;right:5px;font-size:6.5pt;color:#E2E8F0;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:4px;">Conceptual Visual</span></div>
    </div>
    """))

    v_rows = "".join(
        f"<tr><td class='num'><strong>{v['id']}</strong></td><td>{e(v['name_en'])}</td><td class='num'>{v['categoryId']}</td><td class='num'>{v['poCount']}</td><td class='num'>SAR {v['spendM']:.2f}M</td><td class='num'>SAR {v['maverickM']:.2f}M</td><td class='num'>{v['lcgpaPct']}%</td></tr>"
        for v in data["topVendors"][:8]
    )
    slides.append(slide_wrap(7, "Supplier Fragmentation & Tail-Spend", f"{data['meta']['tailVendorCount']} small vendors (< SAR 1.5M/yr) account for 66% of supplier count but only SAR {k['tailM']:.1f}M spend", f"""
    <table><thead><tr><th>Vendor ID</th><th>Top Supplier Sample</th><th>Category</th><th>POs</th><th>Spend</th><th>Maverick</th><th>LCGPA</th></tr></thead><tbody>{v_rows}</tbody></table>
    <div class="box"><strong>Consolidation Opportunity:</strong> Retiring the bottom 123 fragmented tail suppliers into 2 national punchout agreements cuts PO processing overhead by ~4,200 transactions/year and saves SAR {k['tailSavSumM']:.1f}M.</div>
    """))

    slides.append(slide_wrap(8, "LCGPA Local Content Uplift", f"Raising portfolio LCGPA from {k['baseLcgpaPct']}% to {k['simLcgpaPct']}% shifts SAR {k['localShiftM']:.1f}M toward Vision 2030 Saudi suppliers", f"""
    <div class="grid-3">
      <div class="box b-sl"><strong>Baseline LCGPA</strong><div class="big-num num">{k['baseLcgpaPct']}%</div><span style="font-size:8.8pt;color:#475569;">Lowest in IT Cloud (34%) &amp; Calibration (43%).</span></div>
      <div class="box b-teal"><strong>Target Mandate</strong><div class="big-num num" style="color:#0F766E;">{k['simLcgpaPct']}%</div><span style="font-size:8.8pt;color:#475569;">Achieved via Saudi FM, MRO &amp; SME calibration partners.</span></div>
      <div class="box b-em"><strong>Local Spend Shift</strong><div class="big-num num" style="color:#059669;">SAR {k['localShiftM']:.1f}M</div><span style="font-size:8.8pt;color:#475569;">Direct boost to national Vision 2030 scoring.</span></div>
    </div>
    <div class="box-white"><h3 style="margin:0 0 6px;font-size:10.5pt;">Category-Specific Local Content Actions</h3><ul class="clean">
      <li><strong>Sovereign Cloud &amp; Local Integrators (CAT-02):</strong> Shift managed-service layers to certified Saudi IT partners.</li>
      <li><strong>SME Calibration Onboarding (CAT-05):</strong> Provide 60-day LCGPA certification onboarding for regional workshops.</li>
      <li><strong>Tender Weighting:</strong> Apply 10% price-preference evaluation weighting for certified Saudi SMEs in Wave 2 RFPs.</li>
    </ul></div>
    """))

    scen_rows = "".join(
        f"<tr><td><strong>{nm}</strong></td><td class='num'>SAR {m['kpis']['netSpendM']:.1f}M</td><td class='num' style='color:#059669;font-weight:700;'>SAR {m['kpis']['totalSavingsM']:.1f}M</td><td class='num'>{m['kpis']['savingsPct']}%</td><td class='num'>{m['kpis']['simLcgpaPct']}%</td></tr>"
        for nm, m in [("Conservative (Wave 1 Quick Wins)", cons), ("Balanced Target Mandate (Recommended)", base), ("Aggressive Full Transformation", agg)]
    )
    slides.append(slide_wrap(9, "Negotiation Sensitivity Scenarios", f"Even under conservative enforcement, procurement captures SAR {cons['kpis']['totalSavingsM']:.1f}M; full mandate reaches SAR {agg['kpis']['totalSavingsM']:.1f}M", f"""
    <table><thead><tr><th>Negotiation Scenario</th><th>Net Spend</th><th>Total Cost-Out</th><th>Savings %</th><th>LCGPA Target</th></tr></thead><tbody>{scen_rows}</tbody></table>
    <div class="box"><strong>Recommendation:</strong> Lock the <strong>Balanced Target Mandate (SAR {k['totalSavingsM']:.1f}M / {k['savingsPct']}%)</strong> into FY2027 budget baselines while preserving upside from Wave 3 Strategic contracts.</div>
    """))

    w_rows = "".join(
        f"<div class='box b-teal'><div class='pill p-tl' style='margin-bottom:6px;'>{w['wave'].upper()}</div><div class='big-num num' style='font-size:18pt;color:#059669;'>SAR {w['savingsM']:.1f}M</div><div style='font-size:9pt;color:#334155;'><strong>{w['count']} Categories</strong> · SAR {w['spendM']:.1f}M Spend</div></div>"
        for w in waves
    )
    slides.append(slide_wrap(10, "Implementation Roadmap · Wave 1–3", "Phased 16-week sourcing roadmap delivers 60% of savings in Wave 1 & Wave 2 quick wins", f"""
    <div class="grid-3">{w_rows}</div>
    <div class="box-white"><h3 style="margin:0 0 6px;font-size:10.5pt;">16-Week Execution Milestones</h3><ul class="clean">
      <li><strong>Weeks 1–4 (Wave 1):</strong> Enforce ERP PO block &gt; SAR 25k; launch FM &amp; Industrial MRO regional RFPs.</li>
      <li><strong>Weeks 5–10 (Wave 2):</strong> Deploy 2 national e-catalogs retiring 123 tail vendors; standardize consulting rate cards.</li>
      <li><strong>Weeks 11–16 (Wave 3):</strong> Renegotiate Heavy Fleet fuel SLAs, software true-ups, and LCGPA dual-sourcing.</li>
    </ul></div>
    """))

    return f"<!doctype html><html lang='en'><head><meta charset='utf-8'><title>KSA Spend Cube Executive Deck</title><style>{css}</style></head><body>{''.join(slides)}</body></html>"


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    models = compute_models()
    DECK_HTML.parent.mkdir(parents=True, exist_ok=True)
    DECK_HTML.write_text(build_html(data, models), encoding="utf-8")
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={DECK_PDF}", f"file://{DECK_HTML}"], check=True, capture_output=True)
    print(f"Generated {DECK_PDF.relative_to(ROOT)} ({DECK_PDF.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
