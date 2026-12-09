# WealthPath — Full Code & Data Review

Reviewed: everything in the project folder (docs, `src/` components + libs, entry/config files, data exports).
Build status: `npm run build` succeeds (Vite 7.3.8, 2292 modules).

> **Resolution log (10 Dec 2026):** all 19 findings below have been fixed and
> committed one batch at a time. See `git log` for the individual fixes; this file
> is kept as the original audit record.

---

## Verdict

Solid personal tool with a genuinely correct projection engine. The math core
(calculator, XIRR, goal solver) reproduces all four documented oracles exactly.
The problems are at the **presentation and data-consistency layer**: several
charts/labels compute from fields that don't exist, one projection path
double-counts money, and the hardcoded portfolio has drifted from the real
order history. None of it is architecturally hard to fix.

Oracles verified in Node:

| Check | Expected | Got |
|---|---|---|
| A | ₹47,59,314 | ✅ |
| B | ₹82,74,718 | ✅ |
| C | ₹12,085.004 /mo | ✅ |
| D | ₹34,52,751 | ✅ |
| XIRR | 12% | ✅ |

---

## 🔴 High — wrong numbers shown to the user

### 1. "Today's ₹" line is wrong at every year boundary
`src/components/Charts.jsx:34`
```js
real: row.value / Math.pow(1 + inflation/100, row.year - 1 + (row.month % 12) / 12)
```
`row.month % 12` is `0` on months 12, 24, 36…, so the deflator drops back to a
whole year exactly when it should be highest. The real-value line sawtooths and
is visibly too high on the year-end point of every 12-month block.
Use `(row.month - 1) / 12` (or a month index that never wraps).

### 2. Windfall is counted twice in "invested"
`src/lib/phases.js:48-60`
```js
if (...) contribution += windfallAmount   // 48
if (...) invested += windfallAmount       // 49
...
invested += contribution                  // 60  ← contains the windfall again
```
Every windfall scenario inflates `invested` by 2× the windfall, so the
"profit / extra created" figure is understated by the windfall amount, and the
chart's invested line jumps twice as high as the money actually put in.

### 3. "Fund Profit % Comparison" chart is empty
`src/components/Transactions.jsx:635-643` reads `gainPct`, but `totals.byFund`
objects only define `pct` (`:171`). Result: `undefined` sort keys, NaN bars,
`Number(undefined).toFixed()` labels, and every cell painted red. Chart will
look broken on every load. Use `pct`.

### 4. Portfolio tab silently overwrites the user's plan
`src/components/PortfolioPlan.jsx:19-21`
```js
useEffect(() => { update({ monthly: plannedMonthly, oneTime: startingValue }) },
  [plannedMonthly, startingValue])
```
Opening the Portfolio tab replaces the plan's monthly SIP and lump sum with the
hardcoded portfolio totals (₹10,000/mo, ₹73,469). Because `App.jsx:67` persists
state on every change, this is **permanent** — a user who typed a custom plan
loses it just by visiting that tab. Either drop the effect or gate it behind an
explicit "Use my portfolio values" action.

### 5. SWP "Total withdrawn" shows net invested, not withdrawals
`src/components/ScenarioPlanner.jsx:207` displays `swpResult.invested`.
`projectWithSWP` (`phases.js:88-112`) defines `invested` as
`contributions − withdrawals`, i.e. net money in. It never accumulates a
`totalWithdrawn`, so the card labelled "Total withdrawn" reports the opposite
kind of number. Add a withdrawal accrual to the function and display that.

### 6. Forecast verdict says "Slow down" before a target exists
`src/components/FundForecast.jsx:53-57` + `src/lib/forecast.js:80`
With an empty target, `probability` is forced to `0`, which falls into the
`< 40` branch → "Slow down — this target is unlikely" on first paint, with no
target set. Handle `target === 0` as "set a target to see a verdict".

### 7. The Monthly P&L page doesn't exist in a production build
`monthly-pnl.html` + `src/monthly-pnl-main.jsx` are a second entry point, but
`vite.config.js` defines no `build.rollupOptions.input`. `dist/` confirms it:
only `index.html` is emitted. The page works under `npm run dev` but 404s after
`npm run build` / `npm run preview`. Add the HTML input to the build config
(or document it as dev-only).

---

## 🟠 Medium — correctness / consistency

### 8. Two disagreeing sources of portfolio truth
| Source | Invested | Value | NAV snapshot |
|---|---|---|---|
| `src/lib/transactions.js` (31 buys) | ₹72,996.40 | computed live | 27-11-2026 |
| `src/lib/portfolio.js` `DEFAULT_PORTFOLIO` | ₹68,998 | ₹73,469 | mixed 26/27 Nov |
| Docs (`PROJECT_STATUS.md:113`) | ₹68,997 | ₹73,568 | 27-11-2026 |

The SBI Healthcare leg ($23,999 invested) is missing the 03-Dec ₹3,999.80 buy,
and `portfolio.js` NAVs differ from `LAST_KNOWN_NAVS` in the same codebase
(e.g. MOSL 40.4214 vs 40.6817). Derive `DEFAULT_PORTFOLIO` from
`TRANSACTIONS` × `LAST_KNOWN_NAVS` instead of duplicating numbers.

