#!/usr/bin/env python3
"""Deterministic generator for 10,000 synthetic KSA purchase orders (~SAR 500M) across 8 categories."""
import json
import random
from pathlib import Path

SEED = 203002
ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "data" / "spend_dataset.json"
OUT_JS = ROOT / "js" / "data.js"

CATEGORIES = [
    {
        "id": "CAT-01",
        "name_en": "Heavy Fleet & Logistics Services",
        "name_ar": "خدمات الأسطول والنقل اللوجستي",
        "po_count": 1200,
        "avg_po_sar": 90000,
        "contract_rate": 0.78,
        "base_lcgpa": 49.0,
        "supply_risk": 82,
        "profit_impact": 88,
        "quadrant": "Strategic",
        "wave": "Wave 3",
        "vendor_pool": 18,
        "lever_en": "Multi-year indexed fuel SLA & consolidated regional carrier contracts",
        "lever_ar": "تثبيت عقود الناقلين ومؤشر الوقود باتفاقيات مستوى خدمة متعددة السنوات",
    },
    {
        "id": "CAT-02",
        "name_en": "IT Infrastructure, Cloud & ERP Licensing",
        "name_ar": "البنية التقنية والسحابة وتراخيص ERP",
        "po_count": 750,
        "avg_po_sar": 98600,
        "contract_rate": 0.84,
        "base_lcgpa": 34.0,
        "supply_risk": 86,
        "profit_impact": 76,
        "quadrant": "Bottleneck",
        "wave": "Wave 3",
        "vendor_pool": 14,
        "lever_en": "Enterprise license true-up, sovereign cloud pooling & vendor lock-in mitigation",
        "lever_ar": "توحيد تراخيص المؤسسة وتجميع عقود السحابة الوطنية وتقليل الاحتكار",
    },
    {
        "id": "CAT-03",
        "name_en": "Facilities Management & MEP Maintenance",
        "name_ar": "إدارة المرافق والصيانة الكهروميكانيكية",
        "po_count": 1650,
        "avg_po_sar": 53300,
        "contract_rate": 0.61,
        "base_lcgpa": 68.0,
        "supply_risk": 42,
        "profit_impact": 82,
        "quadrant": "Leverage",
        "wave": "Wave 1",
        "vendor_pool": 28,
        "lever_en": "Regional FM bundle tenders & hard ERP block on maverick maintenance POs",
        "lever_ar": "طرح عقود صيانة إقليمية موحدة ومنع أوامر الشراء المباشرة خارج العقد",
    },
    {
        "id": "CAT-04",
        "name_en": "Industrial Consumables & MRO Spares",
        "name_ar": "المواد الاستهلاكية وقطع الغيار الصناعية",
        "po_count": 1900,
        "avg_po_sar": 35800,
        "contract_rate": 0.54,
        "base_lcgpa": 57.0,
        "supply_risk": 36,
        "profit_impact": 72,
        "quadrant": "Leverage",
        "wave": "Wave 1",
        "vendor_pool": 32,
        "lever_en": "SKU catalog harmonization & unit-price variance clawback across regions",
        "lever_ar": "توحيد كتالوج الأصناف واسترداد فروقات الأسعار لنفس الصنف بين المناطق",
    },
    {
        "id": "CAT-05",
        "name_en": "Specialized Calibration & Technical Gear",
        "name_ar": "المعدات التخصصية والمعايرة الفنية",
        "po_count": 650,
        "avg_po_sar": 67700,
        "contract_rate": 0.72,
        "base_lcgpa": 43.0,
        "supply_risk": 78,
        "profit_impact": 64,
        "quadrant": "Bottleneck",
        "wave": "Wave 3",
        "vendor_pool": 12,
        "lever_en": "Dual-source qualification & local SME calibration partner onboarding",
        "lever_ar": "تأهيل مورد بديل وإدراج شركاء معايرة محليين لرفع المحتوى المحلي",
    },
    {
        "id": "CAT-06",
        "name_en": "Professional & Advisory Services",
        "name_ar": "الخدمات الاستشارية والمهنية",
        "po_count": 550,
        "avg_po_sar": 87300,
        "contract_rate": 0.69,
        "base_lcgpa": 52.0,
        "supply_risk": 68,
        "profit_impact": 79,
        "quadrant": "Strategic",
        "wave": "Wave 2",
        "vendor_pool": 16,
        "lever_en": "Standardized day-rate cards & milestone-gated retainer governance",
        "lever_ar": "توحيد سقوف الأسعار اليومية وربط الدفعات بمخرجات مرحلية واضحة",
    },
    {
        "id": "CAT-07",
        "name_en": "Office Supplies, Printing & Hospitality",
        "name_ar": "المستلزمات المكتبية والطباعة والضيافة",
        "po_count": 2100,
        "avg_po_sar": 16200,
        "contract_rate": 0.38,
        "base_lcgpa": 74.0,
        "supply_risk": 22,
        "profit_impact": 28,
        "quadrant": "Non-Critical",
        "wave": "Wave 2",
        "vendor_pool": 38,
        "lever_en": "Consolidate 30+ tail vendors into 2 national e-procurement punchout catalogs",
        "lever_ar": "دمج أكثر من 30 مورداً صغيراً في عقدي كتالوج إلكتروني وطني",
    },
    {
        "id": "CAT-08",
        "name_en": "Corporate Travel, Fuel Cards & Admin Ops",
        "name_ar": "السفر المؤسسي وبطاقات الوقود والخدمات الإدارية",
        "po_count": 1200,
        "avg_po_sar": 30000,
        "contract_rate": 0.46,
        "base_lcgpa": 65.0,
        "supply_risk": 29,
        "profit_impact": 34,
        "quadrant": "Non-Critical",
        "wave": "Wave 2",
        "vendor_pool": 27,
        "lever_en": "Enforce centralized travel/fleet portal & eliminate ad-hoc reimbursements",
        "lever_ar": "إلزامية بوابة السفر والوقود الموحدة وإلغاء الفواتير الفردية المتفرقة",
    },
]

