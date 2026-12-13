#!/usr/bin/env python3
"""Automated verification suite for KSA Spend Cube & Cost-Out Diagnostic."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "spend_dataset.json"
ENGINE_PATH = ROOT / "js" / "engine.js"
PDF_PATH = ROOT / "docs" / "KSA_Spend_Cube_Executive_Deck.pdf"


def check_data(data: dict) -> None:
    assert data["meta"]["totalPOs"] == 10000, f"Expected 10000 POs, got {data['meta']['totalPOs']}"
    assert len(data["categories"]) == 8, "Expected 8 categories"
    assert len(data["regions"]) == 4, "Expected 4 regions"
    assert sum(c["poCount"] for c in data["categories"]) == 10000, "Category PO sum != 10000"
    assert sum(r["poCount"] for r in data["regions"]) == 10000, "Region PO sum != 10000"
    cat_spend = round(sum(c["spendM"] for c in data["categories"]), 2)
    reg_spend = round(sum(r["spendM"] for r in data["regions"]), 2)
    assert abs(cat_spend - reg_spend) < 0.15, f"Category vs Region spend mismatch: {cat_spend} vs {reg_spend}"
    assert 480 <= cat_spend <= 520, f"Expected ~500M spend, got {cat_spend}"

    raw_text = json.dumps(data, ensure_ascii=False).lower()
    for bad in ["off" + "icer", "linked" + "in.com", "3." + "96", "2." + "96", "11183" + "15546"]:
        assert bad not in raw_text, f"Forbidden term {bad} found"
    print(f"[PASS] 10,000-PO dataset verified: Spend={cat_spend}M, Regions={reg_spend}M, 8 categories, 4 regions")


def check_js_engine() -> None:
    script = f"""
    const fs = require('fs');
    const engine = require({json.dumps(str(ENGINE_PATH))});
    const data = JSON.parse(fs.readFileSync({json.dumps(str(DATA_PATH))}, 'utf8'));
    const base = engine.computeSpend(data, {{}}, {{maverickCapturePct:65, tailConsolidationPct:60, priceHarmonizationPct:65, lcgpaTargetPct:65}});
    const k = base.kpis;
    const sumLevers = +(k.mavSavSumM + k.tailSavSumM + k.priceSavSumM + k.lcgpaRebSumM).toFixed(2);
    if (Math.abs(sumLevers - k.totalSavingsM) > 0.05) throw new Error('Savings lever sum mismatch');
    if (Math.abs((k.grossSpendM - k.totalSavingsM) - k.netSpendM) > 0.05) throw new Error('Waterfall net reconciliation failed');
    const agg = engine.computeSpend(data, {{}}, {{maverickCapturePct:85, tailConsolidationPct:80, priceHarmonizationPct:85, lcgpaTargetPct:72}});
    if (agg.kpis.totalSavingsM <= k.totalSavingsM) throw new Error('Aggressive scenario should exceed baseline savings');
    console.log(JSON.stringify({{gross: k.grossSpendM, maverick: k.maverickM, savings: k.totalSavingsM, net: k.netSpendM, aggSavings: agg.kpis.totalSavingsM}}));
    """
    res = subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True)
    print(f"[PASS] JS Spend Engine & Waterfall reconciliation: {res.stdout.strip()}")


def check_pdf() -> None:
    assert PDF_PATH.exists(), "PDF missing"
    res = subprocess.run(["pdfinfo", str(PDF_PATH)], capture_output=True, text=True, check=True)
    pages = int([ln for ln in res.stdout.splitlines() if ln.startswith("Pages:")][0].split(":")[1].strip())
    assert pages == 10, f"Expected exact 10 pages, got {pages}"
    print(f"[PASS] Executive PDF Deck verified: {pages} pages ({PDF_PATH.stat().st_size // 1024} KB)")


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    check_data(data)
    check_js_engine()
    if "--with-pdf" in sys.argv:
        check_pdf()


if __name__ == "__main__":
    main()
