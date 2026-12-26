# Research archive

Persistent files for the mutual-fund research behind the **🔬 Research** tab.
Generated on 18 Dec 2026 and refreshed on 27 Dec 2026 from live `api.mfapi.in`
Direct-Plan Growth NAV history (latest NAV date **24 Dec 2026**) and the fund
list in `src/components/Research.jsx`.

The human-readable write-up lives in [`../FUND_RESEARCH.md`](../FUND_RESEARCH.md)
(§2 method, §4 researched alternatives, §7–§12 fund notes and score tables).

## Files

| File | What it contains |
|---|---|
| `all-funds.json` | All 54 funds: scores, score-window metrics (CAGR / max DD / SD), 24 Dec 2026 entry stats, every 8%+ drawdown episode (with down / recovery days in days) plus a `drawdownSummary`, rolling 3Y/5Y stats, 2026 return, data-quality notes, risk note |
| `all-funds.csv` | Spreadsheet version of the same one row per fund |
| `entry-snapshot.json` | The 24 Dec 2026 snapshot used by the picker (price, drawdown, zone, 1Y/3Y win rate and median) |
| `nav-index.json` | Index of the saved NAV files (code, rows, first/latest date) |
| `nav/<code>.csv` | Cleaned daily NAV history for each fund (`date,nav`) — one-day feed spikes removed |
| `batches/owned.json` | 4 owned funds (MOSL, PPF, SBIH, NIP) |
| `batches/researched-main.json` | 8 main researched alternatives from `BETTER_FUNDS` |
| `batches/batch1-large-cap-large-mid-cap.json` | Batch 1 — 15 Large Cap + Large & Mid Cap funds |
| `batches/batch2-flexi-cap-multi-cap.json` | Batch 2 — 13 Flexi Cap + Multi Cap funds |
| `batches/batch3-focused-mid-cap.json` | Batch 3 — 10 Focused + Mid Cap funds |
| `batches/runnerups.json` | 4 runner-ups added 18 Dec 2026 |
| `scripts/build-archive.mjs` | Script that regenerates everything above |

## Method (same as the app)

- **Score** = `CAGR − 0.35×|maxDD| − 0.20×SD(1-year rolling returns)` over the last
  5 years ending **26 Nov 2026** (shorter window for young funds; see
  `scoreMetrics.windowYears`).
- `publishedScore` is the score shown in the app; `computedScore` is the same
  formula re-run when this archive was built (matches within ~0.05).
- **Drawdowns** are peak → trough → recovery episodes of 8% or deeper.
- **Entry stats** measure forward 1Y / 3Y outcomes from every past day spent in
  the same below-high zone the fund is in on 24 Dec 2026.
- **Drawdown days**: each 8%+ episode has `downDays` (peak → trough),
  `recoverFromLowDays` (trough → old peak reclaimed) and `recoveryDays`
  (peak → old peak reclaimed). `drawdownSummary` gives counts and averages.
- Isolated one-day NAV spikes that immediately revert are dropped; the removed
  ticks are listed under `dataQuality.droppedSpikes` (only Quant Large & Mid Cap,
  27 May 2015).

## Rebuild

From the repo root (needs network access to mfapi.in):

```powershell
node research/scripts/build-archive.mjs
```

The script reads the fund list from `src/components/Research.jsx`, so if funds
are added there, re-run it to refresh the archive.

## Note

Educational analysis only, not financial advice. mfapi.in provides NAV history
only — expense ratio, AUM, fund manager and risk grade must be checked
separately before investing.
