# WealthPath — Project Status (01 Dec 2026)

One place to see **everything built**, the data behind it, and what remains. For deeper detail see `PLAN.md`, `UI-SKILLS.md`, `BUILD-READY.md`, `FUND_RESEARCH.md`, `IDEAS.md`.

---

## 1. What this is

A personal investing planner built around **your real mutual fund data**, not a generic calculator. It answers:

- What will my portfolio be worth if I keep investing?
- What if I stop after 10 years and just let it compound?
- How did each of my actual buys perform?
- Is a mutual fund or a life-insurance policy better on money return?
- If I simulate my fund's past behaviour, what range of outcomes is realistic?

Stack: **React 19 + Vite 7 + Tailwind v4 + Recharts v3 + shadcn-style Radix components**. 25 packages installed. All data stays in your browser (`localStorage`); NAVs come live from `api.mfapi.in`.

---

## 2. Run it

```bash
cd C:\data\investment
npm run dev        # http://localhost:5173
npm run build      # production build (passes)
```

The dev server is currently **stopped** (killed on request). Build output goes to `dist/`.

---

## 3. File map

**Docs**
| File | Purpose |
|---|---|
| `PROJECT_STATUS.md` | This file — complete status |
| `PLAN.md` | Original product plan, locked decisions, verification checklist |
| `UI-SKILLS.md` | UI libraries, motion references, design rules |
| `BUILD-READY.md` | Execution runbook, math oracles, UX checklist, agent-review strategy |
| `FUND_RESEARCH.md` | 12 researched Direct funds, scoring method, benchmarks |
| `IDEAS.md` | Scenario feature ideas (all now built) |
| `README.md` | Short run guide |

**Data files (yours)**
- `csv format.csv` / `csv format.xlsx` — your real Dhan MF transactions (app import format)
- `Dhan_MFOrders_Report_01-04-2026_27-11-2026.xlsx` — original broker report
- `investment planning and results planning.docx` — your original empty planning doc
- `see.pdf` — your file (untouched)

**App source (`src/`)**
- `lib/` — `calculator.js`, `xirr.js`, `goalSolver.js`, `scenarios.js`, `insights.js`, `format.js`, `storage.js`, `mfApi.js`, `backtest.js`, `xlsx.js`, `portfolio.js`, `research.js`, `tax.js`, `phases.js`, `transactions.js`, `forecast.js`
- `components/` — `Header`, `Welcome`, `ModeToggle`, `Wizard`, `steps/index.jsx`, `Dashboard`, `SummaryCards`, `Charts`, `YearTable`, `ScenarioChart`, `SavedPlans`, `InsightPanel`, `PortfolioPlan`, `BacktestTab`, `FundSearch`, `ComparisonChart`, `BacktestAnalytics`, `FuturePicks`, `PlanningHub` (+ `GoalsPanel`, `RebalancingTracker`, `SafetyTax`, `FundWatch`), `LICEvaluator`, `DateCompare`, `Transactions`, `FundForecast`, `ScenarioPlanner`, `AnimatedNumber`, `ui/index.jsx`
- `App.jsx` — 9 tabs and all state
- `index.css` — design tokens, editorial welcome, print/PDF rules

---

## 4. Features built (by tab)

### 📌 My portfolio (first page)
- Your four funds with the **₹10,000/month split**: MOSL ₹3,500 · SBI Healthcare ₹1,500 (₹1,000 + ₹500) · Nippon ₹1,000 · Parag Parikh ₹4,000.
- Editable per-fund SIP, market value, 5y CAGR, allocation donut, return assumption buttons (10% / 12% / Past 19.2%), custom rate, years.
- Projection chart, **fund-vs-fund comparison chart**, per-fund projected table.
- Per-fund projection starts from your real market value (₹85,350 as of 10-Dec NAV).

### ✏️ Plan inputs
- Progressive editable steps: years → monthly SIP → **"How much more do you want to invest?"** → return/inflation → one-time → step-up → per-month `SET` / `+ EXTRA` editor with amount-in-words → advanced per-year return overrides.
- **9 what-if scenario tabs**: Stop & grow, Delayed start, SWP, Windfall, Fund switch, House money, Step-up holiday, Lump vs SIP, Start–Pause–Restart, plus Save/overlay.
- Cycle editor: add/remove invest & pause phases with manual monthly amounts; bars show contributions, shaded bands show phases, continuous-SIP line for comparison.
- Empty states until you type an amount (no fake default data).

### 📊 Dashboard
- Sticky summary strip, KPI cards (invested, final, profit, XIRR, inflation-adjusted), insights panel, growth chart + donut, year-by-year table with `GROWS TO (END)¹` cohort column, scenario range chart, saved plans (up to 3).

### 🕰️ MF past records
- Search any MF via mfapi.in; your 4 funds as one-click presets; **12 researched "better Direct funds"** presets by 6 sectors with reason chips.
- Real NAV SIP backtest: XIRR, absolute return, drawdown, rolling 1/3/5y, SIP vs lump sum, multi-fund overlay, Direct/Regular badges, category warnings.

### 🔍 Next investment
- Pick one candidate fund, compare with any of your four on the same timeline: normalised lump-sum growth and SIP portfolio value, XIRR, drawdown, rolling returns, fit note (overlap/concentration/diversification), saved watchlist.

