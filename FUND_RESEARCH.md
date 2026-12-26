# Direct Mutual Fund Research — saved 27 Nov 2026

> Kept for later reference. Reusable for rebalancing, next-investment decisions, and future app features.
> Source: **mfapi.in** (free Indian MF NAV API) — live queries made on 27 Nov 2026; NAVs as of **26-11-2026**.
> Educational screen only — **not financial advice**.
> Machine-readable archive of all 54 funds (metrics, drawdowns, entry stats, cleaned daily NAV CSVs, rebuild script): [`research/README.md`](research/README.md) — saved 18 Dec 2026, refreshed 27 Dec 2026 with NAVs to **24-12-2026**.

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

---

## 7. Deep-dive Research tab reports (added 15 Dec 2026)

The **🔬 Research** tab has the full Nippon-style report for your **4 owned funds**, the **12 researched alternatives** (8 main + 4 runner-ups) from §4, the **15 Batch 1 funds** from §9, the **13 Batch 2 funds** from §10 and the **10 Batch 3 funds** from §11 — **54 funds total**, switch between them with the fund picker at the top. The alternatives are research-only — no buy markers because you don't own them. The 4 Small Cap / Debt funds (Edelweiss Small Cap, Quant Small Cap, HDFC Ultra Short, Mirae Ultra Short) were removed from the Research tab per request; they remain in §4 and `BETTER_FUNDS` for the other tabs.

### Your 4 funds
| # | Fund | Code | NAV history starts | Report status |
|---|---|---|---:|---|
| 1 | Motilal Oswal Large & Midcap – Direct Growth | 147704 | 22 Oct 2019 | Full report (your 9 buys highlighted) |
| 2 | Parag Parikh Flexi Cap – Direct Growth | 122639 | 28 May 2013 | Full report (your 2 buys highlighted) |
| 3 | SBI Healthcare Opportunities – Direct Growth | 119783 | 02 Jan 2013 | Full report (your 14 orders on 13 days highlighted) |
| 4 | Nippon India Power & Infra – Direct Growth | 118763 | 02 Jan 2013 | Full report (your 9 buys highlighted) |

### 8 researched alternatives shown (from §4)
| # | Fund | Code | NAV history starts |
|---|---|---|---:|
| 5 | Invesco India Mid Cap – Direct Growth | 120403 | 02 Jan 2013 |
| 6 | HDFC Mid Cap – Direct Growth | 118989 | 01 Jan 2013 |
| 7 | ITI Flexi Cap – Direct Growth | 151379 | 22 Feb 2023 |
| 8 | HDFC Flexi Cap – Direct Growth | 118955 | 01 Jan 2013 |
| 9 | HDFC Pharma & Healthcare – Direct Growth | 152082 | 04 Oct 2023 |
| 10 | Kotak Healthcare – Direct Growth | 152214 | 18 Dec 2023 |
| 11 | ICICI Prudential Infrastructure – Direct Growth | 120621 | 02 Jan 2013 |
| 12 | Bank of India Manufacturing & Infrastructure – Direct Growth | 119364 | 02 Jan 2013 |

Deep links: `?tab=research&fund=<fund key or scheme code>` (owned keys `MOSL`, `PPF`, `SBIH`, `NIP`).

**Picker card colour = invest-now view** (snapshot 24 Dec 2026):
- **Card tint** = 55% quality score + 45% historical forward outcome from today's drawdown zone (70% 1Y win rate + 30% median 1Y return). Green = favourable, red = weaker; darker = stronger signal. Funds with <5y history are shaded toward neutral (confidence factor).
- **Score pill** = quality score alone: `5Y CAGR − 0.35×|maxDD| − 0.20×volatility` (from `BETTER_FUNDS` for alternatives, `BENCHMARKS` for owned funds, batch tables for Batch 1–3, §12 for runner-ups); green above the median of the 54 shown funds (5.0), red below.
- **Entry now pill** = today's fall from all-time high and the historical 1Y win rate for that drawdown zone (hover for 3Y and median returns).
- **▲ +x vs your fund pill** = score edge over your current fund in the same category (Large & Mid Cap → MOSL, Flexi Cap → PPF, Healthcare → SBIH, Power & Infra → NIP).
- Snapshot values live in `ENTRY_SNAPSHOT` in `src/components/Research.jsx`; reports themselves always load live NAV history.

