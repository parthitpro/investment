# BUILD-READY — Execution Runbook for WealthPath

> **Status: historical runbook (pre-build).** The app has since been built; for the
> current feature set and status use `PROJECT_STATUS.md`, and for the latest audit
> see `REVIEW.md`. Some items below (notably Zen Mode) were later changed or removed.
> Sources of truth: `PLAN.md` (product scope) + `UI-SKILLS.md` (UI/motion stack).

---

## 0. Current state (verified)

**Files already present in `C:\data\investment`:**
- `PLAN.md` — finalized product plan
- `UI-SKILLS.md` — skills inventory
- `BUILD-READY.md` — this runbook
- `package.json`, `package-lock.json`, `node_modules/` — dependencies installed
- `index.html`, `vite.config.js`, `src/main.jsx`, `src/lib/utils.js` — scaffold only (no app code)
- `investment planning and results planning.docx` — user's empty doc (leave alone)

**Installed packages (20 dependencies + 4 dev, see `package.json`):**
react 19, react-dom 19, vite 7, @vitejs/plugin-react 5, tailwindcss 4, @tailwindcss/vite 4, recharts 3, @number-flow/react 0.6.2, react-day-picker 10.0.2, date-fns 4.4.0, framer-motion 12, lucide-react, sonner 2, @radix-ui/react-{slot,dialog,dropdown-menu,select,separator,slider,switch,tabs,tooltip}, clsx, tailwind-merge, class-variance-authority.

**Known issue to clear first:** esbuild postinstall unapproved → run `npm install-scripts approve esbuild` (or `npm rebuild esbuild`) before `npm run dev`.

---

## 1. Locked decisions (do not re-ask)

- React + Vite (JS/JSX), Tailwind v4, shadcn-style components, Recharts v3 via shadcn Chart.
- Defaults: **15 yrs, ₹10,000/mo, 12% return, 6% inflation, 10% step-up, ₹1 Cr goal, ₹0 one-time**; scenarios **8/12/15% editable**; light theme default with dark toggle; backtest **last 10 yrs, ₹5,000/mo, ₹0 lump sum**; Indian number format; resume last plan + "New plan".
- DOB **17-04-2000** → live age, age 26 → 41 timeline, age milestones, "₹1 Cr by age 41", horizon buttons to age 35/40/60.
- Features: wizard (years → monthly/target → one-time → step-up %+₹ → per-month overrides → return % + per-year override → inflation), goal solver, dashboard cards + year table + 3 charts + scenario overlay + up to 3 saved plans + insights, MF backtest with real NAVs + analytics + multi-fund compare + category badges, dark mode, mobile responsive, reduced motion.
- **LIC evaluator is parked — do NOT write any LIC code.**
- Deferred: tax/LTCG, benchmark overlay, export/import, shareable URL.
- No second chart library; no external template.

---

## 2. Oracle values for instant math verification (computed and independently re-verified with a closed-form formula)

| Case | Inputs | Expected |
|---|---|---|
| A | 15y, ₹10,000/mo, 12%, **no step-up** | invested ₹18,00,000 · final **₹47,59,314** |
| B | 15y, ₹10,000/mo, 12%, **10% step-up** (defaults) | invested ₹38,12,698 · final **₹82,74,718** |
| C | Goal solver for ₹1 Cr @12%, 10% step-up | required monthly ≈ **₹12,085** |
| D | Real value of B at 6% inflation | ≈ **₹34,52,751** |

Contribution formula: `C(m) = (base + y×fixedStepUp) × (1+stepUpPct/100)^y`, then month override; `r = (1+annual)^(1/12)−1`; `V(m+1) = (V(m)+C(m))×(1+r)`; one-time added at m=0.

---

## 3. File manifest to create (in execution order)

