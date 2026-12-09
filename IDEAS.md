# Feature Ideas — noted 27 Nov 2026

## 1. SIP Pause / "invest for 10 years, then stop" (requested — build next)

**Where:** a separate section/card inside the **✏️ Plan inputs** tab only.

**User story:** "I plan for 24 years, but I will invest for the first 10 years and then stop. Show me what happens to the money afterwards."

**Inputs:**
- Active SIP years (default 10) — invest only for the first N years of the horizon.
- Pause years (default rest of horizon) — no contributions, but the corpus keeps compounding.
- Optional **resume after X years** (SIP holiday) — restart SIP, optionally at a new amount.
- Optional **withdrawal at year Y** — e.g. house down payment, lump sum removed from the corpus.
- Return assumption during the pause (same rate by default, overridable).
- Horizon inherited from the main plan (e.g. 24 years).

**Engine (no change to core math):**
- New `projectWithPhases(plan, phases)` walking month by month.
- Contributions: `base SIP` during active months, `0` during pause, `resumed SIP` after resume; step-ups apply only during active months.
- Returns applied **every month including the pause** using the existing `monthlyRate()`.
- Withdrawals subtract from corpus at the chosen month and reduce the invested base.
- Output series: `{ month, year, phase, invested, value, contribution, withdrawal }`.

**Visuals:**
- Portfolio value line with a **shaded pause region** (ReferenceArea) and phase labels.
- Side-by-side comparison: **continuous SIP vs stop-after-N-years** on the same chart.
- Yearly contribution bars showing contributions dropping to zero after year N.
- Tables: final corpus, total invested, growth during the pause, year the corpus crosses a milestone.
- Personal copy: *"You stopped investing in year 10. Your money still grew from ₹X to ₹Y."*

**Guardrails:** same return assumption used in both curves so the comparison is fair; print-friendly; no LIC code.

---

## 2. Similar scenario features worth adding (recommendations)

| # | Feature | Question it answers | Effort |
|---|---|---|---|
| 2 | **Delayed start** | "What if I start 3/5 years later?" — shows the cost of waiting. | Small |
| 3 | **Withdrawal / SWP phase** | "After 24 years, can I withdraw ₹50,000/month for 20 years?" — retirement drawdown. | Medium |
| 4 | **Windfall injection** | "I get a ₹5 L bonus in year 8 — what does it become by the end?" | Small |
| 5 | **Fund switch at year Y** | "Move from sector funds to flexi cap after 10 years" — reallocation scenario. | Medium |
| 6 | **Milestone withdrawal** | "Take ₹15 L for a house in year 12, then keep investing" — goal-withdrawal combo. | Medium |
| 7 | **Step-up holiday** | Pause the yearly SIP increase for a few years, then resume. | Small |
| 8 | **Lump sum vs SIP** | "₹10 L today vs ₹10,000/month" on the same timeline. | Small |
| 9 | **Accumulate → pause → withdraw** | Full life-phase plan in one chart: invest, coast, draw down. | Large |
| 10 | **Two-plan overlay** | Save "my plan" and "scenario plan", overlay both on one chart. | Small |

**Best next after #1:** **#2 Delayed start** (tiny engine change, big behavioural impact) and **#4 Windfall** (uses the same phase engine).

---

## Note

All features must reuse the existing `project()` / monthly-compounding engine — no separate formula. Keep the first page (My portfolio) and Dashboard unchanged; scenario controls live in **Plan inputs**.