Each report is computed live in the browser from mfapi.in daily NAV history (cached 12 hours) and includes:
- KPI strip: latest NAV, all-time high, drawdown from ATH, 52-week low, rolling 5Y CAGR median
- NAV journey chart with your SIP period shaded and every buy marked at the NAV you paid
- Underwater (drawdown-from-ATH) chart
- Major drawdowns table (≥8% falls: peak → trough → recovery → gain off low)
- Calendar-year returns bar chart
- Forward 1Y / 3Y returns by drawdown zone (with current zone highlighted)
- "Your investments" card: zoomed daily chart with numbered buy markers, average-cost/ATH lines, invested/units/value/P&L, and a full lot-by-lot buy table
- SIP-through-the-pain table and a data-driven verdict

**Runner-ups:** the 4 relevant runner-ups from §4 (Invesco India Large & Mid Cap 120357, Helios Flexi Cap 152135, Tata Nifty MidSmall Healthcare Index 152564, Motilal Oswal Infrastructure 153484) were added to the Research tab on 18 Dec 2026 — see §12. The two Small Cap / Debt runner-ups (Canara Robeco Small Cap 146130, DSP Liquid 119125) remain out because those categories were removed.

## 8. Next research queue — 38 unique funds in 3 batches (grouped 15 Dec 2026)

The 56 funds in the shared image were fetched and checked against mfapi.in. 5 are already covered in the app (§7 or runner-ups); 51 were unique. Small Cap (7) and Value & Contra (6) were removed from the active queue at the user's request on 15 Dec 2026, leaving **38 unique funds in 3 batches**. **All 3 batches ran on 18 Dec 2026** (see §9, §10 and §11 for results and metrics). **The queue is empty.**

| Batch | Section | Funds | Count | Status |
|---:|---|---|---:|---|
| 1 | Long-Term Core (Large Cap + Large & Mid Cap) | Invesco India Large Cap 120392, Bandhan Large Cap 118479, SBI Large Cap 119598, Nippon India Large Cap 118632, Tata Large Cap 119160, Baroda BNP Paribas Large Cap 150187, Kotak Large Cap 120152, ICICI Prudential Large Cap 120586, HSBC Large Cap 120030, Edelweiss Large Cap 118617 + Bandhan Large & Mid Cap 118419, Quant Large & Mid Cap 120826, Edelweiss Large & Mid Cap 140175, ICICI Prudential Large & Mid Cap 120596, Kotak Large & Mid Cap 120158 | 15 | **Done 18 Dec 2026** — added to Research tab under Long-Term Core |
| 2 | All-Cap Core (Flexi Cap + Multi Cap) | Quant Flexi Cap 120843, Aditya Birla Sun Life Flexi Cap 120564, HSBC Flexi Cap 120046, Edelweiss Flexi Cap 140353, Kotak Flexi Cap 120166, Union Flexi Cap 119292, JM Flexi Cap 120492 + ITI Multi Cap 147183, Mahindra Manulife Multi Cap 141226, ICICI Prudential Multi Cap 120599, Aditya Birla Sun Life Multi-Cap 148921, Nippon India Multi Cap 118650, Baroda BNP Paribas Multi Cap 119354 | 13 | **Done 18 Dec 2026** — added to Research tab under All-Cap Core |
| 3 | Focused & Mid Cap | SBI Focused 119727, ICICI Prudential Focused 120722, HDFC Focused 118950, Bandhan Focused 118421, Quant Focused 120834, Nippon India Focused 118692 + HSBC Midcap 151036, Edelweiss Mid Cap 140228, Nippon India Growth Mid Cap 118668, Kotak Mid Cap 119775 | 10 | **Done 18 Dec 2026** — added to Research tab under Focused & Mid Cap |

Removed at user's request (not in the active queue): Small Cap (7) and Value & Contra (6). They remain listed above in the fetch results if wanted later.

**Sector expansion ideas (not researched yet):** Banking & Financial Services, IT & Digital, FMCG & Consumption, Auto & Mobility, Energy & Utilities, Defence & Manufacturing. The two sectors already held are Healthcare (SBI Healthcare + HDFC Pharma + Kotak Healthcare) and Power & Infrastructure (Nippon Power & Infra + ICICI Infra + BOI Mfg & Infra), so those are not new diversification.

**Portfolio-fit summary (14 Dec 2026):** current value ≈ ₹85,383 across the 4 owned funds — SBI Healthcare 39.1%, MOSL Large & Mid 39.0%, Parag Parikh Flexi 11.4%, Nippon Power & Infra 10.5%. That is roughly **50% broad diversified (MOSL + PPF) and 50% sectoral (SBIH + NIP)**. Adding more sector funds can widen the sectors covered, but it increases concentration rather than true diversification; broad large/flexi/multi-cap funds remain the core diversifiers.