| # | File | Purpose |
|---|---|---|
| 1 | `src/index.css` | Tailwind import, oklch color tokens, chart vars, reduced-motion |
| 2 | `src/lib/format.js` | Indian ₹ formatting, compact Cr/L, percent, date helpers |
| 3 | `src/lib/xirr.js` | XIRR from monthly cashflows (bisection) |
| 4 | `src/lib/calculator.js` | `project()`, `monthlyContribution()`, `monthlyRate()`, year rows, summary |
| 5 | `src/lib/goalSolver.js` | Binary search required monthly SIP |
| 6 | `src/lib/scenarios.js` | 8/12/15% projections (editable) |
| 7 | `src/lib/insights.js` | Computed plain-English insight lines + age lines |
| 8 | `src/lib/mfApi.js` | mfapi.in search/scheme fetch, localStorage cache, proxy/direct fallback |
| 9 | `src/lib/backtest.js` | NAV-based SIP, drawdown, rolling returns, SIP vs lump sum |
| 10 | `src/lib/storage.js` | Load/save app state in localStorage, resume + New plan |
| 11 | `src/components/ui/*` | button, card, input, slider, tabs, switch, tooltip, badge, separator, skeleton, chart (shadcn-style) |
| 12 | `src/components/AnimatedNumber.jsx` | NumberFlow wrapper + tabular-nums + reduced-motion fallback |
| 13 | `src/components/Header.jsx` | Logo, age chip, theme toggle, New plan |
| 14 | `src/components/ModeToggle.jsx` | Plan forward ↔ Reach a goal |
| 15 | `src/components/Wizard.jsx` | Progressive steps, all editable |
| 16 | `src/components/steps/*.jsx` | Years, Monthly/Goal, OneTime, StepUp, MonthEditor, Returns, Inflation |
| 17 | `src/components/Dashboard.jsx` | Composes summary, charts, table, scenarios, saved plans, insights |
| 18 | `src/components/SummaryCards.jsx` | 5 cards incl. real value + animated numbers |
| 19 | `src/components/Charts.jsx` | Invested vs portfolio + milestones + real-value dashed line |
| 20 | `src/components/YearTable.jsx` | Year rows + stacked invested/profit bars |
| 21 | `src/components/ScenarioChart.jsx` | Editable 8/12/15% overlay + table |
| 22 | `src/components/SavedPlans.jsx` | Save/name/rename/delete/overlay up to 3 |
| 23 | `src/components/InsightPanel.jsx` | Computed insight lines |
| 24 | `src/components/BacktestTab.jsx` | Fund search, dates, SIP inputs, results |
| 25 | `src/components/FundSearch.jsx` | mfapi.in search + add fund |
| 26 | `src/components/ComparisonChart.jsx` | Multi-fund overlay + results table + category badges |
| 27 | `src/components/BacktestAnalytics.jsx` | Drawdown, best/worst month, rolling 1/3/5y, SIP vs lump sum |
| 28 | `src/App.jsx` | Wire everything, tabs, theme state, persistence |
| 29 | `README.md` | Run instructions |

---

## 4. Execution phases + checkpoints

### Phase 0 — Toolchain (2 min)
- [ ] `npm install-scripts approve esbuild` (fallback `npm rebuild esbuild`)
- [ ] `npx vite --version` → 7.x
- Checkpoint: no script warnings blocking Vite.

### Phase 1 — Calculation engine (8 min)
- [ ] Create files 2–10 (pure functions, no JSX).
- [ ] Quick node check against oracle A/B/C/D — must match within rounding.
- Checkpoint: `calculator.project()` returns expected values; goal solver ≈ 12,085.

### Phase 2 — UI foundation (6 min)
- [ ] `src/index.css` with Tailwind + tokens (emerald/teal portfolio, violet/indigo invested, dark parity).
- [ ] shadcn-style `ui/*` components (files 11–12).
- Checkpoint: no missing imports; `cn()` helper works.

### Phase 3 — Wizard (7 min)
- [ ] Files 13–16, all steps editable, resume + New plan, DOB/age chip.
- Checkpoint: changing any input updates plan state immediately.

### Phase 4 — Dashboard (8 min)
- [ ] Files 17–23.
- Checkpoint: summary matches oracle B; charts render; scenario inputs editable; saved plans overlay.

### Phase 5 — Backtest (8 min)
- [ ] Files 8, 9, 24–27; dev proxy `/mfapi` already in `vite.config.js`.
- Checkpoint: 1 fund loads real NAVs; 2 funds compare; analytics render; failure state shows error, not crash.

### Phase 6 — Wire + polish (4 min)
- [ ] `App.jsx`, README, theme/Zen/reduced-motion, mobile layout.
- Checkpoint: dark mode, Zen blur, phone width.

### Phase 7 — Verify (5 min)
- [ ] `npm run build` succeeds.
- [ ] `npm run dev` → app loads with locked defaults.
- [ ] Oracle A/B/C/D match.
- [ ] Backtest with 1 and 2 funds.
- [ ] Confirm the LIC evaluator is present and wired (`LICEvaluator.jsx` + App tab).

---

## 5. Risk → mitigation (pre-decided)

| Risk | Mitigation |
|---|---|
| mfapi.in API | **RESOLVED (verified live 27 Nov):** base is `https://api.mfapi.in`; search `/mf/search?q=...`, history `/mf/{code}`, latest `/mf/{code}/latest`. CORS header `Access-Control-Allow-Origin: *` confirmed → direct fetch works. `date` is `DD-MM-YYYY` and `nav` is a string — parse explicitly. Old `/api/search` + `/api/scheme` return 404. Vite proxy target corrected to `api.mfapi.in` as fallback. |
| react-day-picker v10 vs shadcn Calendar | **RESOLVED (verified via shadcn docs):** v10 is the current supported version — use the current shadcn `calendar.tsx` pattern (`getDefaultClassNames`, `DayButton`, `Locale` exports) and pass `timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}` to prevent off-by-one-day selection. Native date input remains a fallback. |
| NumberFlow + Indian formatting | Use `Intl.NumberFormat('en-IN')` pattern; test ₹1,00,000 rendering; tabular-nums |
| Recharts v3 API changes | Follow v3 docs: `var(--chart-1)` tokens, `ChartContainer` needs height, no `layout` on `<Bar>` when parent sets it |
| esbuild script unapproved | Phase 0 |
| Radix maintenance | Fine for this build; no migration now |
| Motion feels too flashy | Subtle presets, reduced-motion, skip loud text effects |