### 9. Data count is stale in code and docs
`src/lib/transactions.js:3` says "Your 30 real MF purchases … Apr–Nov 2026",
but the array has **31** rows and includes the **03 Dec 2026** SBI buy
(₹3,999.80). The Dhan export (`…08-12-2026.csv`) also totals 31 buys /
₹72,996.40. `PROJECT_STATUS.md:94` and `:113` repeat the 30 / ₹68,997 figures.

### 10. Docs advertise removed or unbuilt things
- `README.md:20` and `PLAN.md:33,115,168` still describe **Zen Mode**; there is
  no Zen toggle in `Header.jsx`.
- `BUILD-READY.md:19` claims 21 deps + 4 dev; `package.json` now has 20 deps +
  4 dev with a different set (framer-motion, sonner, date-fns, day-picker…).
- `BUILD-READY.md:190` requires "**zero LIC code**", but `LICEvaluator.jsx`
  exists and is imported (`App.jsx:13`) and rendered (`App.jsx:214`).
- Component tables in `BUILD-READY.md` don't list the newer tabs
  (Transactions, MonthlyPnl, LotInsights, ScenarioPlanner, FundForecast, ML).

### 11. Wizard copy hardcodes ₹10,000/month
`src/components/steps/index.jsx:248` — "Your ₹10,000/month is already working"
regardless of `plan.monthly`. Show the real value.

### 12. Step numbering is out of order
Render order (`Wizard.jsx:18-23`) is Years(1) → Amount(2) → **Extra (unnumbered)**
→ Returns(**3**) → OneTime(**4**) → StepUp(**5**) → MonthEditor(**6**). The
Extra card sits between step 2 and step 3 with no number, so the sequence reads
1, 2, [blank], 3, 4, 5, 6.

### 13. "Retry" button does nothing
`src/components/Transactions.jsx:709` — `onClick={() => setCycleFund((f) => f)}`
sets the same value, so no state change and no re-render. Likely meant to
advance or reset the cycle fund.

### 14. Mislabelled summary card
`src/components/SummaryCards.jsx:33` — title "XIRR / CAGR" but only an XIRR
value is shown. Rename to "XIRR" or surface CAGR too.

---

## 🟡 Low — hygiene

- `PortfolioPlan.jsx:42-43` computes `effectiveMonthly` / `effectiveStart` that
  are never read, and double-counts the base SIP into the per-fund split.
- `GoalsPanel` prop `monthly` shadows the module-level `monthly` helper — works,
  but confusing.
- `Transactions.jsx` builds `timelineWithForecast` partly in render (`base`
  array) instead of memoising the whole thing; fine at this size, but the
  `useMemo` dependency list doesn't include `timeline`'s underlying `forecastMonths`
  ordering assumptions — brittle.
- Main bundle is 1.12 MB / 322 kB gzip and Vite warns >500 kB. Recharts is the
  bulk; lazy-loading already helps the add-on tabs, but the core bundle could be
  split.
- `index.html` `theme-color` is `#0b1020` while the light background is
  `#f5f3ed` — mobile chrome will mismatch in light mode.
- `parseDmyToMs` (`transactions.js:93-97`) falls back to `Date.now()` on a bad
  date string, silently producing a zero-year XIRR denominator instead of
  failing loudly.
- `see.pdf` (2.8 MB) is an external reference doc, not project source — not
  line-reviewable; `investment planning and results planning.docx` is the
  original requirements brief (matches PLAN.md).

---

## Strengths

- **Engine is trustworthy.** `calculator.js` monthly-compounding, step-up,
  overrides, and the goal solver all match the documented oracles to the rupee;
  `xirr.js` bisection is correct on the test case.
- **Good resilience.** NAV fetch has localStorage TTL cache, `LAST_KNOWN_NAVS`
  fallback, and an `InspectorBoundary` error boundary around the P&L charts.
- **Above-average UX for a personal tool** — tabbed shell, lazy-loaded heavy
  tabs, print stylesheet, reduced-motion handling, dark theme, explicit
  "assumption, not a promise" copy.
- **Data plumbing is real**, not mocked: Dhan CSV parsing, mfapi.in history,
  per-lot XIRR, lot analytics, Monte-Carlo forecast.
- Clean separation of `lib/` (pure math) from `components/` (presentation),
  which is why the oracles can be verified independently.

---

## Suggested order of work

1. `Charts.jsx:34` deflator (one line, visible every year).
2. `Transactions.jsx:635-643` `gainPct` → `pct` (chart currently dead).
3. `PortfolioPlan.jsx:19-21` remove/gate the overwrite (data-loss bug).
4. `phases.js` windfall double-count.
5. `ScenarioPlanner.jsx:207` total-withdrawn.
6. `FundForecast.jsx` no-target verdict.
7. `vite.config.js` add the `monthly-pnl.html` build input.
8. Regenerate `DEFAULT_PORTFOLIO` from `TRANSACTIONS` + `LAST_KNOWN_NAVS`;
   update the three docs' counts/values.