The Research tab picker is organised by theme: **Long-Term Core** (owned core + 8 alternatives + Batch 1), **All-Cap Core** (Batch 2 + Helios Flexi), **Mid Cap** (Invesco Large & Mid runner-up), **Focused & Mid Cap** (Batch 3), **Medical / Healthcare** (Tata MidSmall Healthcare runner-up), **Infrastructure & Manufacturing** (Motilal Infra runner-up). All 3 batches are done and the queue is empty.

Naming notes from the fetch: Kotak Flexicap → Kotak Flexi Cap; ICICI Prudential Large Cap is the erstwhile Bluechip Fund; ICICI Prudential Focused Equity → ICICI Prudential Focused Fund; Quant Large and Mid Cap → Quant Large & Mid Cap.

## 9. Batch 1 results — Large Cap + Large & Mid Cap (ran 18 Dec 2026)

Scores use the same screen basis as §2: 5-year window ending **26 Nov 2026**, `score = CAGR5 − 0.35×|maxDD| − 0.20×sd` (sd = std dev of 12-month rolling returns from month-end NAVs). All 15 added to the Research tab under **Long-Term Core**; entry stats in the picker snapshot are as of **24 Dec 2026**.

| # | Fund | Code | Category | 5Y CAGR | Max DD | SD | Score |
|---:|---|---:|---|---:|---:|---:|---:|
| 1 | Invesco India Large Cap | 120392 | Large Cap | 12.99% | −19.73% | 15.29 | 3.02 |
| 2 | Bandhan Large Cap | 118479 | Large Cap | 12.40% | −19.42% | 14.86 | 2.63 |
| 3 | SBI Large Cap | 119598 | Large Cap | 11.05% | −15.53% | 10.47 | 3.51 |
| 4 | Nippon India Large Cap | 118632 | Large Cap | 15.20% | −15.37% | 15.29 | **6.76** |
| 5 | Tata Large Cap | 119160 | Large Cap | 11.55% | −16.79% | 13.60 | 2.95 |
| 6 | Baroda BNP Paribas Large Cap | 150187 | Large Cap | 13.91% | −18.16% | 16.39 | 4.27 |
| 7 | Kotak Large Cap | 120152 | Large Cap | 11.46% | −16.63% | 13.03 | 3.03 |
| 8 | ICICI Prudential Large Cap | 120586 | Large Cap | 12.96% | −15.39% | 15.11 | 4.55 |
| 9 | HSBC Large Cap | 120030 | Large Cap | 11.34% | −19.27% | 14.00 | 1.79 |
| 10 | Edelweiss Large Cap | 118617 | Large Cap | 12.47% | −17.09% | 13.70 | 3.75 |
| 11 | Bandhan Large & Mid Cap | 118419 | Large & Mid Cap | 17.95% | −18.27% | 19.71 | **7.61** |
| 12 | Quant Large & Mid Cap | 120826 | Large & Mid Cap | 15.19% | −24.13% | 23.94 | 1.95 |
| 13 | Edelweiss Large & Mid Cap | 140175 | Large & Mid Cap | 14.08% | −18.17% | 15.74 | 4.57 |
| 14 | ICICI Prudential Large & Mid Cap | 120596 | Large & Mid Cap | 14.87% | −14.76% | 16.18 | **6.47** |
| 15 | Kotak Large & Mid Cap | 120158 | Large & Mid Cap | 15.16% | −18.50% | 15.93 | 5.50 |

Notes:
- **Baroda BNP Paribas Large Cap** has NAV history only since 14 Mar 2022, so its score uses a 4.7-year window (no rolling 5Y record yet).
- **Best scores in Batch 1:** Bandhan Large & Mid Cap (7.61), Nippon India Large Cap (6.76), ICICI Prudential Large & Mid Cap (6.47), Kotak Large & Mid Cap (5.50).
- **Weakest:** HSBC Large Cap (1.79), Quant Large & Mid Cap (1.95 — high volatility, SD 23.9), Bandhan Large Cap (2.63).
- **Drawdowns:** all-history worst falls were −32% to −40% (mostly the 2020 crash); the milder 5Y max DDs in the table reflect that the 2020 crash sits just before the Nov 2021 window start. Exceptions: Baroda BNP (history only since Mar 2022, worst −18.2%) and ICICI Pru Large & Mid (5Y worst −14.8%, though its 2020 fall was −37.4%). Every major historical fall recovered except Quant's 2024–25 fall of −24.1% (still 2.9% below its Sep 2024 peak).
- **Data fix:** Quant Large & Mid's mfapi history has a one-day bad NAV on 27 May 2015 (25.12 → 42.65 → 25.05). `analyzeFund` now drops isolated one-day spikes that revert the next day, so its report shows the real 2018–20 fall of −32.1% (2.5-year recovery) and 12 major drawdowns instead of a fake −45.7% taking 5.5 years. Its 5Y score (window starts Nov 2021) is unaffected.

