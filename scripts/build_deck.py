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


def svg_harvey(pct: int, size: int = 15, color: str = "#0F172A") -> str:
    r = size / 2 - 1.5
    cx = cy = size / 2
    inner = f'<circle cx="{cx}" cy="{cy}" r="{r:.1f}" fill="#FFFFFF" stroke="{color}" stroke-width="1.4"/>'
    if pct >= 100:
        inner = f'<circle cx="{cx}" cy="{cy}" r="{r:.1f}" fill="{color}" stroke="{color}" stroke-width="1.4"/>'
    elif pct == 75:
        inner += f'<path d="M{cx},{cy} L{cx},{cy-r} A{r},{r} 0 1,1 {cx-r},{cy} Z" fill="{color}"/>'
    elif pct == 50:
        inner += f'<path d="M{cx},{cy} L{cx},{cy-r} A{r},{r} 0 0,1 {cx},{cy+r} Z" fill="{color}"/>'
    elif pct == 25:
        inner += f'<path d="M{cx},{cy} L{cx},{cy-r} A{r},{r} 0 0,1 {cx+r},{cy} Z" fill="{color}"/>'
    return f'<svg width="{size}" height="{size}" viewBox="0 0 {size} {size}" style="vertical-align:middle;display:inline-block;">{inner}</svg>'


def svg_waterfall_mini(base: dict) -> str:
    steps = base["waterfall"]
    labels = {
        "gross": "Gross",
        "maverick": "Mav.",
        "tail": "Tail",
        "price": "Price",
        "lcgpa": "LCGPA",
        "net": "Net",
    }
    max_v = max(100.0, base["kpis"]["grossSpendM"] * 1.12)
    w, h = 380, 175
    pl, pr, pt, pb = 14, 12, 22, 28
    cw, ch = w - pl - pr, h - pt - pb
    sw = cw / len(steps)
    bw = 36

    def yp(v):
        return pt + ch - (max(0.0, v) / max_v) * ch

    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;display:block;">']
    for idx, st in enumerate(steps):
        cx = pl + idx * sw + sw / 2
        x = cx - bw / 2
        top = yp(max(st["start"], st["end"]))
        bot = yp(min(st["start"], st["end"]))
        bh = max(4, bot - top)
        col = "#0F172A" if st["type"] == "total" else ("#0F766E" if st["type"] == "delta" else "#059669")
        if idx > 0:
            prev = steps[idx - 1]
            py = yp(prev["start"] if prev["type"] == "delta" else prev["end"])
            px = pl + (idx - 1) * sw + sw / 2 + bw / 2
            out.append(f'<line x1="{px:.1f}" y1="{py:.1f}" x2="{x:.1f}" y2="{py:.1f}" stroke="#CBD5E1" stroke-dasharray="2,2"/>')
        out.append(f'<rect x="{x:.1f}" y="{top:.1f}" width="{bw}" height="{bh:.1f}" rx="3" fill="{col}"/>')
        out.append(f'<text x="{cx:.1f}" y="{top-5:.1f}" text-anchor="middle" font-size="8.5" font-weight="700" fill="{col}">{st["value"]:.1f}M</text>')
        out.append(f'<text x="{cx:.1f}" y="{h-10}" text-anchor="middle" font-size="8.5" font-weight="600" fill="#475569">{e(labels[st["key"]])}</text>')
    out.append("</svg>")
    return "".join(out)