REGIONS = [
    {"id": "REG-RYD", "name_en": "Riyadh HQ & Central", "name_ar": "الرياض والمنطقة الوسطى", "weight": 0.44, "mav_mult": 0.78},
    {"id": "REG-EST", "name_en": "Eastern Province", "name_ar": "المنطقة الشرقية", "weight": 0.24, "mav_mult": 0.96},
    {"id": "REG-WST", "name_en": "Makkah, Jeddah & Taif", "name_ar": "مكة وجدة والطائف", "weight": 0.20, "mav_mult": 1.18},
    {"id": "REG-NRD", "name_en": "Qassim, North & South", "name_ar": "القصيم والشمال والجنوب", "weight": 0.12, "mav_mult": 1.45},
]


def main() -> None:
    rng = random.Random(SEED)
    reg_weights = [r["weight"] for r in REGIONS]

    vendors = {}
    cat_agg = {}
    reg_agg = {
        r["id"]: {
            "id": r["id"],
            "name_en": r["name_en"],
            "name_ar": r["name_ar"],
            "poCount": 0,
            "spendSar": 0.0,
            "maverickSpendSar": 0.0,
            "varianceLeakSar": 0.0,
            "lcgpaWeighted": 0.0,
        }
        for r in REGIONS
    }

    total_pos = 0
    total_spend_sar = 0.0
    total_maverick_sar = 0.0
    total_maverick_pos = 0
    total_variance_sar = 0.0
    total_lcgpa_weighted = 0.0

    for c in CATEGORIES:
        cid = c["id"]
        pool_n = c["vendor_pool"]
        # Assign Zipf-like weights so top 20% vendors carry ~75% spend and rest form tail spend
        v_weights = [1.0 / ((i + 1) ** 1.35) for i in range(pool_n)]
        v_ids = [f"VND-{cid[-2:]}-{i+1:02d}" for i in range(pool_n)]
        for idx, vid in enumerate(v_ids):
            vendors[vid] = {
                "id": vid,
                "name_en": f"Supplier {cid[-2:]}-{idx+1:02d} ({'Core' if idx < 4 else 'Regional/Tail'})",
                "name_ar": f"مورد {cid[-2:]}-{idx+1:02d} ({'رئيسي' if idx < 4 else 'مناطقي/متفرق'})",
                "categoryId": cid,
                "poCount": 0,
                "spendSar": 0.0,
                "maverickSpendSar": 0.0,
                "varianceLeakSar": 0.0,
                "lcgpaWeighted": 0.0,
            }

        cat_agg[cid] = {
            "id": cid,
            "name_en": c["name_en"],
            "name_ar": c["name_ar"],
            "quadrant": c["quadrant"],
            "wave": c["wave"],
            "supplyRisk": c["supply_risk"],
            "profitImpact": c["profit_impact"],
            "lever_en": c["lever_en"],
            "lever_ar": c["lever_ar"],
            "poCount": 0,
            "spendSar": 0.0,
            "contractedSpendSar": 0.0,
            "maverickSpendSar": 0.0,
            "varianceLeakSar": 0.0,
            "tailSpendSar": 0.0,
            "lcgpaWeighted": 0.0,
            "vendorIds": set(),
        }

        for _ in range(c["po_count"]):
            reg = rng.choices(REGIONS, weights=reg_weights, k=1)[0]
            vid = rng.choices(v_ids, weights=v_weights, k=1)[0]
            amt = c["avg_po_sar"] * rng.uniform(0.68, 1.32)
            adj_contract_prob = max(0.20, min(0.95, 1.0 - (1.0 - c["contract_rate"]) * reg["mav_mult"]))
            is_contracted = rng.random() < adj_contract_prob
            var_pct = rng.uniform(0.015, 0.045) if is_contracted else rng.uniform(0.075, 0.165)
            var_leak = amt * var_pct
            lcgpa_po = max(12.0, min(96.0, c["base_lcgpa"] + rng.uniform(-9.0, 9.0)))

            total_pos += 1
            total_spend_sar += amt
            total_variance_sar += var_leak
            total_lcgpa_weighted += amt * lcgpa_po
            if not is_contracted:
                total_maverick_sar += amt
                total_maverick_pos += 1

            ca = cat_agg[cid]
            ca["poCount"] += 1
            ca["spendSar"] += amt
            if is_contracted:
                ca["contractedSpendSar"] += amt
            else:
                ca["maverickSpendSar"] += amt
            ca["varianceLeakSar"] += var_leak
            ca["lcgpaWeighted"] += amt * lcgpa_po
            ca["vendorIds"].add(vid)

            ra = reg_agg[reg["id"]]
            ra["poCount"] += 1
            ra["spendSar"] += amt
            if not is_contracted:
                ra["maverickSpendSar"] += amt
            ra["varianceLeakSar"] += var_leak
            ra["lcgpaWeighted"] += amt * lcgpa_po

            va = vendors[vid]
            va["poCount"] += 1
            va["spendSar"] += amt
            if not is_contracted:
                va["maverickSpendSar"] += amt
            va["varianceLeakSar"] += var_leak
            va["lcgpaWeighted"] += amt * lcgpa_po

    # Identify tail vendors (annual spend < SAR 1.5M)
    tail_vendor_ids = {vid for vid, v in vendors.items() if v["spendSar"] < 1_500_000}
    total_tail_sar = sum(v["spendSar"] for vid, v in vendors.items() if vid in tail_vendor_ids)
    for vid in tail_vendor_ids:
        cid = vendors[vid]["categoryId"]
        cat_agg[cid]["tailSpendSar"] += vendors[vid]["spendSar"]

    # Convert to SAR Millions rounded cleanly so totals reconcile
    cat_list = []
    for c in CATEGORIES:
        ca = cat_agg[c["id"]]
        spend_m = round(ca["spendSar"] / 1e6, 2)
        mav_m = round(ca["maverickSpendSar"] / 1e6, 2)
        tail_m = round(ca["tailSpendSar"] / 1e6, 2)
        var_m = round(ca["varianceLeakSar"] / 1e6, 2)
        lcgpa_pct = round(ca["lcgpaWeighted"] / ca["spendSar"], 1)
        cat_list.append({
            "id": ca["id"],
            "name_en": ca["name_en"],
            "name_ar": ca["name_ar"],
            "quadrant": ca["quadrant"],
            "wave": ca["wave"],
            "supplyRisk": ca["supplyRisk"],
            "profitImpact": ca["profitImpact"],
            "lever_en": ca["lever_en"],
            "lever_ar": ca["lever_ar"],
            "poCount": ca["poCount"],
            "vendorCount": len(ca["vendorIds"]),
            "spendM": spend_m,
            "maverickM": mav_m,
            "maverickPct": round((mav_m / spend_m) * 100, 1),
            "tailM": tail_m,
            "varianceLeakM": var_m,
            "lcgpaPct": lcgpa_pct,
        })

    reg_list = []
    for r in REGIONS:
        ra = reg_agg[r["id"]]
        spend_m = round(ra["spendSar"] / 1e6, 2)
        mav_m = round(ra["maverickSpendSar"] / 1e6, 2)
        var_m = round(ra["varianceLeakSar"] / 1e6, 2)
        reg_list.append({
            "id": ra["id"],
            "name_en": ra["name_en"],
            "name_ar": ra["name_ar"],
            "poCount": ra["poCount"],
            "spendM": spend_m,
            "maverickM": mav_m,
            "maverickPct": round((mav_m / spend_m) * 100, 1),
            "varianceLeakM": var_m,
            "lcgpaPct": round(ra["lcgpaWeighted"] / ra["spendSar"], 1),
        })

    top_vendors = sorted(vendors.values(), key=lambda x: x["spendSar"], reverse=True)[:18]
    top_vendor_list = [
        {
            "id": v["id"],
            "name_en": v["name_en"],
            "name_ar": v["name_ar"],
            "categoryId": v["categoryId"],
            "poCount": v["poCount"],
            "spendM": round(v["spendSar"] / 1e6, 2),
            "maverickM": round(v["maverickSpendSar"] / 1e6, 2),
            "varianceLeakM": round(v["varianceLeakSar"] / 1e6, 2),
            "lcgpaPct": round(v["lcgpaWeighted"] / v["spendSar"], 1),
            "isTail": v["id"] in tail_vendor_ids,
        }
        for v in top_vendors
    ]

    dataset = {
        "meta": {
            "title_en": "KSA Spend Cube & Cost-Out Diagnostic",
            "title_ar": "مكعب تحليل الإنفاق وخفض التكاليف في المشتريات",
            "subtitle_en": "10,000-PO Procurement Analytics, Kraljic 2x2 Sourcing Matrix, LCGPA Local Content & Savings Waterfall",
            "subtitle_ar": "تحليل 10,000 أمر شراء استرشادي، مصفوفة كراليك 2×2، المحتوى المحلي (LCGPA) وشلال الوفورات",
            "disclaimer_en": "Illustrative / Synthetic KSA Dataset generated deterministically (seed 203002, 10,000 synthetic POs). No confidential or real organization procurement data is used.",
            "disclaimer_ar": "بيانات محاكاة استرشادية (Illustrative / Synthetic KSA Dataset) مولّدة حتمياً (10,000 أمر شراء افتراضي)، ولا تمثل بيانات حقيقية لأي جهة.",
            "seed": SEED,
            "asOfDate": "2026-12-13",
            "totalPOs": total_pos,
            "totalVendors": len(vendors),
            "tailVendorCount": len(tail_vendor_ids),
            "baselineLcgpaPct": round(total_lcgpa_weighted / total_spend_sar, 1),
            "author": {
                "name_en": "Abdulaziz Auqab Alharbi",
                "name_ar": "عبدالعزيز عقاب الحربي",
                "role_en": "Business Administration Graduate · KSA Operations, PMO & Analytics",
                "role_ar": "بكالوريوس إدارة أعمال · العمليات ومكتب إدارة المشاريع والتحليلات",
                "email": "abdulaziz.au.alharbi@gmail.com",
                "phone": "+966 54 527 2673",
                "portfolio": "https://abdulaziz-auqab.github.io/project/",
            },
        },
        "categories": cat_list,
        "regions": reg_list,
        "topVendors": top_vendor_list,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(dataset, ensure_ascii=False, indent=2), encoding="utf-8")
    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_text(
        "// Auto-generated from scripts/generate_spend_data.py (seed 203002)\n"
        f"window.SPEND_DATA = {json.dumps(dataset, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )
    sum_spend = round(sum(c["spendM"] for c in cat_list), 2)
    sum_mav = round(sum(c["maverickM"] for c in cat_list), 2)
    sum_tail = round(sum(c["tailM"] for c in cat_list), 2)
    sum_var = round(sum(c["varianceLeakM"] for c in cat_list), 2)
    print(f"Generated 10,000 POs across {len(vendors)} vendors ({len(tail_vendor_ids)} tail): Spend={sum_spend}M, Maverick={sum_mav}M, Tail={sum_tail}M, PriceVar={sum_var}M, LCGPA={dataset['meta']['baselineLcgpaPct']}%")


if __name__ == "__main__":
    main()