## 10. Batch 2 results — Flexi Cap + Multi Cap (ran 18 Dec 2026)

Scores use the same screen basis as §2: 5-year window ending **26 Nov 2026**, `score = CAGR5 − 0.35×|maxDD| − 0.20×sd` (sd = std dev of 12-month rolling returns from month-end NAVs). All 13 added to the Research tab under **All-Cap Core**; entry stats in the picker snapshot are as of **24 Dec 2026**.

| # | Fund | Code | Category | 5Y CAGR | Max DD | SD | Score |
|---:|---|---:|---|---:|---:|---:|---:|
| 1 | Quant Flexi Cap | 120843 | Flexi Cap | 14.92% | −24.71% | 22.46 | 1.78 |
| 2 | Aditya Birla Sun Life Flexi Cap | 120564 | Flexi Cap | 13.47% | −19.46% | 13.35 | 3.99 |
| 3 | HSBC Flexi Cap | 120046 | Flexi Cap | 13.70% | −22.67% | 17.45 | 2.28 |
| 4 | Edelweiss Flexi Cap | 140353 | Flexi Cap | 14.33% | −19.03% | 17.11 | 4.25 |
| 5 | Kotak Flexi Cap | 120166 | Flexi Cap | 12.65% | −17.77% | 13.35 | 3.76 |
| 6 | Union Flexi Cap | 119292 | Flexi Cap | 11.85% | −18.92% | 13.85 | 2.45 |
| 7 | JM Flexi Cap | 120492 | Flexi Cap | 16.75% | −22.58% | 24.93 | 3.86 |
| 8 | ITI Multi Cap | 147183 | Multi Cap | 16.11% | −23.09% | 19.80 | 4.07 |
| 9 | Mahindra Manulife Multi Cap | 141226 | Multi Cap | 16.30% | −20.56% | 18.29 | 5.44 |
| 10 | ICICI Prudential Multi Cap | 120599 | Multi Cap | 14.46% | −17.25% | 17.20 | 4.98 |
| 11 | Aditya Birla Sun Life Multi-Cap | 148921 | Multi Cap | 13.42% | −19.95% | 14.84 | 3.47 |
| 12 | Nippon India Multi Cap | 118650 | Multi Cap | 17.19% | −18.58% | 18.39 | **7.01** |
| 13 | Baroda BNP Paribas Multi Cap | 119354 | Multi Cap | 13.54% | −20.79% | 18.39 | 2.59 |

Notes:
- **Best scores in Batch 2:** Nippon India Multi Cap (7.01), Mahindra Manulife Multi Cap (5.44), ICICI Prudential Multi Cap (4.98), Edelweiss Flexi Cap (4.25).
- **Weakest:** Quant Flexi Cap (1.78 — three 20%+ falls, deepest −41.3% in 2018–20), HSBC Flexi Cap (2.28 — four 20%+ falls, deepest −39.8%), Union Flexi Cap (2.45).
- **History:** ITI Multi Cap starts May 2019; Mahindra Manulife Multi Cap May 2017; Edelweiss Flexi Cap Nov 2016; Aditya Birla Sun Life Multi-Cap May 2021 (full 5Y window only just available; 5Y rolling record has 152 days).
- **Drawdowns:** the 2020 crash was the deepest fall for most funds (−34% to −42.8%); JM Flexi Cap's 2024–26 fall of −22.6% is still open (2.7% below its peak); ABSL Multi-Cap's deepest was −20.0% (2024–25, recovered in 1.7 years).
- **Entry now:** all 13 are in the 0 to -5% below-high zone; ITI Multi Cap's current-zone 1Y win rate is only 58% (median +3.3%), well below the rest (73–87%).

## 11. Batch 3 results — Focused + Mid Cap (ran 18 Dec 2026)

Scores use the same screen basis as §2: 5-year window ending **26 Nov 2026**, `score = CAGR5 − 0.35×|maxDD| − 0.20×sd` (sd = std dev of 12-month rolling returns from month-end NAVs). All 10 added to the Research tab under **Focused & Mid Cap**; entry stats in the picker snapshot are as of **24 Dec 2026**.