def svg_spend_sankey(base: dict) -> str:
    cats = base.get("allCategories") or base.get("categories") or []
    quad_meta = [
        ("Leverage", "#0F766E"),
        ("Strategic", "#0F172A"),
        ("Bottleneck", "#92400E"),
        ("Non-Critical", "#047857"),
    ]
    q_data = []
    for qname, col in quad_meta:
        lst = [c for c in cats if c["quadrant"] == qname]
        sp = sum(c["spendM"] for c in lst)
        mav = sum(c["maverickM"] for c in lst)
        sav = sum(c["totalSavingsM"] for c in lst)
        mav_sav = sum(min(c["maverickM"], c.get("mavSavingsM", 0)) for c in lst)
        comp = max(0.0, sp - mav)
        comp_sav = min(comp, max(0.0, sav - mav_sav))
        q_data.append({"name": qname, "col": col, "spend": sp, "comp": comp, "mav": mav, "sav": sav, "mav_sav": mav_sav, "comp_sav": comp_sav})

    tot_spend = max(1.0, sum(q["spend"] for q in q_data))
    tot_comp = sum(q["comp"] for q in q_data)
    tot_mav = sum(q["mav"] for q in q_data)
    tot_sav = sum(q["sav"] for q in q_data)
    tot_net = max(0.0, tot_spend - tot_sav)
    comp_sav_tot = sum(q["comp_sav"] for q in q_data)
    mav_sav_tot = sum(q["mav_sav"] for q in q_data)

    w, h = 920, 175
    lx, mx, rx, nw = 165, 450, 725, 18
    scale = 122.0 / tot_spend

    q_pos = {}
    cy = 10.0
    for q in q_data:
        bh = max(14.0, q["spend"] * scale)
        q_pos[q["name"]] = {"y": cy, "h": bh, "cur": cy, "q": q}
        cy += bh + 9.0

    mid_nodes = [
        {"key": "comp", "label": "Contract-Compliant Spend", "val": tot_comp, "col": "#0F766E"},
        {"key": "mav", "label": "Maverick Off-Contract", "val": tot_mav, "col": "#92400E"},
    ]
    m_pos = {}
    cy = 14.0
    for m in mid_nodes:
        bh = max(18.0, m["val"] * scale)
        m_pos[m["key"]] = {"y": cy, "h": bh, "inCur": cy, "outCur": cy, "m": m}
        cy += bh + 18.0

    out_nodes = [
        {"key": "net", "label": "Net Optimized Spend", "val": tot_net, "col": "#0F172A"},
        {"key": "sav", "label": "Addressable Cost-Out", "val": tot_sav, "col": "#047857"},
    ]
    o_pos = {}
    cy = 14.0
    for o in out_nodes:
        bh = max(16.0, o["val"] * scale)
        o_pos[o["key"]] = {"y": cy, "h": bh, "cur": cy, "o": o}
        cy += bh + 18.0

    def ribbon(x0, y0, h0, x1, y1, h1, col, op=0.30):
        mx1, mx2 = x0 + (x1 - x0) * 0.45, x1 - (x1 - x0) * 0.45
        return f'<path d="M{x0:.1f},{y0:.1f} C{mx1:.1f},{y0:.1f} {mx2:.1f},{y1:.1f} {x1:.1f},{y1:.1f} L{x1:.1f},{y1+h1:.1f} C{mx2:.1f},{y1+h1:.1f} {mx1:.1f},{y0+h0:.1f} {x0:.1f},{y0+h0:.1f} Z" fill="{col}" fill-opacity="{op}"/>'

    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;display:block;">']
    for q in q_data:
        qp = q_pos[q["name"]]
        for mkey, val in [("comp", q["comp"]), ("mav", q["mav"])]:
            mp = m_pos[mkey]
            rh = max(2.5, val * scale)
            out.append(ribbon(lx + nw, qp["cur"], rh, mx, mp["inCur"], rh, mp["m"]["col"]))
            qp["cur"] += rh
            mp["inCur"] += rh

    for mkey, okey, val, col in [
        ("comp", "net", tot_comp - comp_sav_tot, "#0F766E"),
        ("comp", "sav", comp_sav_tot, "#047857"),
        ("mav", "net", tot_mav - mav_sav_tot, "#92400E"),
        ("mav", "sav", mav_sav_tot, "#047857"),
    ]:
        if val <= 0.1:
            continue
        mp, op = m_pos[mkey], o_pos[okey]
        rh = max(2.5, val * scale)
        out.append(ribbon(mx + nw, mp["outCur"], rh, rx, op["cur"], rh, col))
        mp["outCur"] += rh
        op["cur"] += rh

    for q in q_data:
        qp = q_pos[q["name"]]
        out.append(f'<rect x="{lx}" y="{qp["y"]:.1f}" width="{nw}" height="{qp["h"]:.1f}" rx="4" fill="{q["col"]}"/>')
        out.append(f'<text x="{lx-8}" y="{qp["y"]+qp["h"]/2-2:.1f}" text-anchor="end" font-size="9.5" font-weight="700" fill="#0F172A">{q["name"]}</text>')
        out.append(f'<text x="{lx-8}" y="{qp["y"]+qp["h"]/2+9:.1f}" text-anchor="end" font-size="8.5" fill="#475569">SAR {q["spend"]:.1f}M</text>')

    for m in mid_nodes:
        mp = m_pos[m["key"]]
        my = mp["y"] + mp["h"] / 2
        out.append(f'<rect x="{mx}" y="{mp["y"]:.1f}" width="{nw}" height="{mp["h"]:.1f}" rx="4" fill="{m["col"]}"/>')
        out.append(f'<rect x="{mx+nw/2-78:.1f}" y="{my-14:.1f}" width="156" height="28" rx="6" fill="#FFFFFF" fill-opacity="0.95" stroke="#CBD5E1"/>')
        out.append(f'<text x="{mx+nw/2}" y="{my-2:.1f}" text-anchor="middle" font-size="9.2" font-weight="700" fill="#0F172A">{e(m["label"])}</text>')
        out.append(f'<text x="{mx+nw/2}" y="{my+9:.1f}" text-anchor="middle" font-size="8.8" font-weight="700" fill="{m["col"]}">SAR {m["val"]:.1f}M ({round(m["val"]/tot_spend*100)}%)</text>')

    for o in out_nodes:
        op = o_pos[o["key"]]
        oy = op["y"] + op["h"] / 2
        out.append(f'<rect x="{rx}" y="{op["y"]:.1f}" width="{nw}" height="{op["h"]:.1f}" rx="4" fill="{o["col"]}"/>')
        out.append(f'<text x="{rx+nw+8}" y="{oy-2:.1f}" text-anchor="start" font-size="9.5" font-weight="700" fill="#0F172A">{e(o["label"])}</text>')
        out.append(f'<text x="{rx+nw+8}" y="{oy+9:.1f}" text-anchor="start" font-size="9" font-weight="700" fill="{o["col"]}">SAR {o["val"]:.1f}M ({round(o["val"]/tot_spend*100)}%)</text>')

    out.append("</svg>")
    return "".join(out)