### 🎯 Planning
- **Goals + stress test** (normal / 2 years at 0% / one −30% year), required SIP and progress.
- **Rebalancing tracker** — current vs target core/sector/debt with action amounts.
- **Post-tax + safety sleeve** — LTCG 12.5% above ₹1.25 L, post-tax corpus, emergency fund and suggested monthly debt SIP.
- **Fund watch** — 12 researched funds scored vs your four, watch toggles.

### 🧾 LIC check
- Policy presets (Jeevan Anand, Labh, Umang, Lakshya, Money Back), cash-flow chart, IRR, **real-date comparison** to your fund SIP starting 06-Apr-2026 through maturity, equal-premium basis, per-fund split table, scorecard with winner badges and verdict.

### 🧾 My transactions
- All 34 real buys (including the 03-Dec and 07-Dec orders) with date, amount, buy NAV, units, current NAV, value and gain per lot.
- Gain-per-lot bars, cumulative invested vs value, fund donut, gain-by-month chart, filterable/sortable table, best/worst lot callout.
- Live NAVs with embedded 10-Dec fallback if API is unreachable.

### 📈 Fund forecast
- Bootstrap Monte Carlo (500/1,000/2,000 paths) from each fund's real 60-month NAV return history.
- Applies your actual monthly pattern to current holdings → fan chart (P10/P25/P50/P75/P90), probability of target, worst drawdown, verdict, NAV-history chart, milestone table.

---

## 5. Core data & formulas

- **Monthly compounding**: `V(m+1) = (V(m) + C(m)) × (1 + r)`, `r = (1+annual)^(1/12) − 1`; contributions at month start.
- **Contribution**: `(base + year × fixedStepUp) × (1 + stepUp%)ⁱʸᵉᵃʳ`, then month override (`set` replaces, `add` adds).
- **XIRR** from monthly cashflows via bisection.
- **Goal solver** — binary search on monthly SIP.
- **Backtest** — units bought at nearest NAV on/before each SIP date, marked monthly at that month's NAV (real drawdowns).
- **Bootstrap** — seeded RNG resampling real monthly returns, applied to your actual monthly amount.
- Oracle values verified: A ₹47,59,314 · B ₹82,74,718 · C ₹12,085/mo · D ₹34,52,751.
- Your totals: **₹78,496 invested → ₹85,350 value (+₹6,854, +8.7%)** as of 10-Dec-2026 NAV.

---

## 6. Verification done

- `npm run build` passes (warning: bundle >500 kB — not a failure).
- Headless Chrome checks on all 9 tabs: no runtime errors.
- Bugs found and fixed along the way: shadowed `fromISO()` parameter, missing `Field`/`Button` imports causing blank tabs, duplicate `BETTER_FUNDS` declaration, rolling-return dates grouped by window, backtest mark-to-market at terminal NAV, chart bars incorrectly scaled, goal insight formula, default amounts appearing when nothing was typed.

---

## 7. Known limitations

- mfapi.in gives **NAV history only** — no expense ratio, AUM, manager quality or risk grade.
- All projections are **planning estimates, not predictions**; bootstrap simulates past behaviour only.
- 5y CAGR windows favour whichever cycle they contain; short 8-month transaction history makes XIRR volatile.
- Money-back policy survival benefits are not modelled — enter their total in the maturity field.
- Sector funds are ~47% of current holdings (25% of new money) — main concentration risk.
- Bundle size warning; no automated test suite.

---

## 8. What to do next (prioritized)

### High value
1. **PDF / one-page report export** — print CSS exists; add a real download button combining portfolio, projections and research picks. (A `see.pdf` file is in the folder — possibly a reference.)
2. **Tax-aware goal planning** — use the existing post-tax helper inside the goal verdict.
3. **Fund watch live refresh** — replace saved static research scores with a scheduled re-fetch and flag when a researched fund's score overtakes yours.
4. **Benchmark overlay** (Nifty 50) — needs a second data source beyond mfapi.in.

### Engineering
5. **Code-split** the 1.07 MB JS bundle via dynamic imports for the heavier tabs.
6. **Automated tests** for the calculation engine (oracles already defined in `BUILD-READY.md`).
7. **Error boundaries** around each tab so a future import mistake cannot blank a page.
8. **PWA / installable app** and hosting so it works on your phone.

### Nice to have
9. **Reminders / notes** per fund and per goal.
10. **SIP calendar** from your real buy dates (6th of month + top-ups).
11. **CSV import of new Dhan reports** directly into My transactions (the `.xlsx` browser reader already exists in `lib/xlsx.js`).
12. **Multi-currency / household mode** — probably unnecessary.

### Explicitly deferred from original scope
- Shareable URL with encoded plan, JSON/CSV export of year table, benchmark index.

---

## 9. Decisions to remember

- All calculations reuse the **same engine** — no separate formulas.
- First page is the **portfolio**, dashboard is its own page.
- No preset amounts in what-if inputs — comparisons use only what you type.
- Amount-in-words under **every** money input.
- Zen Mode and "My actual buys" import tab were removed at your request.
- LIC evaluator is now **built** (was originally parked).
- Keep everything personal: name field, age chip, your funds, your dates.
