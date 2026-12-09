# Investment & Return Estimator — Build Plan

> Consolidated from all discussion on 27 Nov 2026.
> **Historical plan.** Zen Mode (mentioned below) was later removed; see `PROJECT_STATUS.md` for what shipped.
> Goal: replace investing-related tension with **clarity** — one place where every number is calculated, visible, and editable.

---

## 1. Product summary

A web app (React SPA) for:

1. **Forward planning** — SIP + step-up + market-return projection with live year-by-year profit, portfolio value, and graphs.
2. **Goal planning** — "I want ₹X by age Y" → required monthly SIP (solved, not guessed).
3. **Past records / backtest** — "If I had invested in this mutual fund at time X, what would I have earned?" with real NAV data and multi-fund comparison.

Nothing is static. Every output is computed from inputs by one shared engine.

---

## 2. Stack & design system

| Area | Decision |
|---|---|
| Framework | React + Vite (plain JS/JSX) |
| Charts | **Recharts v3**, wrapped with shadcn/ui's Chart components (ChartContainer, ChartTooltip, ChartLegend) |
| Styling | Tailwind CSS + shadcn/ui (Radix UI primitives underneath) |
| Icons | lucide-react |
| Toasts | sonner |
| State | React state + localStorage (plans, settings, NAV cache, DOB) |
| Themes | Light + dark toggle (default light), CSS-variable / oklch color tokens |
| Number format | Indian grouping: `₹1,00,000`, `₹1.2 Cr`, `tabular-nums` alignment |
| Responsive | Mobile-first layout; reduced-motion option |
| Privacy | **Zen Mode** — one-tap blur of all ₹ amounts |

**Explicitly NOT used:** Tremor and Unovis (second chart systems), cruip/Flowbite full templates (would override custom design), Ghostfolio itself (Angular app — only a UI reference).

**Visual direction:** smooth, colorful but clean — emerald/teal for portfolio growth, violet/indigo for invested amount, soft gradients, rounded cards, subtle borders/glows, animated number counters, smooth chart transitions, skeleton loading states.

---

## 3. Locked defaults (first open)

| Setting | Default |
|---|---|
| Years | 15 |
| Monthly SIP | ₹10,000 |
| Expected return | 12% p.a. |
| Inflation | 6% p.a. |
| Step-up | 10% per year (+ editable fixed ₹ step-up) |
| Goal target | ₹1 Cr |
| One-time investment | ₹0 (editable) |
| Scenario returns | 8% / 12% / 15% — **all three editable in UI** |
| Theme | Light (dark available via toggle) |
| Backtest period | Last 10 years |
| Backtest SIP | ₹5,000/mo, ₹0 lump sum |
| Date of birth | **17-04-2000** (editable) |
| Startup | Resume last saved plan + "New plan" button |

---

## 4. Age integration (personal context)

- DOB field in wizard, default `17-04-2000`, persisted; live age in header (as of 27 Nov 2026: **26y 7m**).
- Timeline shown as **age range**: 15-year plan → "**Age 26 → 41**".
- Age labels on chart milestones alongside ₹ milestones; goal framed as "**₹1 Cr by age 41**".
- Quick horizon buttons: "to age 35 / 40 / 60" auto-set the years.
- Age-aware insight lines, e.g. "Your step-up adds ₹X by age 41."
- Calm framing throughout: scenarios show uncertainty honestly ("a plan, not a promise"); no alarmist numbers; small "not financial advice" note.

---

## 5. Build scope — features

### 5.1 Progressive wizard (every step editable later)
1. **Years** — asked first; slider/input with age-based quick buttons.
2. **Monthly SIP** — base contribution (or target corpus in Goal mode).
3. **One-time investment** — initial lump sum at month 0.
4. **Step-up** — annual **%** and fixed **₹** increase; both can be set.
5. **Month editor grid** — all months listed with computed contribution as placeholder; edit any month to override the amount or add extra ₹; clearing an override reverts to computed value.
6. **Market return %** — annual expected return; presets (8/12/15%), per-year override option.
7. **Inflation %** — for "today's ₹ value" view.
8. **Goal mode toggle** — Plan forward ↔ Reach a goal.

