# KSA Spend Cube & Cost-Out Diagnostic
### مكعب تحليل الإنفاق وخفض التكاليف في المشتريات

![KSA Spend Cube Social Banner](assets/banners/spend-social-banner-1280x640.png)

> **Answer-First Summary:** Across **10,000 synthetic purchase orders** (**SAR 498.4M** gross spend, 8 MECE categories, 185 suppliers), **32.5% (SAR 161.8M)** occurs off-contract (**Maverick Spend**) and **123 tail suppliers** fragment purchasing power. Applying a balanced **Wave 1–3 sourcing mandate** unlocks **SAR 36.1M+ (7.3%)** in reconciled cost-out while lifting **LCGPA local content** from **53.9% to 65.0%**.

* **Live Interactive Web App (EN / AR RTL):** [abdulaziz-auqab.github.io/ksa-spend-cube-cost-out](https://abdulaziz-auqab.github.io/ksa-spend-cube-cost-out/)
* **Executive Sourcing Deck (10 Slides, 16:9 PDF):** [View / Download PDF Deck](https://abdulaziz-auqab.github.io/ksa-spend-cube-cost-out/docs/KSA_Spend_Cube_Executive_Deck.pdf) · ([local copy](docs/KSA_Spend_Cube_Executive_Deck.pdf))
* **Recruiter Story & Outreach Kit (EN/AR):** [`docs/RECRUITER_STORY_AR_EN.md`](docs/RECRUITER_STORY_AR_EN.md)
* **Main Portfolio:** [abdulaziz-auqab.github.io/project](https://abdulaziz-auqab.github.io/project/)

> **Data & Visual Disclaimer:** Generated deterministically via `scripts/generate_spend_data.py` (`seed 203002`, 10,000 synthetic POs) as an **Illustrative / Synthetic KSA Dataset** (`بيانات محاكاة استرشادية`). Architectural visuals in `assets/` are **Conceptual Visuals**.

---

## Live Application Previews

### Overview & Savings Waterfall Bridge (EN)
![Spend Cube Overview](docs/screenshots/spend-overview-en.png)

### Kraljic 2×2 Sourcing Matrix (EN)
![Kraljic Matrix](docs/screenshots/spend-kraljic-en.png)

### Bilingual Arabic RTL View (العربية)
![Spend Cube Arabic RTL](docs/screenshots/spend-overview-ar.png)

---

## Key Analytical Modules

1. **10,000-PO Spend Cube Engine (`scripts/generate_spend_data.py` + `js/engine.js`):** Reconciles gross spend, off-contract Maverick POs, tail-spend fragmentation (`< SAR 1.5M/vendor`), regional price variance, and LCGPA local content.
2. **Interactive Kraljic 2×2 Matrix:** Maps all 8 categories by Supply Market Risk vs. Profit Impact with clickable category sourcing playbooks.
3. **Negotiation & LCGPA Simulator:** Real-time sliders and executive scenarios computing net spend, lever-by-lever savings waterfall, and Vision 2030 local spend shift.
4. **10-Slide Executive Deck & 1-Page Printable Flash Report:** Both consume the exact same JSON dataset and JS calculation engine.

---

**Author:** Abdulaziz Auqab Alharbi (`عبدالعزيز عقاب الحربي`) · Bachelor of Business Administration (BBA), Qassim University · KSA Operations, PMO & Analytics · `abdulaziz.au.alharbi@gmail.com` · `+966 54 527 2673`