| # | Fund | Code | Category | 5Y CAGR | Max DD | SD | Score |
|---:|---|---:|---|---:|---:|---:|---:|
| 1 | SBI Focused | 119727 | Focused | 11.04% | −20.79% | 11.02 | 1.56 |
| 2 | ICICI Prudential Focused | 120722 | Focused | 17.12% | −16.76% | 16.46 | 7.96 |
| 3 | HDFC Focused | 118950 | Focused | 19.17% | −13.98% | 14.87 | **11.30** |
| 4 | Bandhan Focused | 118421 | Focused | 13.64% | −20.24% | 16.24 | 3.31 |
| 5 | Quant Focused | 120834 | Focused | 13.19% | −24.02% | 19.76 | 0.84 |
| 6 | Nippon India Focused | 118692 | Focused | 11.62% | −17.58% | 12.43 | 2.98 |
| 7 | HSBC Midcap | 151036 | Mid Cap | 23.23% | −25.96% | 22.31 | 9.68 |
| 8 | Edelweiss Mid Cap | 140228 | Mid Cap | 18.28% | −20.06% | 20.19 | 7.22 |
| 9 | Nippon India Growth Mid Cap | 118668 | Mid Cap | 18.24% | −19.87% | 20.12 | 7.26 |
| 10 | Kotak Mid Cap | 119775 | Mid Cap | 16.20% | −20.87% | 16.41 | 5.62 |

Notes:
- **Best scores in Batch 3:** HDFC Focused (11.30), HSBC Midcap (9.68), ICICI Prudential Focused (7.96), Nippon India Growth Mid Cap (7.26), Edelweiss Mid Cap (7.22).
- **Weakest:** Quant Focused (0.84), SBI Focused (1.56), Nippon India Focused (2.98).
- **History:** HSBC Midcap starts Nov 2022, so its score uses a 4.0-year window (no 5Y rolling stats yet); Edelweiss Mid Cap starts Nov 2016.
- **Drawdowns:** HDFC Focused has the mildest 5Y max drawdown (−14.0%), but its all-history worst was −45.6% (2018–20, 3.1-year recovery) just before the 5Y window. Nippon India Focused fell −43.4% and Edelweiss Mid Cap −39.2% in the same crash. Quant Focused's 2024–26 fall of −24.0% recovered in 1.9 years; HSBC Midcap's 2026 fall of −13.1% is still 0.8% below its peak.
- **Entry now:** 9 of 10 are in the 0 to -5% below-high zone; Quant Focused is in the -5 to -10% zone (5.1% below high). HSBC Midcap has the strongest current-zone record (1Y win 92%, median +28.9%), followed by Edelweiss Mid Cap (90%, +14.6%) and Kotak Mid Cap (88%, +15.3%); Bandhan Focused is lowest at 74% (+11.6%).

## 12. Runner-ups added — 4 funds (18 Dec 2026)

These are the remaining relevant runner-ups from §4. The picker uses the original §4 published scores; CAGR / maxDD / SD below were recomputed on 18 Dec 2026 with the same 5-year basis as §2 (cutoff **26 Nov 2026**) and match closely. Entry stats in `ENTRY_SNAPSHOT` are as of **24 Dec 2026**.

| # | Fund | Code | Category | Window | CAGR | Max DD | SD | Score (published) |
|---:|---|---:|---|---:|---:|---:|---:|---:|
| 1 | Invesco India Large & Mid Cap | 120357 | Large & Mid Cap | 5.0y | 19.73% | −19.85% | 18.49 | **9.07** |
| 2 | Helios Flexi Cap | 152135 | Flexi Cap | 3.0y | 18.21% | −18.23% | 8.60 | **10.16** |
| 3 | Tata Nifty MidSmall Healthcare Index | 152564 | Healthcare | 2.6y | 20.33% | −17.54% | 8.03 | **12.75** |
| 4 | Motilal Oswal Infrastructure | 153484 | Power & Infra | 1.5y | 13.03% | −10.05% | 6.00 | **8.32** |

Notes:
- **Invesco India Large & Mid Cap** has full history since Jan 2013 — 14 major 8%+ falls, deepest −35.3% in 2020 (0.7-year recovery); 5Y rolling CAGR never below +2.1%.
- **Helios Flexi Cap** starts Nov 2023, **Tata Nifty MidSmall Healthcare Index** Apr 2024 and **Motilal Oswal Infrastructure** May 2025 — their scores use 3.0y / 2.6y / 1.5y windows, so they are not directly comparable with full 5Y scores. None has had a 20%+ fall yet, so downside behaviour is untested.
- Current entry: all 4 are in the 0–5% below-high zone (Invesco, Helios, Tata at highs; Motilal 2.6% below its high). Helios and Tata have very high 1Y win rates (97% / 94%) but shorter histories.
- Canara Robeco Small Cap (146130) and DSP Liquid (119125) remain out because Small Cap and Debt were removed from the Research tab.