Users can jump back to any step at any time; all results recalculate live.

### 5.2 Calculation engine (`lib/calculator.js` — pure functions)
- Contribution for month `m` (0-indexed), `y = floor(m/12)`:
  `C = (base + y × fixedStepUp) × (1 + stepUpPct/100)^y`, then apply per-month override / extra amount.
- Effective monthly return: `r = (1 + annualReturn)^(1/12) − 1` (per-year override supported).
- Value evolves with contribution at month start: `V(m+1) = (V(m) + C(m)) × (1 + r)`.
- Year table rows: opening value → invested that year → profit that year → closing value → cumulative profit.
- Summary: total invested, final portfolio, absolute profit, absolute return %, **XIRR** (from monthly cashflows via bisection/Newton), CAGR, inflation-adjusted "today's ₹ value".
- **Goal solver** (`goalSolver.js`): binary search on base monthly SIP so final corpus = target, honoring step-ups and one-time amount; result feeds the same engine.

### 5.3 Dashboard & charts
- **Summary cards** — total invested, profit, final portfolio, XIRR, real (inflation-adjusted) value.
- **Main chart** — cumulative invested vs. portfolio value over months, with ₹/age milestone markers and optional dashed real-value line.
- **Year table** — numbers with stacked invested-vs-profit bars per year.
- **Final split** — donut: invested vs. profit.
- **Scenario chart** — 8/12/15% (editable) portfolio curves overlaid + final-corpus table.
- **Saved plans** — name and store up to 3 plans in localStorage; overlay their curves for direct comparison; rename/delete.
- **Insight panel** — computed plain-English lines, e.g. "Your 10% step-up adds ₹X vs. a flat SIP", "+₹1,000/mo reaches the goal ~N years sooner", "Your step-up adds ₹X by age 41". No hardcoded insight text.

### 5.4 "Past records" / MF backtest tab
- Search/add schemes via the **verified current** mfapi.in API: `GET https://api.mfapi.in/mf/search?q=<name>` → `[{schemeCode, schemeName}]`; scheme history `GET https://api.mfapi.in/mf/{schemeCode}` → `{meta:{scheme_name, scheme_category, fund_house}, data:[{date,nav}], status}`. ⚠️ `date` is **`DD-MM-YYYY` string** and `nav` is a **string** — parse both explicitly. Old `/api/search` and `/api/scheme` paths are dead (404). CORS is open (`Access-Control-Allow-Origin: *`), so no proxy is required; a Vite proxy fallback is configured anyway.
- Inputs: fund(s), start date (default: 10 years ago), monthly SIP ₹5,000, one-time ₹0, optional step-up.
- Method: for each SIP date, nearest NAV on/before that date → `units += contribution ÷ nav`; final value = `units × latest nav`.
- Metrics per fund: total invested, final value, absolute return, XIRR, CAGR.
- **Backtest analytics:** max drawdown, best/worst month, rolling 1/3/5-year returns chart, **SIP vs. lump-sum** (same total invested) side by side.
- **Multi-fund comparison:** overlaid portfolio curves on the same dates + results table, best performer highlighted.
- **Fund metadata:** category badge (equity/debt/hybrid) from `schemeCategory`; warning when comparing unlike categories.
- NAV data cached in localStorage; loading/error states; Vite dev proxy fallback if mfapi.in blocks browser requests (CORS).

### 5.5 UX polish included
Animated counters, chart entrance transitions, hover tooltips, sonner toasts, skeleton loaders, Zen Mode privacy blur, reduced-motion support, dark/light toggle, fully responsive layout.

---

## 6. Parked — DO NOT BUILD until explicitly requested

### LIC / insurance policy evaluator
The user asked to **record this as a future feature, not implement it now**.

- **Inputs:** plan name/type, sum assured, premium amount + frequency, commencement date, policy term, premium-payment term, maturity benefit, survival benefits, bonus rate, surrender value, riders.
- **Outputs:** XIRR/IRR on actual cashflows (premiums out, benefits in), total premiums paid, surrender-value scenario, and a side-by-side "**this policy vs. term insurance + same premiums in an MF**" chart with the opportunity-cost gap.
- **Better features for it (when built):** break-even year, bonus-rate sensitivity, "agent illustration vs. actual IRR", Section 80C/80D tax notes, red-flag checklist of questions to ask before signing.
- Note: common LIC endowment/money-back plans found through research were typically low-return and illiquid — the tool should show this plainly rather than repeat agent illustrations.

