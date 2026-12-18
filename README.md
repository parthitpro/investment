# WealthPath

A calculator-first investing web app: forward SIP planning, goal solving, and mutual-fund backtesting with real NAV data.

## Run

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## What it does

- **Plan forward** — years → monthly SIP → one-time → step-up (% and ₹) → per-month overrides → return % (with per-year overrides) → inflation.
- **Reach a goal** — enter a target corpus; the required monthly SIP is solved with binary search and fed into the same engine.
- **Live dashboard** — total invested, final portfolio, profit, XIRR, inflation-adjusted value; year-by-year table; invested-vs-portfolio chart with age/₹ milestones; scenario range (editable 8/12/15%); save and compare up to 3 plans; computed insights.
- **Past records (MF)** — search funds via `api.mfapi.in`, choose a past start date and SIP, and compute returns from actual historical NAVs. Compare multiple funds with drawdown, rolling returns, and SIP-vs-lump-sum.
- **Track what you own** — 34 real Dhan MF buys with live NAVs, per-lot XIRR, month-by-month P&L, lot insights, an LIC policy evaluator, and what-if scenarios; light/dark themes, mobile responsive, reduced-motion support.

## Notes

- All state lives in your browser's localStorage — nothing is uploaded.
- MF data comes from the free [mfapi.in](https://www.mfapi.in/) API; dates are `DD-MM-YYYY` and NAVs are strings, both parsed explicitly.
- The Vite dev proxy (`/mfapi`) is an optional fallback; the API sends `Access-Control-Allow-Origin: *`, so direct fetch works.
- Educational estimates only — not financial advice.

## Docs

- `PLAN.md` — product scope and locked decisions
- `UI-SKILLS.md` — UI/motion libraries and references
- `BUILD-READY.md` — execution runbook, oracles, UX checklist, review strategy