def svg_chevrons() -> str:
    w, h = 920, 48
    waves = [
        ("WAVE 1 · WEEKS 1–4", "Maverick Freeze & Regional RFPs", "#0F766E"),
        ("WAVE 2 · WEEKS 5–10", "Tail E-Catalogs & Rate Cards", "#0F172A"),
        ("WAVE 3 · WEEKS 11–16", "Strategic SLAs & LCGPA Shifts", "#047857"),
    ]
    cw, gap, tip = 296, 12, 16
    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;display:block;margin-bottom:4px;">']
    for idx, (tag, sub, col) in enumerate(waves):
        x = idx * (cw + gap)
        pts = (
            f"{x},0 {x+cw},0 {x+cw+tip},{h/2} {x+cw},{h} {x},{h}"
            if idx == 0 else
            f"{x},0 {x+cw},0 {x+cw+tip},{h/2} {x+cw},{h} {x},{h} {x+tip},{h/2}"
        )
        out.append(f'<polygon points="{pts}" fill="{col}"/>')
        tx = x + (22 if idx == 0 else 32)
        out.append(f'<text x="{tx}" y="19" font-size="10" font-weight="700" fill="#FFFFFF">{e(tag)}</text>')
        out.append(f'<text x="{tx}" y="35" font-size="9.5" fill="#E2E8F0">{e(sub)}</text>')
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
      background-color: #020617;
      background-image: linear-gradient(96deg, rgba(2,6,23,0.92) 0%, rgba(2,6,23,0.68) 54%, rgba(2,6,23,0.22) 100%), url('../assets/earth-night-capture.jpg');
      background-size: cover; background-position: center; color: #fff; justify-content: space-between; padding: 18mm 22mm 14mm;
    }
    .cover-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
    .cover-kpi { background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(255, 255, 255, 0.22); border-radius: 8px; padding: 8px 12px; }
    .cover-kpi small { display: block; font-size: 7.5pt; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.05em; }
    .cover-kpi strong { font-size: 14pt; color: #FFFFFF; }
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
    table.tbl-compact th, table.tbl-compact td { padding: 3.2px 7px; font-size: 7.9pt; }
    """

    slides = []
    slides.append(f"""
    <section class="slide cover">
      <div style="margin-top:8mm;">
        <div class="cover-tag">KSA SPEND CUBE &amp; COST-OUT DIAGNOSTIC · ILLUSTRATIVE SYNTHETIC KSA DATASET</div>
        <h1>Unlocking SAR {k['totalSavingsM']:.1f}M in Addressable Procurement Cost-Out</h1>
        <p>A 10,000-purchase-order diagnostic across SAR {k['grossSpendM']:.1f}M spend, 8 categories, and 185 suppliers — integrating Kraljic 2×2 sourcing strategies, Maverick spend clawback, and LCGPA local content uplift.</p>
      </div>
      <div>
        <div class="cover-kpis">
          <div class="cover-kpi"><small>Analyzed Gross Spend</small><strong class="num">SAR {k['grossSpendM']:.1f}M</strong></div>
          <div class="cover-kpi"><small>Maverick Off-Contract</small><strong class="num" style="color:#FBBF24;">SAR {k['maverickM']:.1f}M ({k['maverickPct']}%)</strong></div>
          <div class="cover-kpi"><small>Addressable Cost-Out</small><strong class="num" style="color:#34D399;">SAR {k['totalSavingsM']:.1f}M ({k['savingsPct']}%)</strong></div>
          <div class="cover-kpi"><small>LCGPA Target Mandate</small><strong class="num">{k['baseLcgpaPct']}% → {k['simLcgpaPct']}%</strong></div>
        </div>
        <div class="cover-meta">
          <div><strong>Prepared by</strong><br>Abdulaziz Auqab Alharbi</div>
          <div><strong>Profile</strong><br>Business Administration Graduate · KSA Ops &amp; Analytics</div>
          <div><strong>Scope</strong><br>10,000 Synthetic POs · Seed 203002</div>
          <div><strong>Visual</strong><br>Conceptual Visual · WebGL2 Night Supply Network (NASA Black Marble)</div>
        </div>
      </div>
    </section>
    """)

    slides.append(slide_wrap(2, "Executive Tear Sheet · Answer-First", f"SAR {k['maverickM']:.1f}M ({k['maverickPct']}%) of spend sits off-contract; Wave 1–3 levers capture SAR {k['totalSavingsM']:.1f}M ({k['savingsPct']}%) cost-out", f"""
    <div class="grid-4">
      <div class="box b-sl"><div style="font-size:8.5pt;color:#475569;font-weight:600;">Analyzed Gross Spend</div><div class="big-num num">SAR {k['grossSpendM']:.1f}M</div><div style="font-size:8pt;color:#64748B;">10,000 POs · 185 vendors</div></div>
      <div class="box b-cop"><div style="font-size:8.5pt;color:#475569;font-weight:600;">Maverick Off-Contract</div><div class="big-num num" style="color:#C2410C;">SAR {k['maverickM']:.1f}M</div><div style="font-size:8pt;color:#64748B;">{k['maverickPct']}% outside framework</div></div>
      <div class="box b-em"><div style="font-size:8.5pt;color:#475569;font-weight:600;">Addressable Cost-Out</div><div class="big-num num" style="color:#059669;">SAR {k['totalSavingsM']:.1f}M</div><div style="font-size:8pt;color:#64748B;">{k['savingsPct']}% net spend reduction</div></div>
      <div class="box b-teal"><div style="font-size:8.5pt;color:#475569;font-weight:600;">LCGPA Target Lift</div><div class="big-num num" style="color:#0F766E;">{k['baseLcgpaPct']}% → {k['simLcgpaPct']}%</div><div style="font-size:8pt;color:#64748B;">+SAR {k['localShiftM']:.1f}M Saudi shift</div></div>
    </div>
    <div style="display:grid;grid-template-columns:1.1fr 1.05fr 1fr;gap:11px;flex:1;">
      <div class="box-white"><h3 style="margin:0 0 6px;font-size:10.5pt;color:#0F172A;">SCQA Framing</h3><ul class="clean" style="font-size:8.8pt;">
        <li><strong>Situation:</strong> SAR {k['grossSpendM']:.1f}M flows across 8 procurement categories and 4 Saudi regions.</li>
        <li><strong>Complication:</strong> {k['maverickPct']}% maverick purchasing and {data['meta']['tailVendorCount']} tail vendors erode price discipline.</li>
        <li><strong>Question:</strong> Which waves maximize hard SAR savings while raising LCGPA compliance?</li>
        <li><strong>Answer:</strong> Freeze Wave 1 non-catalog POs (FM &amp; MRO), consolidate tail catalogs (Wave 2), and re-index SLAs (Wave 3).</li>
      </ul></div>
      <div class="box-white" style="display:flex;flex-direction:column;justify-content:space-between;">
        <h3 style="margin:0 0 4px;font-size:10.5pt;color:#0F172A;">Executive Tear Sheet · Savings Bridge (SAR M)</h3>
        {svg_waterfall_mini(base)}
        <div style="font-size:8pt;color:#475569;border-top:1px solid #E2E8F0;padding-top:5px;">Net spend narrows cleanly to <strong>SAR {k['netSpendM']:.1f}M</strong> via four verified cost-out levers.</div>
      </div>
      <div class="box-white"><h3 style="margin:0 0 6px;font-size:10.5pt;color:#0F172A;">Top 3 CFO / CPO Actions</h3><ul class="clean" style="font-size:8.8pt;">
        <li><strong>1. Maverick Freeze:</strong> Block non-catalog POs &gt; SAR 25k to recover SAR {k['mavSavSumM']:.1f}M immediately.</li>
        <li><strong>2. Regional Price Clawback:</strong> Harmonize MRO &amp; FM rate cards across 4 regions for SAR {k['priceSavSumM']:.1f}M.</li>
        <li><strong>3. Tail Consolidation:</strong> Collapse {data['meta']['tailVendorCount']} tail vendors into 2 punchout catalogs (SAR {k['tailSavSumM']:.1f}M).</li>
      </ul></div>
    </div>
    """))

    cat_rows = "".join(
        f"<tr><td><strong>{c['id']}</strong></td><td>{e(c['name_en'])}</td><td><span class='pill p-tl'>{c['quadrant']}</span></td><td class='num'>{c['poCount']}</td><td class='num'>SAR {c['spendM']:.1f}M</td><td class='num'>{c['maverickPct']}%</td><td class='num' style='color:#059669;font-weight:700;'>SAR {c['totalSavingsM']:.1f}M</td></tr>"
        for c in cats
    )
    slides.append(slide_wrap(3, "Spend Flow Sankey · 8 MECE Categories", "Sankey spend attribution reveals 32% maverick leakage concentrating savings in FM, MRO, and Heavy Fleet", f"""
    <div class="box-white" style="padding:6px 10px;">
      <div style="font-size:8.8pt;font-weight:700;color:#0F172A;margin-bottom:2px;">End-to-End Spend Flow Sankey (Kraljic Quadrants → Discipline → Cost-Out)</div>
      {svg_spend_sankey(base)}
    </div>
    <table class="tbl-compact"><thead><tr><th>ID</th><th>Category</th><th>Kraljic</th><th>POs</th><th>Gross Spend</th><th>Maverick %</th><th>Target Savings</th></tr></thead><tbody>{cat_rows}</tbody></table>
    """))

    slides.append(slide_wrap(4, "Savings Waterfall Bridge", f"Reconciled levers reduce gross spend from SAR {k['grossSpendM']:.1f}M to SAR {k['netSpendM']:.1f}M net ({k['savingsPct']}% cost-out)", f"""
    <div class="box-white">{svg_waterfall(base)}</div>
    <div class="grid-3">
      <div class="box b-em"><strong>Maverick Clawback: SAR {k['mavSavSumM']:.1f}M</strong><br><span style="font-size:8.8pt;color:#475569;">Recaptures 18% off-contract premium at 65% framework enforcement.</span></div>
      <div class="box b-teal"><strong>Price Variance: SAR {k['priceSavSumM']:.1f}M</strong><br><span style="font-size:8.8pt;color:#475569;">Eliminates inter-regional SKU price gaps via central rate cards.</span></div>
      <div class="box b-cop"><strong>Tail + LCGPA: SAR {k['tailSavSumM'] + k['lcgpaRebSumM']:.1f}M</strong><br><span style="font-size:8.8pt;color:#475569;">Volume rebates from vendor consolidation and qualified local sourcing.</span></div>
    </div>
    """))

    slides.append(slide_wrap(5, "Kraljic 2×2 & Procurement Maturity", "Kraljic positioning guides tailored negotiation levers alongside structural ERP governance upgrades", f"""
    <div style="display:grid;grid-template-columns:1.15fr 1fr;gap:12px;align-items:stretch;">
      <div class="box-white" style="display:flex;flex-direction:column;justify-content:space-between;">
        {svg_kraljic(cats)}
        <div class="box" style="font-size:8.4pt;padding:7px 9px;margin-top:6px;">
          <strong>Playbook Rule:</strong> Competitive e-auctions for <strong>Leverage</strong> (CAT-03, 04) vs. SLA indexing &amp; LCGPA dual-sourcing in <strong>Strategic/Bottleneck</strong> (CAT-01, 02, 05, 06).
        </div>
      </div>
      <div class="box-white" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <h3 style="margin:0 0 8px;color:#0F172A;font-size:10.5pt;">Procurement Capability Maturity (Harvey Balls)</h3>
          <table style="font-size:8.5pt;">
            <thead><tr><th>Control Dimension</th><th style="text-align:center;">Baseline</th><th style="text-align:center;">Target</th><th>Hard Financial Mechanism</th></tr></thead>
            <tbody>
              <tr><td><strong>Maverick PO Prevention</strong></td><td style="text-align:center;">{svg_harvey(25, 16, '#C2410C')}</td><td style="text-align:center;">{svg_harvey(100, 16, '#0F766E')}</td><td>ERP hard block &gt; SAR 25k without contract</td></tr>
              <tr><td><strong>Tail-Spend E-Catalogs</strong></td><td style="text-align:center;">{svg_harvey(25, 16, '#C2410C')}</td><td style="text-align:center;">{svg_harvey(75, 16, '#0F172A')}</td><td>Collapse 123 micro-vendors into 2 catalogs</td></tr>
              <tr><td><strong>Inter-Regional Rate Cards</strong></td><td style="text-align:center;">{svg_harvey(50, 16, '#92400E')}</td><td style="text-align:center;">{svg_harvey(100, 16, '#0F766E')}</td><td>Unified SKU pricing across all 4 regions</td></tr>
              <tr><td><strong>LCGPA Supplier Telemetry</strong></td><td style="text-align:center;">{svg_harvey(50, 16, '#92400E')}</td><td style="text-align:center;">{svg_harvey(75, 16, '#0F172A')}</td><td>Mandatory Saudi SME weightage in RFPs</td></tr>
            </tbody>
          </table>
        </div>
        <div class="box" style="padding:7px 9px;font-size:8pt;color:#334155;">
          <strong>Harvey Legend:</strong> {svg_harvey(100, 13, '#0F766E')} Institutionalized · {svg_harvey(75, 13, '#0F172A')} Target Wave · {svg_harvey(50, 13, '#92400E')} Partial · {svg_harvey(25, 13, '#C2410C')} Leakage Gap
        </div>
      </div>
    </div>
    """))

    reg_rows = "".join(
        f"<tr><td><strong>{e(r['name_en'])}</strong></td><td class='num'>{r['poCount']:,}</td><td class='num'>SAR {r['spendM']:.1f}M</td><td class='num'>SAR {r['maverickM']:.1f}M</td><td class='num'><span class='pill p-cp'>{r['maverickPct']}%</span></td><td class='num'>{r['lcgpaPct']}%</td></tr>"
        for r in regs
    )
    high_mav_reg = max(regs, key=lambda r: r["maverickPct"])
    top_sp_reg = max(regs, key=lambda r: r["spendM"])
    slides.append(slide_wrap(6, "Maverick & Supply-Chain Footprint", f"{high_mav_reg['name_en']} hits {high_mav_reg['maverickPct']}% maverick purchasing, nearly 2x Riyadh HQ contract discipline", f"""
    <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:12px;align-items:stretch;">
      <div style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
        <table><thead><tr><th>KSA Region</th><th>POs</th><th>Spend</th><th>Maverick</th><th>Mav Rate</th><th>LCGPA</th></tr></thead><tbody>{reg_rows}</tbody></table>
        <div class="box"><strong>Logistics &amp; Network Diagnosis:</strong> {e(top_sp_reg['name_en'])} concentrates SAR {top_sp_reg['spendM']:.1f}M with tighter contract compliance, whereas peripheral corridors rely on ad-hoc POs. Unified Red Sea &amp; Gulf Rail framework catalogs cut regional dispersion immediately.</div>
      </div>
      <div class="box-white" style="display:flex;flex-direction:column;justify-content:space-between;padding:10px 12px;">
        <div style="position:relative;border-radius:8px;overflow:hidden;border:1px solid #CBD5E1;height:56mm;background:#020617;">
          <img src="../assets/earth-night-capture.jpg" alt="KSA Night Logistics Supply Network" style="width:100%;height:100%;object-fit:cover;display:block;">
          <span style="position:absolute;bottom:5px;right:7px;font-size:7pt;color:#E2E8F0;background:rgba(2,6,23,0.82);padding:2px 7px;border-radius:4px;">Conceptual Visual · Night Supply Corridors</span>
        </div>
        <div class="grid-2-eq" style="gap:8px;margin-top:8px;">
          <div class="box b-teal" style="padding:7px 9px;font-size:8.2pt;"><strong style="color:#0F766E;">Primary Corridor</strong><br>Jeddah–Yanbu–Riyadh &amp; Dammam–Jubail–Riyadh rail/port backbone.</div>
          <div class="box b-cop" style="padding:7px 9px;font-size:8.2pt;"><strong style="color:#C2410C;">Hotspot Priority</strong><br>{e(high_mav_reg['name_en'])} ({high_mav_reg['maverickPct']}% Mav) targeted first for ERP punchout lock.</div>
        </div>
      </div>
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
    slides.append(slide_wrap(10, "Implementation Roadmap · Wave 1–3", "Phased 16-week chevron sourcing roadmap delivers SAR 41.2M cost-out led by Wave 1 & Wave 2 quick wins", f"""
    {svg_chevrons()}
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