---

## 5b. User-journey review — fixes to include during build

Walked through the app as a first-time, slightly anxious user (26y 7m, ₹10k/mo, ₹1 Cr goal). Findings:

1. **First run must ask the years question first** — not land on a dashboard full of numbers. Show a calm focused step: "How many years are you planning for?" with "Age 26 → 41" live, then continue.
2. **Goal mode needs affordability feedback** — if required SIP is ₹12,085 vs the user's ₹10,000, say so in plain words and offer "extend to age 43" / "raise step-up" instead of just showing a number.
3. **Month editor must group by year** (15 collapsible year sections), not a flat 180-row grid. Add bulk "add ₹X to every month" and per-year "add ₹X to all 12 months". Clearing an override reverts to computed.
4. **Explain step-up in real numbers** — e.g. "₹10,000/mo now → ₹37,975/mo in year 15" next to the % and ₹ inputs.
5. **Animated numbers settle on commit, not every keystroke** — debounce NumberFlow updates; respect `prefers-reduced-motion`. Constant rolling digits while typing feels noisy.
6. **Sticky summary header** while scrolling the year table (from UX research) — keep portfolio value and age range visible.
7. **Return input needs honest framing** — "This is an assumption, not a promise"; scenarios labelled Conservative / Base / Aggressive.
8. **Backtest clarity** — distinguish Direct vs Regular plans, show "NAV as of DD-MM-YYYY", contextual note on max drawdown ("normal for equity funds"), and category-mismatch warning before comparing unlike funds.
9. **Saved plans** — name at save time + "last saved" timestamp; "New plan" clearly visible in header.
10. **Zen Mode discoverability** — eye icon with tooltip in header; blur all ₹ amounts in one tap, including charts and tables.

None of these change locked decisions; they are implementation details of the same features.

**Verification of the earlier "years first" uncertainty:** the original request said *"See what I want first ask me how many years I am planning for ? and later can be expand of it"* — so a focused years-first step is the correct reading, not an assumption.

---

## 6. Ready commands (copy-paste at build time)

```
npm install-scripts approve esbuild
npm run dev
npm run build
```

---

## 7. Approval gate

**Do not create any of the 29 files above until the user says "build".**
On approval: execute Phases 0→7 **manually** (one continuous context for consistency), then run the two parallel review agents below, fix any findings, and report concisely.

---

## 8. Execution strategy (approved) — manual build + parallel review agents

**Build:** I implement all 29 files myself, sequentially, through Phases 0→7. No subagent writes application code — this keeps the shared plan-object shape, number formatting, naming, and CSS tokens consistent across wizard → engine → dashboard → charts → backtest.

**After Phase 7, launch two `general` subagents in parallel (read-only — report, do not edit):**

| Agent | Brief | Success criteria |
|---|---|---|
| **1. Math / engine audit** | Read `BUILD-READY.md` §2 oracles and the engine files (`format`, `xirr`, `calculator`, `goalSolver`, `scenarios`, `backtest`). Recompute cases A–D and check XIRR, year-table totals, per-year overrides, one-time amount, and inflation real value. | All four oracles match; no formula or cashflow-sign errors; report any mismatch with file and line. |
| **2. UX / integration audit** | Read `BUILD-READY.md` §5b and `UI-SKILLS.md` §5. Inspect the app files for the 10 user-journey fixes, accessibility (`tabular-nums`, `prefers-reduced-motion`, arrow indicators, keyboard calendar), dark mode, verified mfapi.in endpoints (`api.mfapi.in/mf/...`, `DD-MM-YYYY` parsing), and the wired LIC evaluator. | All 10 UX items present or explicitly justified; LIC tab present; no broken endpoints; report gaps with file and line. |

**Then:** I fix whatever they report, re-run `npm run build` and the oracle check, and give the user a short final summary.

**Why not parallel builders:** subagents start with fresh context; with one interconnected plan object, drift in naming/formatting would cost more to reconcile than it saves. Review-only delegation keeps the leverage without the consistency risk.

**Future delegation candidate:** the parked LIC evaluator (if ever approved) is self-contained enough to assign to one agent wholesale.