---

## 7. Deferred / not in this build

- Taxation toggle (LTCG: 12.5% above ₹1.25L exemption).
- Benchmark index overlay (e.g. Nifty 50) — needs another data source.
- JSON/CSV export and shareable URL with encoded plan.
- Extra ideas offered but not selected: stress-test slider ("0% returns for 2 years"), goal thermometer progress bar, "start now vs. start 5 years ago" comparison, per-plan notes.

---

## 8. File structure (planned)

```
C:\data\investment\
  PLAN.md
  package.json, package-lock.json, vite.config.js, index.html
  (Tailwind v4 uses the Vite plugin — no tailwind.config.js; shadcn components are written directly — no components.json)
  src/
    main.jsx, App.jsx, index.css
    lib/
      calculator.js       # forward projection (pure)
      goalSolver.js        # binary search for required SIP
      scenarios.js         # 8/12/15% projections
      backtest.js          # historical SIP from real NAVs
      mfApi.js             # mfapi.in fetch + cache + CORS fallback
      xirr.js              # XIRR from cashflows
      insights.js          # computed insight lines
      format.js            # INR formatting
      utils.js             # cn() helper
    components/
      ui/                  # shadcn components (card, slider, tabs, chart, ...)
      ModeToggle.jsx
      Wizard.jsx
        StepYears.jsx, StepMonthly.jsx, StepGoal.jsx, StepOneTime.jsx,
        StepStepUp.jsx, MonthEditor.jsx, StepReturns.jsx, StepInflation.jsx
      Dashboard.jsx, SummaryCards.jsx, YearTable.jsx, Charts.jsx,
      ScenarioChart.jsx, SavedPlans.jsx, InsightPanel.jsx
      BacktestTab.jsx, FundSearch.jsx, ComparisonChart.jsx, BacktestAnalytics.jsx
      ThemeToggle.jsx, ZenModeToggle.jsx
  README.md
```

---

## 9. Verification checklist

- `npm install` → `npm run dev`; app loads with locked defaults and resume behavior.
- Math sanity check on a known SIP case; year-table totals equal summary totals.
- Goal solver: target corpus is hit within tolerance with and without step-up.
- Scenario chart updates all three editable return inputs; saved-plan overlay shows up to 3 curves.
- Backtest with **one** fund, then **two** funds; analytics (drawdown, rolling returns, SIP-vs-lump-sum) render correctly; error state works if API fails.
- Dark/light toggle, Zen Mode, reduced motion, and mobile layout verified.
- Confirm **no LIC feature code exists** in the build.

---

## 10. Decision log (all questions asked & answers)

| # | Question | Answer |
|---|---|---|
| 1 | Stack | React + Vite + Recharts |
| 2 | MF data source | Live free API: mfapi.in |
| 3 | Region / currency | INR / Indian mutual funds |
| 4 | "Later can be expanded" | Progressive steps, all editable later |
| 5 | High-value additions | All top picks (goal solver, inflation, scenarios, saved plans, one-time + SIP, milestones/stacked bars) |
| 6 | Nice-to-haves | Backtest analytics; insights + fund metadata; dark mode + mobile polish |
| 7 | Defaults | 15 yrs, ₹10,000/mo, 12%, 6% inflation, 10% step-up, ₹1 Cr goal |
| 8 | Scenarios | 8/12/15% **and** editable in UI |
| 9 | Theme | Both light and dark (toggle) |
| 10 | Backtest default | Last 10 yrs, ₹5,000/mo, ₹0 lump sum |
| 11 | Number format | Indian (₹1,00,000 / ₹1.2 Cr) |
| 12 | Startup | Resume last plan + New plan button |
| 13 | Age | DOB 17-04-2000; age mapped into plan and charts |
| 14 | UI libs | Tailwind + shadcn/ui + Recharts; Zen Mode; skip Tremor/Unovis/templates |
| 15 | LIC evaluator | **Parked — build only when asked** |
