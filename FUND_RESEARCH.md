# Direct Mutual Fund Research — saved 27 Nov 2026

> Kept for later reference. Reusable for rebalancing, next-investment decisions, and future app features.
> Source: **mfapi.in** (free Indian MF NAV API) — live queries made on 27 Nov 2026; NAVs as of **26-11-2026**.
> Educational screen only — **not financial advice**.

---

## 1. Universe

| Item | Count |
|---|---:|
| Total schemes listed at `https://api.mfapi.in/mf` | 38,083 |
| Direct plans | **12,676** |
| Regular plans | 25,407 |

Only **Direct + Growth** plans were considered. IDCW/dividend/bonus/payout variants were excluded.

---

## 2. Method

For each candidate, full NAV history was fetched from `https://api.mfapi.in/mf/{code}` and:

1. Rows parsed from `DD-MM-YYYY` → ISO, sorted ascending.
2. Only **active** funds: last NAV date ≥ `2026-11-01`.
3. Last **5 years** of NAV used; funds with <250 daily rows excluded.
4. Metrics:
   - `CAGR5 = (lastNav / firstNav)^(1/years) − 1`
   - `maxDD` = worst peak-to-trough drop from the daily NAV series
   - `sd` = standard deviation of 1-year rolling NAV returns inside the 5y window
   - **`score = CAGR5 − 0.35 × |maxDD| − 0.20 × sd`**
5. Sanity filter: exclude any fund with drawdown worse than −70% (data anomaly / split distortion).
6. Candidates screened: up to 60 per category; Power & Infra widened to 220 using keywords `power|infra|utilities|construction|capital goods`. Roughly **250 NAV histories** evaluated.

Ranking is **risk-adjusted** — a fund only made the list if it beat the user's own fund in that category on the same score.

---

## 3. Your funds — benchmark scores

| Fund | Code | 5y CAGR | Max DD | SD | Score |
|---|---:|---:|---:|---:|---:|
| Motilal Oswal Large & Midcap Direct Growth | 147704 | 18.54% | −26.06% | 20.28 | **5.36** |
| Parag Parikh Flexi Cap Direct Growth | 122639 | 12.59% | −17.57% | 15.30 | **3.38** |
| SBI Healthcare Opportunities Direct Growth | 119783 | 20.93% | −17.42% | 18.63 | **11.11** |
| Nippon India Power & Infra Direct Growth | 118763 | 19.56% | −25.56% | 28.37 | **4.94** |

---

## 4. Top 12 — 2 per sector (all beat their benchmark)

### Large & Mid Cap
| Fund | Code | 5y CAGR | Max DD | SD | Score |
|---|---:|---:|---:|---:|---:|
| Invesco India Mid Cap Fund - Direct Plan - Growth | 120403 | 20.83% | −20.07% | 18.24 | **10.15** |
| HDFC Mid Cap Fund - Direct Plan - Growth Option | 118989 | 19.45% | −16.76% | 18.78 | **9.83** |
| *(runner-up: Invesco India Large & Mid Cap, 120357 — score 9.07)* | | | | | |

### Flexi Cap
| Fund | Code | 5y CAGR | Max DD | SD | Score |
|---|---:|---:|---:|---:|---:|
| ITI Flexi Cap Fund - Direct Plan - Growth Option | 151379 | 24.01% | −21.44% | 20.91 | **12.32** |
| HDFC Flexi Cap Fund - Direct Plan - Growth Option | 118955 | 18.81% | −13.32% | 14.70 | **11.21** |
| *(runner-up: Helios Flexi Cap, 152135 — score 10.16)* | | | | | |

### Healthcare / Pharma
| Fund | Code | 5y CAGR | Max DD | SD | Score |
|---|---:|---:|---:|---:|---:|
| HDFC Pharma and Healthcare Fund - Direct Plan - Growth | 152082 | 32.24% | −14.91% | 15.42 | **23.93** |
| Kotak Healthcare Fund - Direct Plan - Growth Option | 152214 | 24.39% | −18.05% | 11.21 | **15.83** |
| *(runner-up: Tata Nifty MidSmall Healthcare Index, 152564 — score 12.75)* | | | | | |

### Power & Infra
| Fund | Code | 5y CAGR | Max DD | SD | Score |
|---|---:|---:|---:|---:|---:|
| ICICI Prudential Infrastructure Fund - Direct Plan - Growth | 120621 | 20.71% | −19.11% | 23.38 | **9.34** |
| Bank of India Manufacturing & Infrastructure Fund - Direct Plan - Growth | 119364 | 21.10% | −24.19% | 21.51 | **8.33** |
| *(runner-up: Motilal Oswal Infrastructure Fund, 153484 — score 8.32)* | | | | | |

### Small Cap (new category for the portfolio)
| Fund | Code | 5y CAGR | Max DD | SD | Score |
|---|---:|---:|---:|---:|---:|
| Edelweiss Small Cap Fund - Direct Plan - Growth | 146196 | 16.15% | −22.86% | 18.46 | **4.45** |
| Quant Small Cap Fund - Direct Plan - Growth Option | 120828 | 17.97% | −25.17% | 25.89 | **3.98** |
| *(runner-up: Canara Robeco Small Cap, 146130 — score 2.45)* | | | | | |

### Debt / stability sleeve (new category for the portfolio)
| Fund | Code | 5y CAGR | Max DD | SD | Score |
|---|---:|---:|---:|---:|---:|
| HDFC Ultra Short to Short Term Fund - Direct Plan - Growth | 118942 | 6.76% | −0.35% | 1.06 | **6.42** |
| Mirae Asset Ultra Short to Short Term Fund - Direct Plan - Growth | 118840 | 6.68% | −0.34% | 1.07 | **6.35** |
| *(runner-up: DSP Liquid Fund, 119125 — score 6.35)* | | | | | |

---

## 5. Important limitations

- mfapi.in exposes **NAV history only** — **no expense ratio, AUM, fund manager, or risk grade**. Those must be checked separately before investing.
- A 5-year window favours whichever market cycle it contains; recent strong performers may revert.
- Some results are **index funds** (e.g. healthcare and infra index funds) — included because they beat the benchmark on the same score.
- Direct-Plan-IDCW and delisted/closed schemes were excluded using freshness and data-sanity filters.
- Past performance does not guarantee future results. This is a screening tool, not a recommendation.

---

## 6. Where this is used in the app

- `src/components/BacktestTab.jsx` → `BETTER_FUNDS` constant holds the 12 funds above, with **Add all 12** and individual **Add** buttons, category badges and reason chips.
- `src/components/FuturePicks.jsx` → search any candidate and compare against your four funds on the same timeline (SIP + lump sum, XIRR, drawdown, rolling returns, fit note).

To re-run the research later, repeat the method in §2 with the current `api.mfapi.in/mf` list and NAV histories; update this file and the `BETTER_FUNDS` constant together.
