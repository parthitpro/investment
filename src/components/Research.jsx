import React, { useEffect, useMemo, useState } from 'react'
import {
  ResponsiveContainer, AreaChart, ComposedChart, Area, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ReferenceArea, ReferenceDot, Legend,
} from 'recharts'
import { Card, CardTitle, Badge, Button, ChartTooltip } from './ui/index.jsx'
import { FUNDS, TRANSACTIONS, parseBoughtDate } from '../lib/transactions.js'
import { fetchMfJson } from '../lib/mfApi.js'
import { analyzeFund } from '../lib/fundResearch.js'
import { rupees } from '../lib/format.js'

const CACHE_TTL = 12 * 60 * 60 * 1000

// Deep-dive reports: your 4 owned funds (name/code/color come from FUNDS).
const OWNED_OPTIONS = [
  {
    key: 'MOSL',
    score: 5.36,
    section: 'core',
    category: 'Large & Mid Cap',
    short: 'Motilal Oswal',
    riskNote: 'A large & midcap fund with history only since late 2019 — less crisis data to lean on.',
  },
  {
    key: 'PPF',
    score: 3.38,
    section: 'core',
    category: 'Flexi Cap',
    short: 'Parag Parikh',
    riskNote: 'A diversified flexi-cap fund — steadier, but a 30% fall is still possible (it happened in 2020).',
  },
  {
    key: 'SBIH',
    score: 11.11,
    section: 'medical',
    category: 'Healthcare',
    short: 'SBI Healthcare',
    riskNote: 'A sectoral healthcare fund — it can lag for years (2015–20 was a long flat patch).',
  },
  {
    key: 'NIP',
    score: 4.94,
    section: 'infra',
    category: 'Power & Infra',
    short: 'Nippon',
    riskNote: 'This is a high-volatility sectoral fund.',
  },
].map((f) => ({ ...f, ...FUNDS[f.key], group: 'owned' }))

// The 8 main researched alternatives from BETTER_FUNDS (see FUND_RESEARCH.md §4).
const RESEARCHED_OPTIONS = [
  {
    key: '120403', code: 120403, score: 10.15, name: 'Invesco India Mid Cap', short: 'Invesco Mid Cap', color: '#0ea5e9',
    section: 'midcap', category: 'Large & Mid Cap', group: 'researched',
    riskNote: 'Mid-cap fund with full 2013 history — four 20%+ falls, the deepest −34.1% in 2020; it has always recovered quickly.',
  },
  {
    key: '118989', code: 118989, score: 9.83, name: 'HDFC Mid Cap', short: 'HDFC Mid Cap', color: '#2563eb',
    section: 'midcap', category: 'Large & Mid Cap', group: 'researched',
    riskNote: 'Mid-cap fund — the 2018–20 fall was −39.5% and took 2.9 years to recover to its old peak.',
  },
  {
    key: '151379', code: 151379, score: 12.32, name: 'ITI Flexi Cap', short: 'ITI Flexi Cap', color: '#8b5cf6',
    section: 'core', category: 'Flexi Cap', group: 'researched',
    riskNote: 'Young fund — history only since Feb 2023 (no 5-year record yet), and its first big fall took 1.7 years to recover.',
  },
  {
    key: '118955', code: 118955, score: 11.21, name: 'HDFC Flexi Cap', short: 'HDFC Flexi Cap', color: '#6366f1',
    section: 'core', category: 'Flexi Cap', group: 'researched',
    riskNote: 'Flexi-cap with deep history — three 20%+ falls, deepest −41.8% (2019–20), though it sits at an all-time high now.',
  },
  {
    key: '152082', code: 152082, score: 23.93, name: 'HDFC Pharma & Healthcare', short: 'HDFC Pharma', color: '#ec4899',
    section: 'medical', category: 'Healthcare', group: 'researched',
    riskNote: 'Young sectoral fund (since Oct 2023) — no 20%+ fall in its short history yet, so downside behaviour is untested.',
  },
  {
    key: '152214', code: 152214, score: 15.83, name: 'Kotak Healthcare', short: 'Kotak Healthcare', color: '#d946ef',
    section: 'medical', category: 'Healthcare', group: 'researched',
    riskNote: 'Young sectoral fund (since Dec 2023) — under 3 years of history, so no rolling 3-year or 5-year record yet.',
  },
  {
    key: '120621', code: 120621, score: 9.34, name: 'ICICI Prudential Infrastructure', short: 'ICICI Infra', color: '#f97316',
    section: 'infra', category: 'Power & Infra', group: 'researched',
    riskNote: 'Infra sector fund — the 2018–20 fall was −46.8% and took 3.0 years to recover; 4% of rolling 5Y windows were negative.',
  },
  {
    key: '119364', code: 119364, score: 8.33, name: 'Bank of India Mfg & Infra', short: 'BOI Mfg & Infra', color: '#ea580c',
    section: 'infra', category: 'Power & Infra', group: 'researched',
    riskNote: 'Infra/manufacturing fund — five 20%+ falls, deepest −43.5% (2018–20) taking 3.0 years to recover.',
  },
]

// Batch 1 researched 18 Dec 2026 — Large Cap + Large & Mid Cap (scores as of 26 Nov 2026 screen).
const BATCH1_OPTIONS = [
  {
    key: '120392', code: 120392, score: 3.02, name: 'Invesco India Large Cap', short: 'Invesco Large Cap', color: '#06b6d4',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'Large-cap fund — deepest fall −36.9% in 2020 (0.7-year recovery); 5Y score 3.0, below Nippon India Large Cap\'s 6.8.',
  },
  {
    key: '118479', code: 118479, score: 2.63, name: 'Bandhan Large Cap', short: 'Bandhan Large Cap', color: '#0891b2',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'Large-cap fund — deepest fall −35.1% in 2020; under 0.1% of rolling 5Y windows were negative. Score 2.6.',
  },
  {
    key: '119598', code: 119598, score: 3.51, name: 'SBI Large Cap', short: 'SBI Large Cap', color: '#0e7490',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'Large-cap fund with lower volatility — deepest fall −37.1% in 2020 (0.8-year recovery); score 3.5.',
  },
  {
    key: '118632', code: 118632, score: 6.76, name: 'Nippon India Large Cap', short: 'Nippon Large Cap', color: '#155e75',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'Best large-cap score in this batch (6.8) — 15.2% 5Y CAGR, deepest fall −40.0% in 2020 (1.6-year recovery).',
  },
  {
    key: '119160', code: 119160, score: 2.95, name: 'Tata Large Cap', short: 'Tata Large Cap', color: '#0284c7',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'Large-cap fund — 13 major 8%+ falls, deepest −37.6% in 2020 (0.8-year recovery); score 3.0.',
  },
  {
    key: '150187', code: 150187, score: 4.27, name: 'Baroda BNP Paribas Large Cap', short: 'Baroda BNP Large Cap', color: '#0369a1',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'History only since Mar 2022 — no 5-year rolling record yet; deepest fall −18.2% (2024–25) took 2.1 years to recover.',
  },
  {
    key: '120152', code: 120152, score: 3.03, name: 'Kotak Large Cap', short: 'Kotak Large Cap', color: '#2563eb',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'Large-cap fund — deepest fall −36.9% in 2020 (0.8-year recovery); score 3.0.',
  },
  {
    key: '120586', code: 120586, score: 4.55, name: 'ICICI Prudential Large Cap', short: 'ICICI Pru Large Cap', color: '#4f46e5',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'Large-cap fund — deepest fall −37.3% in 2020 (0.8-year recovery); 5Y rolling windows were never negative. Score 4.6.',
  },
  {
    key: '120030', code: 120030, score: 1.79, name: 'HSBC Large Cap', short: 'HSBC Large Cap', color: '#7c3aed',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'Weakest large-cap score in this batch (1.8) — 11.3% 5Y CAGR and deepest fall −36.0% in 2020.',
  },
  {
    key: '118617', code: 118617, score: 3.75, name: 'Edelweiss Large Cap', short: 'Edelweiss Large Cap', color: '#9333ea',
    section: 'core', category: 'Large Cap', group: 'researched',
    riskNote: 'Large-cap fund — deepest fall −35.1% in 2020 (0.7-year recovery); 5Y rolling windows never negative. Score 3.8.',
  },
  {
    key: '118419', code: 118419, score: 7.61, name: 'Bandhan Large & Mid Cap', short: 'Bandhan Large & Mid', color: '#db2777',
    section: 'core', category: 'Large & Mid Cap', group: 'researched',
    riskNote: 'Best score in this batch (7.6) — 18.0% 5Y CAGR, deepest fall −38.5% in 2020 (0.7-year recovery).',
  },
  {
    key: '120826', code: 120826, score: 1.95, name: 'Quant Large & Mid Cap', short: 'Quant Large & Mid', color: '#e11d48',
    section: 'core', category: 'Large & Mid Cap', group: 'researched',
    riskNote: 'High-volatility fund — 15.2% 5Y CAGR but SD 23.9; the 2018–20 fall was −32.1% and took 2.5 years to recover. Score 2.0.',
  },
  {
    key: '140175', code: 140175, score: 4.57, name: 'Edelweiss Large & Mid Cap', short: 'Edelweiss Large & Mid', color: '#c026d3',
    section: 'core', category: 'Large & Mid Cap', group: 'researched',
    riskNote: 'History since Nov 2016 — deepest fall −34.9% in 2020 (0.7-year recovery); 5Y rolling windows all positive. Score 4.6.',
  },
  {
    key: '120596', code: 120596, score: 6.47, name: 'ICICI Prudential Large & Mid Cap', short: 'ICICI Pru Large & Mid', color: '#a855f7',
    section: 'core', category: 'Large & Mid Cap', group: 'researched',
    riskNote: 'Lowest drawdown in this batch (−14.8% max) — about 4% of rolling 3Y windows were negative; score 6.5.',
  },
  {
    key: '120158', code: 120158, score: 5.5, name: 'Kotak Large & Mid Cap', short: 'Kotak Large & Mid', color: '#d97706',
    section: 'core', category: 'Large & Mid Cap', group: 'researched',
    riskNote: 'Steady large & mid fund — deepest fall −36.0% in 2020, 5Y rolling CAGR never dropped below +2.2%; score 5.5.',
  },
]

// Batch 2 researched 18 Dec 2026 — Flexi Cap + Multi Cap (scores as of 26 Nov 2026 screen).
const BATCH2_OPTIONS = [
  {
    key: '120843', code: 120843, score: 1.78, name: 'Quant Flexi Cap', short: 'Quant Flexi Cap', color: '#f43f5e',
    section: 'allcap', category: 'Flexi Cap', group: 'researched',
    riskNote: 'High-volatility flexi-cap — three 20%+ falls including −41.3% (2018–20, 2.6-year recovery); score 1.8.',
  },
  {
    key: '120564', code: 120564, score: 3.99, name: 'Aditya Birla Sun Life Flexi Cap', short: 'ABSL Flexi Cap', color: '#e11d48',
    section: 'allcap', category: 'Flexi Cap', group: 'researched',
    riskNote: 'Flexi-cap with deep history — deepest fall −38.6% in 2020 (0.7-year recovery); 5Y rolling windows never negative. Score 4.0.',
  },
  {
    key: '120046', code: 120046, score: 2.28, name: 'HSBC Flexi Cap', short: 'HSBC Flexi Cap', color: '#be123c',
    section: 'allcap', category: 'Flexi Cap', group: 'researched',
    riskNote: 'Four 20%+ falls — deepest −39.8% (2018–20) took 2.8 years to recover; score 2.3.',
  },
  {
    key: '140353', code: 140353, score: 4.25, name: 'Edelweiss Flexi Cap', short: 'Edelweiss Flexi Cap', color: '#9f1239',
    section: 'allcap', category: 'Flexi Cap', group: 'researched',
    riskNote: 'History since Nov 2016 — deepest fall −36.1% in 2020 (0.7-year recovery); 5Y rolling windows all positive. Score 4.3.',
  },
  {
    key: '120166', code: 120166, score: 3.76, name: 'Kotak Flexi Cap', short: 'Kotak Flexi Cap', color: '#fb7185',
    section: 'allcap', category: 'Flexi Cap', group: 'researched',
    riskNote: 'Flexi-cap fund — deepest fall −37.3% in 2020 (0.8-year recovery); 5Y rolling CAGR never dropped below +2.3%. Score 3.8.',
  },
  {
    key: '119292', code: 119292, score: 2.45, name: 'Union Flexi Cap', short: 'Union Flexi Cap', color: '#f97316',
    section: 'allcap', category: 'Flexi Cap', group: 'researched',
    riskNote: 'Flexi-cap fund — deepest fall −35.4% in 2020 (0.6-year recovery); score 2.5.',
  },
  {
    key: '120492', code: 120492, score: 3.86, name: 'JM Flexi Cap', short: 'JM Flexi Cap', color: '#f59e0b',
    section: 'allcap', category: 'Flexi Cap', group: 'researched',
    riskNote: 'Four 20%+ falls — deepest −35.0% in 2020 (0.8-year recovery); its 2024–26 fall of −22.6% is still 2.7% below the old peak. Score 3.9.',
  },
  {
    key: '147183', code: 147183, score: 4.07, name: 'ITI Multi Cap', short: 'ITI Multi Cap', color: '#10b981',
    section: 'allcap', category: 'Multi Cap', group: 'researched',
    riskNote: 'History since May 2019 — deepest fall −38.7% in 2020 (0.9-year recovery); current-zone 1Y win rate only 58% (median +3.3%). Score 4.1.',
  },
  {
    key: '141226', code: 141226, score: 5.44, name: 'Mahindra Manulife Multi Cap', short: 'Mahindra Multi Cap', color: '#059669',
    section: 'allcap', category: 'Multi Cap', group: 'researched',
    riskNote: 'History since May 2017 — deepest fall −34.4% in 2020 (0.7-year recovery); 5Y rolling CAGR always above +12.9%. Score 5.4.',
  },
  {
    key: '120599', code: 120599, score: 4.98, name: 'ICICI Prudential Multi Cap', short: 'ICICI Pru Multi Cap', color: '#047857',
    section: 'allcap', category: 'Multi Cap', group: 'researched',
    riskNote: 'Multi-cap fund — deepest fall −38.9% in 2020 (0.9-year recovery); under 0.1% of rolling 5Y windows were negative. Score 5.0.',
  },
  {
    key: '148921', code: 148921, score: 3.47, name: 'Aditya Birla Sun Life Multi-Cap', short: 'ABSL Multi-Cap', color: '#0d9488',
    section: 'allcap', category: 'Multi Cap', group: 'researched',
    riskNote: 'History since May 2021 — full 5Y window only just available; deepest fall −20.0% (2024–25, 1.7-year recovery).',
  },
  {
    key: '118650', code: 118650, score: 7.01, name: 'Nippon India Multi Cap', short: 'Nippon Multi Cap', color: '#0f766e',
    section: 'allcap', category: 'Multi Cap', group: 'researched',
    riskNote: 'Best score in this batch (7.0) — 17.2% 5Y CAGR, deepest fall −42.8% (2019–20) with 1.6-year recovery.',
  },
  {
    key: '119354', code: 119354, score: 2.59, name: 'Baroda BNP Paribas Multi Cap', short: 'Baroda BNP Multi Cap', color: '#14b8a6',
    section: 'allcap', category: 'Multi Cap', group: 'researched',
    riskNote: 'Three 20%+ falls — deepest −34.3% in 2020 (0.7-year recovery); score 2.6.',
  },
]

// Batch 3 researched 18 Dec 2026 — Focused + Mid Cap (scores as of 26 Nov 2026 screen).
const BATCH3_OPTIONS = [
  {
    key: '119727', code: 119727, score: 1.56, name: 'SBI Focused', short: 'SBI Focused', color: '#16a34a',
    section: 'focused', category: 'Focused', group: 'researched',
    riskNote: 'Focused fund with lower volatility (SD 11.0) — deepest fall −32.7% in 2020 (0.7-year recovery); 5Y rolling CAGR never below +4.9%. Score 1.6.',
  },
  {
    key: '120722', code: 120722, score: 7.96, name: 'ICICI Prudential Focused', short: 'ICICI Pru Focused', color: '#65a30d',
    section: 'focused', category: 'Focused', group: 'researched',
    riskNote: 'Focused fund — deepest fall −34.1% (2018–20, 2.0-year recovery); 5Y rolling worst was −1.4%. Score 8.0.',
  },
  {
    key: '118950', code: 118950, score: 11.3, name: 'HDFC Focused', short: 'HDFC Focused', color: '#ca8a04',
    section: 'focused', category: 'Focused', group: 'researched',
    riskNote: 'Best score in this batch (11.3) — 19.2% 5Y CAGR and only −14.0% 5Y max drawdown; all-history worst −45.6% (2018–20) took 3.1 years to recover.',
  },
  {
    key: '118421', code: 118421, score: 3.31, name: 'Bandhan Focused', short: 'Bandhan Focused', color: '#dc2626',
    section: 'focused', category: 'Focused', group: 'researched',
    riskNote: 'Four 20%+ falls — deepest −37.5% in 2020 (0.6-year recovery); 5Y rolling worst was −0.4%. Score 3.3.',
  },
  {
    key: '120834', code: 120834, score: 0.84, name: 'Quant Focused', short: 'Quant Focused', color: '#b91c1c',
    section: 'focused', category: 'Focused', group: 'researched',
    riskNote: 'Weakest score in this batch (0.8) — deepest fall −36.4% (2018–20, 2.6-year recovery); its 2024–26 fall of −24.0% took 1.9 years to recover.',
  },
  {
    key: '118692', code: 118692, score: 2.98, name: 'Nippon India Focused', short: 'Nippon Focused', color: '#57534e',
    section: 'focused', category: 'Focused', group: 'researched',
    riskNote: 'Three 20%+ falls — deepest −43.4% (2018–20, 2.9-year recovery); 5Y rolling windows barely negative (worst −1.2%). Score 3.0.',
  },
  {
    key: '151036', code: 151036, score: 9.68, name: 'HSBC Midcap', short: 'HSBC Midcap', color: '#78716c',
    section: 'focused', category: 'Mid Cap', group: 'researched',
    riskNote: 'Mid-cap fund with history only since Nov 2022 (4-year score window) — 23.2% CAGR; deepest fall −26.0% (2024–25, 1.3-year recovery). Score 9.7.',
  },
  {
    key: '140228', code: 140228, score: 7.22, name: 'Edelweiss Mid Cap', short: 'Edelweiss Mid Cap', color: '#1d4ed8',
    section: 'focused', category: 'Mid Cap', group: 'researched',
    riskNote: 'History since Nov 2016 — deepest fall −39.2% (2018–20, 2.8-year recovery); 5Y rolling windows all positive. Score 7.2.',
  },
  {
    key: '118668', code: 118668, score: 7.26, name: 'Nippon India Growth Mid Cap', short: 'Nippon Growth Mid Cap', color: '#4338ca',
    section: 'focused', category: 'Mid Cap', group: 'researched',
    riskNote: 'Mid-cap fund — four 20%+ falls, deepest −35.3% in 2020 (0.7-year recovery); 5Y rolling CAGR never below +0.8%. Score 7.3.',
  },
  {
    key: '119775', code: 119775, score: 5.62, name: 'Kotak Mid Cap', short: 'Kotak Mid Cap', color: '#7e22ce',
    section: 'focused', category: 'Mid Cap', group: 'researched',
    riskNote: 'Four 20%+ falls — deepest −36.0% in 2020 (0.8-year recovery); 5Y rolling windows never negative. Score 5.6.',
  },
]

// The 4 relevant runner-ups from the original screen (see FUND_RESEARCH.md §4 and §12).
// Canara Robeco Small Cap and DSP Liquid are left out because the Small Cap / Debt
// categories were removed from the Research tab at the user's request.
const RUNNERUP_OPTIONS = [
  {
    key: '120357', code: 120357, score: 9.07, name: 'Invesco India Large & Mid Cap', short: 'Invesco Large & Mid', color: '#0891b2',
    section: 'midcap', category: 'Large & Mid Cap', group: 'researched',
    riskNote: 'Large & mid fund with deep history — 14 major 8%+ falls, deepest −35.3% in 2020 (0.7-year recovery); 5Y rolling CAGR never below +2.1%. Score 9.1.',
  },
  {
    key: '152135', code: 152135, score: 10.16, name: 'Helios Flexi Cap', short: 'Helios Flexi Cap', color: '#0e7490',
    section: 'allcap', category: 'Flexi Cap', group: 'researched',
    riskNote: 'Young flexi-cap (since Nov 2023) — no 20%+ fall yet; deepest −18.2% (2024–25, 0.6-year recovery), so downside behaviour is still untested. Score 10.2 on a 3-year window.',
  },
  {
    key: '152564', code: 152564, score: 12.75, name: 'Tata Nifty MidSmall Healthcare Index', short: 'Tata MidSmall Healthcare', color: '#db2777',
    section: 'medical', category: 'Healthcare', group: 'researched',
    riskNote: 'Young healthcare index fund (since Apr 2024) — deepest fall −17.5% (2025, 0.5-year recovery), no 20%+ fall yet; 2026 is up 34.5%. Score 12.8 on a 2.6-year window.',
  },
  {
    key: '153484', code: 153484, score: 8.32, name: 'Motilal Oswal Infrastructure', short: 'Motilal Infra', color: '#c026d3',
    section: 'infra', category: 'Power & Infra', group: 'researched',
    riskNote: 'Very young infra fund (since May 2025) — deepest fall −10.0% (Jun–Oct 2026) is still 2.6% below its peak; no 20%+ fall yet. Score 8.3 on a 1.5-year window.',
  },
]

const SECTIONS = [
  { id: 'core', label: 'Long-Term Core', note: 'Large, large & mid and flexi core funds — hold for the long term' },
  { id: 'allcap', label: 'All-Cap Core', note: 'Flexi-cap & multi-cap funds — diversified across market caps' },
  { id: 'midcap', label: 'Mid Cap', note: 'Mid-cap growth funds — higher swings, long horizon' },
  { id: 'focused', label: 'Focused & Mid Cap', note: 'Concentrated focused funds & mid-cap growth funds — higher concentration and swings' },
  { id: 'medical', label: 'Medical / Healthcare', note: 'Sectoral healthcare funds — cyclical, can lag for years' },
  { id: 'infra', label: 'Infrastructure & Manufacturing', note: 'Sectoral infra / manufacturing funds — deep drawdowns' },
]

const FUND_OPTIONS = [...OWNED_OPTIONS, ...RESEARCHED_OPTIONS, ...BATCH1_OPTIONS, ...BATCH2_OPTIONS, ...BATCH3_OPTIONS, ...RUNNERUP_OPTIONS]

// Research batch queue. Small Cap and Value/Contra were removed at the user's request
// (15 Dec 2026); Batch 1 (Large Cap + Large & Mid Cap), Batch 2 (Flexi Cap + Multi Cap)
// and Batch 3 (Focused + Mid Cap) all ran on 18 Dec 2026.
const RESEARCH_BATCHES = []

// Optional sector expansion (not researched yet) — broad sectors not already held.
const SECTOR_IDEAS = [
  'Banking & Financial Services',
  'IT & Digital',
  'FMCG & Consumption',
  'Auto & Mobility',
  'Energy & Utilities',
  'Defence & Manufacturing',
]

// Entry snapshot as of 24 Dec 2026 (same mfapi.in history as the full reports).
// Used only for the picker cards so all 54 can be compared without loading 54 histories up front.
const SNAPSHOT_ISO = '2026-12-24'
const SNAPSHOT_MS = Date.parse(`${SNAPSHOT_ISO}T00:00:00Z`)
const ENTRY_SNAPSHOT = {
  147704: { firstIso: '2019-10-22', dd: -2.93, zone: '0 to -5%', y1win: 90, y1med: 15.6, y3win: 100, y3med: 98 },
  122639: { firstIso: '2013-05-28', dd: -2.19, zone: '0 to -5%', y1win: 87, y1med: 15.4, y3win: 100, y3med: 61.7 },
  119783: { firstIso: '2013-01-02', dd: 0, zone: '0 to -5%', y1win: 83, y1med: 26.3, y3win: 90, y3med: 76.2 },
  118763: { firstIso: '2013-01-02', dd: -7.39, zone: '-5 to -10%', y1win: 79, y1med: 8, y3win: 92, y3med: 49.9 },
  120403: { firstIso: '2013-01-02', dd: -0.94, zone: '0 to -5%', y1win: 89, y1med: 18.1, y3win: 99, y3med: 84.9 },
  118989: { firstIso: '2013-01-01', dd: -2.87, zone: '0 to -5%', y1win: 89, y1med: 13.6, y3win: 93, y3med: 77 },
  151379: { firstIso: '2023-02-22', dd: -1.37, zone: '0 to -5%', y1win: 89, y1med: 14.5, y3win: 100, y3med: 72.9 },
  118955: { firstIso: '2013-01-01', dd: -2.16, zone: '0 to -5%', y1win: 81, y1med: 12.2, y3win: 91, y3med: 55.3 },
  152082: { firstIso: '2023-10-04', dd: -0.52, zone: '0 to -5%', y1win: 100, y1med: 26.4, y3win: 100, y3med: 123.4 },
  152214: { firstIso: '2023-12-18', dd: 0, zone: '0 to -5%', y1win: 85, y1med: 15.4, y3win: 100, y3med: 102.2 },
  120621: { firstIso: '2013-01-02', dd: -8.33, zone: '-5 to -10%', y1win: 72, y1med: 12.3, y3win: 100, y3med: 36.5 },
  119364: { firstIso: '2013-01-02', dd: -2.42, zone: '0 to -5%', y1win: 80, y1med: 15.8, y3win: 94, y3med: 67.6 },
  120392: { firstIso: '2013-01-02', dd: -1.78, zone: '0 to -5%', y1win: 85, y1med: 10.9, y3win: 99, y3med: 50.4 },
  118479: { firstIso: '2013-01-02', dd: -2.32, zone: '0 to -5%', y1win: 76, y1med: 10.7, y3win: 99, y3med: 42.8 },
  119598: { firstIso: '2013-01-02', dd: -2.84, zone: '0 to -5%', y1win: 83, y1med: 10.7, y3win: 97, y3med: 49.2 },
  118632: { firstIso: '2013-01-02', dd: -2.63, zone: '0 to -5%', y1win: 81, y1med: 10.9, y3win: 94, y3med: 50.4 },
  119160: { firstIso: '2013-01-02', dd: -2.81, zone: '0 to -5%', y1win: 79, y1med: 9.4, y3win: 97, y3med: 45.7 },
  150187: { firstIso: '2022-03-14', dd: -2.65, zone: '0 to -5%', y1win: 86, y1med: 13.7, y3win: 100, y3med: 52.5 },
  120152: { firstIso: '2013-01-02', dd: -3.18, zone: '0 to -5%', y1win: 81, y1med: 10.7, y3win: 98, y3med: 50.2 },
  120586: { firstIso: '2013-01-02', dd: -3.56, zone: '0 to -5%', y1win: 81, y1med: 11.4, y3win: 98, y3med: 50.6 },
  120030: { firstIso: '2013-01-02', dd: -2.97, zone: '0 to -5%', y1win: 75, y1med: 8.7, y3win: 98, y3med: 41.6 },
  118617: { firstIso: '2013-01-08', dd: -2.75, zone: '0 to -5%', y1win: 83, y1med: 12.7, y3win: 99, y3med: 47 },
  118419: { firstIso: '2013-01-02', dd: -2.3, zone: '0 to -5%', y1win: 84, y1med: 12.2, y3win: 94, y3med: 60.7 },
  120826: { firstIso: '2013-01-07', dd: -5.01, zone: '-5 to -10%', y1win: 72, y1med: 13.4, y3win: 100, y3med: 70.5 },
  140175: { firstIso: '2016-11-28', dd: -2.8, zone: '0 to -5%', y1win: 82, y1med: 10.7, y3win: 99, y3med: 62.9 },
  120596: { firstIso: '2013-01-02', dd: -7.53, zone: '-5 to -10%', y1win: 81, y1med: 10.5, y3win: 100, y3med: 55.6 },
  120158: { firstIso: '2013-01-02', dd: -2.27, zone: '0 to -5%', y1win: 85, y1med: 11.5, y3win: 98, y3med: 63.8 },
  120843: { firstIso: '2013-01-07', dd: -5.32, zone: '-5 to -10%', y1win: 69, y1med: 11.4, y3win: 100, y3med: 66.7 },
  120564: { firstIso: '2013-01-02', dd: -3.02, zone: '0 to -5%', y1win: 79, y1med: 10.8, y3win: 96, y3med: 56.1 },
  120046: { firstIso: '2013-01-02', dd: -2.22, zone: '0 to -5%', y1win: 77, y1med: 9.5, y3win: 91, y3med: 51.5 },
  140353: { firstIso: '2016-11-28', dd: -2.65, zone: '0 to -5%', y1win: 80, y1med: 11.2, y3win: 98, y3med: 59.5 },
  120166: { firstIso: '2013-01-04', dd: -2.31, zone: '0 to -5%', y1win: 83, y1med: 10.1, y3win: 98, y3med: 52 },
  119292: { firstIso: '2013-01-02', dd: -1.41, zone: '0 to -5%', y1win: 77, y1med: 8.2, y3win: 98, y3med: 44.3 },
  120492: { firstIso: '2013-01-02', dd: -4.07, zone: '0 to -5%', y1win: 73, y1med: 9, y3win: 97, y3med: 59.8 },
  147183: { firstIso: '2019-05-16', dd: -1.84, zone: '0 to -5%', y1win: 58, y1med: 3.4, y3win: 100, y3med: 68.7 },
  141226: { firstIso: '2017-05-18', dd: -2.56, zone: '0 to -5%', y1win: 80, y1med: 9.1, y3win: 99, y3med: 79.5 },
  120599: { firstIso: '2013-01-02', dd: -6.35, zone: '-5 to -10%', y1win: 90, y1med: 11, y3win: 100, y3med: 64.4 },
  148921: { firstIso: '2021-05-10', dd: -1.9, zone: '0 to -5%', y1win: 87, y1med: 8.6, y3win: 100, y3med: 62 },
  118650: { firstIso: '2013-01-02', dd: -2.64, zone: '0 to -5%', y1win: 82, y1med: 12.2, y3win: 87, y3med: 53.7 },
  119354: { firstIso: '2013-01-02', dd: -2.76, zone: '0 to -5%', y1win: 76, y1med: 10.1, y3win: 94, y3med: 49.9 },
  119727: { firstIso: '2013-01-02', dd: -2.76, zone: '0 to -5%', y1win: 81, y1med: 11.7, y3win: 100, y3med: 52.2 },
  120722: { firstIso: '2013-01-10', dd: -2.67, zone: '0 to -5%', y1win: 84, y1med: 11.2, y3win: 97, y3med: 56.1 },
  118950: { firstIso: '2013-01-01', dd: -1.78, zone: '0 to -5%', y1win: 85, y1med: 15.2, y3win: 83, y3med: 51.5 },
  118421: { firstIso: '2013-01-02', dd: -2.09, zone: '0 to -5%', y1win: 74, y1med: 11.6, y3win: 97, y3med: 47.1 },
  120834: { firstIso: '2013-01-07', dd: -6.55, zone: '-5 to -10%', y1win: 78, y1med: 10.2, y3win: 100, y3med: 66.9 },
  118692: { firstIso: '2013-01-02', dd: -2.55, zone: '0 to -5%', y1win: 85, y1med: 10.6, y3win: 91, y3med: 47.7 },
  151036: { firstIso: '2022-11-28', dd: -2.02, zone: '0 to -5%', y1win: 92, y1med: 28.1, y3win: 100, y3med: 98.8 },
  140228: { firstIso: '2016-11-28', dd: -4.34, zone: '0 to -5%', y1win: 90, y1med: 14.4, y3win: 93, y3med: 90 },
  118668: { firstIso: '2013-01-02', dd: -3.88, zone: '0 to -5%', y1win: 87, y1med: 13.6, y3win: 95, y3med: 63.9 },
  119775: { firstIso: '2013-01-03', dd: -6.17, zone: '-5 to -10%', y1win: 70, y1med: 11, y3win: 100, y3med: 76 },
  120357: { firstIso: '2013-01-02', dd: -1, zone: '0 to -5%', y1win: 87, y1med: 15.5, y3win: 100, y3med: 59.1 },
  152135: { firstIso: '2023-11-15', dd: -1.55, zone: '0 to -5%', y1win: 97, y1med: 8, y3win: 100, y3med: 61.8 },
  152564: { firstIso: '2024-04-30', dd: -0.24, zone: '0 to -5%', y1win: 95, y1med: 15, y3win: null, y3med: null },
  153484: { firstIso: '2025-05-19', dd: -3.79, zone: '0 to -5%', y1win: 94, y1med: 8.6, y3win: null, y3med: null },
}
const OWNED_BY_CATEGORY = Object.fromEntries(OWNED_OPTIONS.map((f) => [f.category, f]))

// Quality colour = risk-adjusted research score (see FUND_RESEARCH.md §2).
// Green = above the median of these funds, red = below; darker = further from the median.
const SCORE_RAMP = [...FUND_OPTIONS.map((f) => f.score)].sort((a, b) => a - b)
const SCORE_MIN = SCORE_RAMP[0]
const SCORE_MAX = SCORE_RAMP[SCORE_RAMP.length - 1]
const SCORE_MEDIAN = (SCORE_RAMP[(SCORE_RAMP.length - 1) >> 1] + SCORE_RAMP[SCORE_RAMP.length >> 1]) / 2
const GREEN_RAMP = ['#86efac', '#4ade80', '#22c55e', '#16a34a', '#15803d'] // light → dark
const RED_RAMP = ['#fca5a5', '#f87171', '#ef4444', '#dc2626', '#b91c1c'] // light → dark
const hexAlpha = (hex, alpha) => `${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`
const clamp01 = (v) => Math.max(0, Math.min(1, v))

function scoreTone(score) {
  const positive = score >= SCORE_MEDIAN
  const ramp = positive ? GREEN_RAMP : RED_RAMP
  const span = positive ? SCORE_MAX - SCORE_MEDIAN : SCORE_MEDIAN - SCORE_MIN
  const t = span > 0 ? Math.min(1, Math.abs(score - SCORE_MEDIAN) / span) : 0
  const color = ramp[Math.min(ramp.length - 1, Math.floor(t * ramp.length))]
  return { color, bg: hexAlpha(color, 0.14), label: positive ? 'above median' : 'below median' }
}

// Invest-now view = 55% quality (score position among these funds) + 45% historical forward outcome
// from today's drawdown zone (1Y win rate 70% + median 1Y return 30%). Young funds (<5y history)
// are shaded toward neutral by their confidence factor; debt funds are flagged stability-only.
function qualityNorm(score) {
  if (score >= SCORE_MEDIAN) {
    return 0.5 + 0.5 * clamp01((score - SCORE_MEDIAN) / Math.max(0.0001, SCORE_MAX - SCORE_MEDIAN))
  }
  return 0.5 * clamp01((score - SCORE_MIN) / Math.max(0.0001, SCORE_MEDIAN - SCORE_MIN))
}

function investComposite(f) {
  const snap = ENTRY_SNAPSHOT[f.code]
  if (!snap) return 0.5
  if (f.category === 'Debt') return 0.4 // stability sleeve, not a growth pick
  const entry = 0.7 * (snap.y1win / 100) + 0.3 * clamp01(snap.y1med / 30)
  const raw = 0.55 * qualityNorm(f.score) + 0.45 * entry
  const years = Math.max(0, (SNAPSHOT_MS - Date.parse(`${snap.firstIso}T00:00:00Z`)) / (365.25 * 86400000))
  const confidence = Math.min(1, years / 5)
  return raw >= 0.5 ? 0.5 + (raw - 0.5) * confidence : 0.5 - (0.5 - raw) * confidence
}

const INVEST_COMPS = FUND_OPTIONS.map(investComposite)
const INVEST_RED_EDGE = Math.max(0.0001, 0.5 - Math.min(...INVEST_COMPS.filter((v) => v < 0.5), 0.5))
const INVEST_GREEN_EDGE = Math.max(0.0001, Math.max(...INVEST_COMPS.filter((v) => v >= 0.5), 0.5) - 0.5)

function investTone(f) {
  const comp = investComposite(f)
  const positive = comp >= 0.5
  const ramp = positive ? GREEN_RAMP : RED_RAMP
  const span = positive ? INVEST_GREEN_EDGE : INVEST_RED_EDGE
  const t = Math.min(1, Math.abs(comp - 0.5) / span)
  const color = ramp[Math.min(ramp.length - 1, Math.floor(t * ramp.length))]
  return {
    color,
    bg: hexAlpha(color, 0.07),
    border: hexAlpha(color, 0.32),
    activeBg: hexAlpha(color, 0.18),
    activeBorder: hexAlpha(color, 0.9),
    label: positive ? 'favourable' : 'weaker',
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const prettyDate = (iso) => {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`
}
const shortDate = (iso) => {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${String(y).slice(2)}`
}
const inr = (v, digits = 2) => `₹${Number(v).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
const signedPct = (v, digits = 1) => `${v >= 0 ? '+' : ''}${Number(v).toFixed(digits)}%`
const shortMonthLabel = (iso) => {
  if (!iso) return ''
  const [y, m] = iso.split('-')
  return `${MONTHS[Number(m) - 1]} ${String(y).slice(2)}`
}

function NavTooltip({ active, payload, label, latestNav, buyColor }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload || {}
  const buys = point.buys || []
  return (
    <div className="card min-w-[200px] px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-[var(--muted)]">{prettyDate(label)}</div>
      <div className="flex items-center justify-between gap-4 py-0.5">
        <span className="flex items-center gap-1.5 text-[var(--muted)]">
          <span className="h-2 w-2 rounded-full" style={{ background: 'var(--chart-portfolio)' }} />NAV
        </span>
        <span className="tabular font-semibold">{inr(point.nav)}</span>
      </div>
      {buys.map((b, i) => {
        const change = latestNav ? (latestNav / b.buyNav - 1) * 100 : null
        return (
          <div key={`${b.iso}-${i}`} className="mt-1.5 rounded-lg bg-[var(--surface-2)] px-2 py-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-bold" style={{ color: buyColor }}>Your buy{b.n ? ` #${b.n}` : ''}</span>
              <span className="text-[10px] text-[var(--muted)]">{shortDate(b.iso)}</span>
            </div>
            <div className="mt-0.5 flex justify-between gap-3"><span className="text-[var(--muted)]">Units</span><span className="tabular">{b.units}</span></div>
            <div className="flex justify-between gap-3"><span className="text-[var(--muted)]">Buy NAV</span><span className="tabular">{inr(b.buyNav)}</span></div>
            <div className="flex justify-between gap-3"><span className="text-[var(--muted)]">Amount</span><span className="tabular">{inr(b.amount)}</span></div>
            {b.buyDd != null && (
              <div className="flex justify-between gap-3"><span className="text-[var(--muted)]">From ATH then</span><span className="tabular">{signedPct(b.buyDd)}</span></div>
            )}
            {change != null && (
              <div className="flex justify-between gap-3">
                <span className="text-[var(--muted)]">Since buy</span>
                <span className={`tabular font-semibold ${change >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>{signedPct(change)}</span>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function BuyMarker({ cx, cy, labels = [], numbered = false, color }) {
  if (cx == null || cy == null) return null
  const fill = color || 'var(--warn)'
  if (!numbered) {
    return <circle cx={cx} cy={cy} r={3.8} fill={fill} stroke="var(--surface)" strokeWidth={1.5} />
  }
  const text = labels.join('·')
  if (labels.length === 1) {
    return (
      <g>
        <circle cx={cx} cy={cy} r={8.5} fill={fill} stroke="var(--surface)" strokeWidth={2} />
        <text x={cx} y={cy + 3.2} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#fff">{text}</text>
      </g>
    )
  }
  const r = text.length > 3 ? 12 : 10.5
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={fill} stroke="var(--surface)" strokeWidth={2} />
      <text x={cx} y={cy + 2.6} textAnchor="middle" fontSize={text.length > 3 ? 6.8 : 8} fontWeight={800} fill="#fff">{text}</text>
    </g>
  )
}

async function loadHistory(schemeCode, force = false) {
  const cacheKey = `wealthpath:research:fund:${schemeCode}:v1`
  if (!force) {
    try {
      const raw = JSON.parse(localStorage.getItem(cacheKey) || 'null')
      if (raw && Date.now() - raw.time < CACHE_TTL && Array.isArray(raw.rows) && raw.rows.length > 60) return raw.rows
    } catch { /* ignore */ }
  }
  const j = await fetchMfJson(`/mf/${schemeCode}`)
  const rows = (j?.data || [])
    .map((d) => {
      const [dd, mm, yyyy] = String(d.date || '').split('-')
      return { iso: `${yyyy}-${mm}-${dd}`, nav: Number(d.nav) }
    })
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.iso) && Number.isFinite(r.nav) && r.nav > 0)
    .sort((a, b) => a.iso.localeCompare(b.iso))
  if (rows.length < 60) throw new Error('Not enough NAV history was returned.')
  try { localStorage.setItem(cacheKey, JSON.stringify({ time: Date.now(), rows })) } catch { /* ignore */ }
  return rows
}

function Stat({ label, value, sub, tone }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{label}</div>
      <div className={`mt-1 text-xl font-extrabold tabular ${tone || ''}`} data-money>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-[var(--muted)]">{sub}</div>}
    </div>
  )
}

function Bullet({ children }) {
  return (
    <li className="flex gap-2 text-sm leading-relaxed">
      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
      <span>{children}</span>
    </li>
  )
}

export default function Research() {
  const [activeFund, setActiveFund] = useState(() => {
    try {
      const wanted = new URLSearchParams(window.location.search).get('fund')
      return FUND_OPTIONS.some((f) => f.key === wanted) ? wanted : FUND_OPTIONS[0].key
    } catch { return FUND_OPTIONS[0].key }
  })
  const fundMeta = FUND_OPTIONS.find((f) => f.key === activeFund) || FUND_OPTIONS[0]
  const fundInfo = fundMeta
  const schemeCode = fundInfo.code
  const buyColor = fundMeta.color
  const [rows, setRows] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    loadHistory(schemeCode, tick > 0)
      .then((data) => {
        if (!alive) return
        setRows(data)
        setLoading(false)
      })
      .catch((e) => {
        if (!alive) return
        setError(e?.message || 'Could not load NAV history.')
        setLoading(false)
      })
    return () => { alive = false }
  }, [schemeCode, tick])

  const selectFund = (key) => {
    if (key === activeFund) return
    setRows(null)
    setTick(0)
    setActiveFund(key)
  }

  const report = useMemo(() => (rows ? analyzeFund(rows) : null), [rows])

  // Your actual buys in this fund from the transactions list, mapped onto the NAV history.
  const investment = useMemo(() => {
    if (!rows || !report) return null
    const lots = TRANSACTIONS
      .filter(([, fund]) => fund === activeFund)
      .map(([date, , units, buyNav, amount]) => ({ iso: parseBoughtDate(date), units, buyNav, amount }))
      .filter((b) => b.iso)
      .sort((a, b) => a.iso.localeCompare(b.iso))
    if (!lots.length) return null

    // Same-day orders in the same fund become one buy event on the chart/table.
    const grouped = new Map()
    for (const lot of lots) {
      const g = grouped.get(lot.iso)
      if (g) {
        const prevUnits = g.units
        g.buyNav = (g.buyNav * prevUnits + lot.buyNav * lot.units) / (prevUnits + lot.units)
        g.units = prevUnits + lot.units
        g.amount += lot.amount
      } else {
        grouped.set(lot.iso, { ...lot })
      }
    }
    const rawBuys = [...grouped.values()].sort((a, b) => a.iso.localeCompare(b.iso))

    let ath = 0
    const ddByIso = new Map()
    for (const r of rows) {
      if (r.nav > ath) ath = r.nav
      ddByIso.set(r.iso, (r.nav / ath - 1) * 100)
    }
    const lastRow = rows[rows.length - 1]
    const findRow = (iso) => rows.find((r) => r.iso >= iso) || lastRow

    const buys = rawBuys.map((b, i) => {
      const row = findRow(b.iso)
      const value = b.units * report.latestNav
      return {
        ...b,
        n: i + 1,
        plotIso: row.iso,
        plotNav: row.nav,
        buyDd: ddByIso.get(row.iso) ?? null,
        value,
        pnl: value - b.amount,
        pnlPct: b.amount ? (value / b.amount - 1) * 100 : 0,
      }
    })
    const totalUnits = buys.reduce((s, b) => s + b.units, 0)
    const totalInvested = buys.reduce((s, b) => s + b.amount, 0)
    const avgBuyNav = totalUnits ? totalInvested / totalUnits : 0
    const totalValue = totalUnits * report.latestNav
    const totalPnl = totalValue - totalInvested
    const totalPnlPct = totalInvested ? (totalValue / totalInvested - 1) * 100 : 0
    const lowest = buys.reduce((a, b) => (b.buyNav < a.buyNav ? b : a), buys[0])
    const highest = buys.reduce((a, b) => (b.buyNav > a.buyNav ? b : a), buys[0])

    // 14-year chart: month-end samples plus exact buy-date points so markers sit on the real day/NAV.
    const mainMap = new Map()
    for (const r of report.navMonthly) mainMap.set(r.iso, { iso: r.iso, nav: r.nav })
    for (const b of buys) {
      const pt = mainMap.get(b.plotIso) || { iso: b.plotIso, nav: b.plotNav }
      mainMap.set(b.plotIso, { ...pt, buys: [...(pt.buys || []), b], buyNav: b.buyNav })
    }
    const navChart = [...mainMap.values()].sort((a, b) => a.iso.localeCompare(b.iso))

    // Zoomed daily chart: 3 months before the first buy through the latest NAV.
    const firstBuyDate = new Date(`${buys[0].iso}T00:00:00Z`)
    firstBuyDate.setUTCMonth(firstBuyDate.getUTCMonth() - 3)
    const zoomStart = firstBuyDate.toISOString().slice(0, 10)
    const zoomMap = new Map()
    for (const r of rows) {
      if (r.iso >= zoomStart) zoomMap.set(r.iso, { iso: r.iso, nav: r.nav })
    }
    const baseZoom = [...zoomMap.values()].sort((a, b) => a.iso.localeCompare(b.iso))
    const zoomIndexByIso = new Map(baseZoom.map((r, i) => [r.iso, i]))

    // Merge buys that sit only a few trading days apart into one marker (label like "6·7").
    const zoomMarkers = []
    for (const b of buys) {
      const idx = zoomIndexByIso.get(b.plotIso) ?? 0
      const last = zoomMarkers[zoomMarkers.length - 1]
      if (last && idx - last.lastIdx <= 3) {
        last.buys.push(b)
        last.lastIdx = idx
        last.iso = b.plotIso
        const units = last.buys.reduce((s, x) => s + x.units, 0)
        last.buyNav = last.buys.reduce((s, x) => s + x.units * x.buyNav, 0) / units
      } else {
        zoomMarkers.push({ iso: b.plotIso, buyNav: b.buyNav, lastIdx: idx, buys: [b] })
      }
    }
    for (const m of zoomMarkers) {
      const existing = zoomMap.get(m.iso)
      if (existing) {
        zoomMap.set(m.iso, { ...existing, buys: m.buys, buyNav: m.buyNav })
      } else {
        const b = m.buys[m.buys.length - 1]
        zoomMap.set(m.iso, { iso: m.iso, nav: b.plotNav, buys: m.buys, buyNav: m.buyNav })
      }
    }
    const zoomChart = [...zoomMap.values()].sort((a, b) => a.iso.localeCompare(b.iso))
    const zoomTicks = zoomChart
      .filter((r, i) => i === 0 || r.iso.slice(0, 7) !== zoomChart[i - 1].iso.slice(0, 7))
      .map((r) => r.iso)

    return {
      buys, buyLots: lots.length, zoomMarkers, totalUnits, totalInvested, avgBuyNav, totalValue, totalPnl, totalPnlPct,
      lowest, highest, navChart, zoomChart, zoomTicks,
      firstBuy: buys[0], lastBuy: buys[buys.length - 1],
    }
  }, [rows, report, activeFund])

  const pickerCard = (f) => {
    const active = f.key === activeFund
    const tone = investTone(f)
    const qualityTone = scoreTone(f.score)
    const snap = ENTRY_SNAPSHOT[f.code]
    const benchmark = OWNED_BY_CATEGORY[f.category]
    const isOwned = f.group === 'owned'
    const edge = !isOwned && benchmark ? f.score - benchmark.score : null
    const atHigh = snap ? Math.abs(snap.dd) < 0.05 : false
    const entryText = snap
      ? `${atHigh ? 'at high' : `−${Math.abs(snap.dd).toFixed(1)}%`} · 1Y win ${snap.y1win}%`
      : ''
    const entryTitle = snap
      ? `Entry now (${prettyDate(SNAPSHOT_ISO)}): ${atHigh ? 'at its all-time high' : `${Math.abs(snap.dd).toFixed(1)}% below its all-time high`}. ` +
        `Historically in the ${snap.zone} zone: median 1Y ${signedPct(snap.y1med)}, ${snap.y1win}% positive` +
        (snap.y3win != null ? `; median 3Y ${signedPct(snap.y3med)}, ${snap.y3win}% positive` : '; no 3Y history yet') +
        '. Past data, not a guarantee.'
      : ''
    const edgeTitle = edge != null
      ? `Research score ${f.score.toFixed(2)} vs your ${benchmark.short} ${benchmark.score.toFixed(2)} — risk-adjusted 5Y screen`
      : ''
    return (
      <button
        key={f.key}
        type="button"
        aria-pressed={active}
        title={`${f.name} — invest-now view: ${tone.label} · quality score ${f.score.toFixed(2)}`}
        onClick={() => selectFund(f.key)}
        className="flex items-start gap-2.5 rounded-xl border p-3 text-left transition hover:brightness-110"
        style={{
          background: active ? tone.activeBg : tone.bg,
          borderColor: active ? tone.activeBorder : tone.border,
          boxShadow: active ? `0 0 0 2px ${hexAlpha(tone.color, 0.6)}` : undefined,
        }}
      >
        <span
          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ background: tone.color, boxShadow: `0 0 0 2px ${hexAlpha(tone.color, 0.25)}` }}
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-bold">{f.name}</span>
            <span
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tabular"
              style={{ color: qualityTone.color, background: qualityTone.bg }}
              title={`Quality score ${f.score.toFixed(2)} — ${qualityTone.label} (risk-adjusted 5Y screen)`}
            >
              {f.score.toFixed(1)}
            </span>
          </span>
          <span className="block text-[11px] text-[var(--muted)]">{f.category} · Direct · Code {f.code}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-1">
            {snap && (
              <span
                className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text)]"
                title={entryTitle}
              >
                {entryText}
              </span>
            )}
            {isOwned && (
              <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">
                Your fund · baseline
              </span>
            )}
            {edge != null && (
              <span
                className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--growth)]"
                title={edgeTitle}
              >
                {edge >= 0 ? '▲ +' : '▼ −'}{Math.abs(edge).toFixed(1)} vs your {benchmark.short}
              </span>
            )}
            {!isOwned && !benchmark && (
              <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">
                {f.category === 'Debt' ? 'Stability sleeve · new' : 'New category · no held fund'}
              </span>
            )}
          </span>
        </span>
      </button>
    )
  }

  const rampDots = (ramp) => ramp.map((c) => (
    <span key={c} className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c }} />
  ))

  const fundPicker = (
    <div className="space-y-3">
      <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[10px] text-[var(--muted)]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="font-bold uppercase tracking-wider text-[var(--text)]">Card colour = invest-now view</span>
          <span className="inline-flex items-center gap-1">
            <span>weaker</span>{rampDots(RED_RAMP)}<span>neutral</span>{rampDots(GREEN_RAMP)}<span>stronger</span>
          </span>
          <span>· 55% quality score + 45% how today’s drawdown zone performed historically · darker = stronger signal · young funds shaded lighter</span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <span><b className="text-[var(--text)]">Score pill</b> = quality score alone (green above median {SCORE_MEDIAN.toFixed(1)}, red below)</span>
          <span><b className="text-[var(--text)]">Entry now</b> = today’s fall from high &amp; historical 1Y win rate in that zone ({prettyDate(SNAPSHOT_ISO)})</span>
          <span><b className="text-[var(--text)]">▲ +x vs your fund</b> = score edge over your current fund in that category</span>
        </div>
      </div>
      {SECTIONS.map((section) => {
        const items = FUND_OPTIONS.filter((f) => f.section === section.id)
        if (!items.length) return null
        const ownedCount = items.filter((f) => f.group === 'owned').length
        return (
          <div key={section.id}>
            <div className="mb-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {section.label}
              </span>
              <span className="text-[10px] text-[var(--muted)]">· {section.note}</span>
              {ownedCount > 0 && (
                <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">
                  {ownedCount} yours · {items.length - ownedCount} researched
                </span>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {items.map(pickerCard)}
            </div>
          </div>
        )
      })}
      <div className="space-y-1.5 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[10px] text-[var(--muted)]">
        <div>
          <span className="font-bold uppercase tracking-wider text-[var(--text)]">All 3 research batches done · 38 batch funds + 4 runner-ups added above</span>
          <span className="ml-2">Batch 1: Large Cap (10) + Large &amp; Mid Cap (5) under Long-Term Core · Batch 2: Flexi Cap (7) + Multi Cap (6) under All-Cap Core · Batch 3: Focused (6) + Mid Cap (4) under Focused &amp; Mid Cap · Runner-ups: Invesco Large &amp; Mid, Helios Flexi, Tata MidSmall Healthcare, Motilal Infra</span>
        </div>
        {RESEARCH_BATCHES.length > 0 && (
          <div>
            <span className="font-bold uppercase tracking-wider text-[var(--text)]">Next research queue · {RESEARCH_BATCHES.reduce((s, b) => s + b.count, 0)} unique funds in {RESEARCH_BATCHES.length} {RESEARCH_BATCHES.length === 1 ? 'batch' : 'batches'}</span>
            <span className="ml-2">
              {RESEARCH_BATCHES.map((b) => b.id + '. ' + b.label + ' (' + b.count + ')').join(' · ')}
            </span>
          </div>
        )}
        <div>
          <span className="font-bold uppercase tracking-wider text-[var(--text)]">Sector expansion ideas</span>
          <span className="ml-2">{SECTOR_IDEAS.join(' · ')}</span>
          <span className="block">Not researched yet — tell me which sectors you want and I'll build those batches. Small Cap and Value/Contra were removed as requested.</span>
        </div>
      </div>
    </div>
  )

  if (!report) {
    return (
      <div className="space-y-4">
        <div className="mb-4">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Research</h1>
          <p className="text-sm text-[var(--muted)]">
            Drawdowns, recoveries and “buy the dip” history — {fundInfo.name}, Direct plan.
          </p>
        </div>
        {fundPicker}
        <Card>
          {loading && <div className="py-10 text-center text-sm text-[var(--muted)]">Loading NAV history…</div>}
          {!loading && error && (
            <div className="py-10 text-center">
              <div className="text-sm text-red-500">{error}</div>
              <Button className="mt-3" onClick={() => setTick((t) => t + 1)}>Retry</Button>
            </div>
          )}
        </Card>
      </div>
    )
  }

  const yearTicks = report.navMonthly
    .filter((r) => r.iso.slice(5, 7) === '01' && Number(r.iso.slice(0, 4)) % 2 === 0)
    .map((r) => r.iso)

  const currentBucket = report.bucketStats.find((b) => report.ddFromAth > b.lo && report.ddFromAth <= b.hi)
  const bucketChart = report.bucketStats.map((b) => ({
    zone: b.label,
    y1: b.y1.median == null ? 0 : Number(b.y1.median.toFixed(1)),
    y3: b.y3.median == null ? 0 : Number(b.y3.median.toFixed(1)),
  }))

  const deepest = report.majorDrawdowns[0]
  const dd = report.drawdownSummary
  const deepFalls = report.majorDrawdowns.filter((e) => e.depth <= -30)
  const deepFallsRecovered = deepFalls.filter((e) => e.recovery).length
  const twentyPlus = report.majorDrawdowns.filter((e) => e.depth <= -20).length
  const deep3yZones = report.bucketStats.filter((b) => b.y3.n >= 30 && b.y3.median != null)
  const best3y = deep3yZones.length
    ? deep3yZones.reduce((a, b) => (b.y3.median > a.y3.median ? b : a))
    : null
  const liquidZones = report.bucketStats.filter((b) => b.y1.n >= 50 && b.y1.median != null)
  const worst1y = liquidZones.length
    ? liquidZones.reduce((a, b) => (b.y1.median < a.y1.median ? b : a))
    : null
  const best1y = liquidZones.length
    ? liquidZones.reduce((a, b) => (b.y1.median > a.y1.median ? b : a))
    : null
  const deepestPeakSip = deepest ? report.sipScenarios.find((s) => s.startIso === deepest.peak) : null
  const totalReturn = (report.latestNav / report.firstNav - 1) * 100
  const ddAbs = Math.abs(report.ddFromAth)
  const atHigh = ddAbs < 0.05
  const isDebt = fundMeta.category === 'Debt'

  return (
    <div className="space-y-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Research</h1>
          <p className="text-sm text-[var(--muted)]">
            {fundInfo.name} — Direct plan — drawdowns, recoveries and the “buy the dip” history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Scheme {schemeCode} · Direct · Growth</Badge>
          <Button onClick={() => setTick((t) => t + 1)} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh data'}
          </Button>
        </div>
      </div>

      {fundPicker}

      {error && (
        <div className="card border border-red-500/40 p-3 text-xs text-red-500">
          Could not refresh from mfapi.in ({error}). Showing the last loaded history.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Latest NAV" value={inr(report.latestNav)} sub={prettyDate(report.latestIso)} />
        <Stat label="All-time high" value={inr(report.ath.nav)} sub={prettyDate(report.ath.iso)} />
        <Stat
          label="Below all-time high"
          value={atHigh ? 'At high' : `${report.ddFromAth.toFixed(1)}%`}
          tone={atHigh ? 'text-[var(--growth)]' : 'text-red-500'}
          sub={report.currentEpisode
            ? `worst fall ${report.currentEpisode.depth.toFixed(1)}% on ${shortDate(report.currentEpisode.trough)}`
            : 'at its peak'}
        />
        <Stat
          label="52-week low"
          value={inr(report.lo52.nav)}
          sub={`+${((report.latestNav / report.lo52.nav - 1) * 100).toFixed(1)}% off low · 1Y ${signedPct(report.return1y)}`}
        />
        <Stat
          label="Rolling 5Y CAGR"
          value={report.rolling5 ? `${report.rolling5.median.toFixed(1)}%` : '—'}
          tone="text-[var(--growth)]"
          sub={report.rolling5 ? `median · worst ${report.rolling5.worst.toFixed(1)}%` : ''}
        />
      </div>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>NAV journey — growth of the Direct plan</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Month-end NAV samples · {prettyDate(report.firstIso)} → {prettyDate(report.latestIso)} ({report.days.toLocaleString('en-IN')} trading days)
            </p>
          </div>
          <Badge tone="growth">{signedPct(totalReturn, 0)} since {report.firstIso.slice(0, 4)}</Badge>
        </div>
        {investment && (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: 'var(--chart-portfolio)' }} />NAV
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: buyColor, boxShadow: '0 0 0 2px var(--surface)' }} />
              Your buys ({investment.buys.length})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 border-t border-dashed" style={{ borderColor: 'var(--warn)' }} />All-time high
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-3 rounded-sm" style={{ background: buyColor, opacity: 0.25 }} />Your SIP period
            </span>
          </div>
        )}
        {!investment && (
          <p className="mt-2 text-[11px] text-[var(--muted)]">
            Research report only — you don’t own this fund, so there are no buy markers. The dashed line is its all-time high.
          </p>
        )}
        <div className="mt-3 h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={investment?.navChart || report.navMonthly} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="researchNavFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-portfolio)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--chart-portfolio)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis
                dataKey="iso" ticks={yearTicks} tickFormatter={(v) => v.slice(0, 4)}
                tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24}
              />
              <YAxis
                width={48} tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false}
                tickFormatter={(v) => `₹${v}`}
              />
              <Tooltip content={<NavTooltip latestNav={report.latestNav} buyColor={buyColor} />} />
              <ReferenceLine y={report.ath.nav} stroke="var(--warn)" strokeDasharray="4 4" />
              {investment && (
                <ReferenceArea
                  x1={investment.firstBuy.plotIso} x2={report.latestIso}
                  fill={buyColor} fillOpacity={0.08} stroke={buyColor} strokeOpacity={0.3} strokeDasharray="3 3"
                />
              )}
              <Area type="monotone" dataKey="nav" name="NAV" stroke="var(--chart-portfolio)" strokeWidth={2} fill="url(#researchNavFill)" dot={false} isAnimationActive={false} />
              {investment && investment.buys.map((b) => (
                <ReferenceDot
                  key={`buy-${b.n}`} x={b.plotIso} y={b.buyNav} r={0} ifOverflow="extendDomain"
                  shape={(props) => <BuyMarker cx={props.cx} cy={props.cy} labels={[b.n]} color={buyColor} />}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {investment && (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Your {fundMeta.short} investments — where your SIP bought in</CardTitle>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Daily NAV, {prettyDate(investment.zoomChart[0].iso)} → {prettyDate(report.latestIso)}. Numbered amber dots are your actual buys at the NAV you paid — hover any dot for the lot details.
                {investment.zoomMarkers.length < investment.buys.length && ' Buys only a few days apart share one badge (e.g. 6·7) — hover it for both.'}
              </p>
            </div>
            <Badge>{investment.buys.length} buys · {inr(investment.totalInvested)}</Badge>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Stat
              label="You invested"
              value={inr(investment.totalInvested)}
              sub={`${investment.buys.length} buys · ${shortMonthLabel(investment.firstBuy.iso)}–${shortMonthLabel(investment.lastBuy.iso)}`}
            />
            <Stat
              label="Units held"
              value={investment.totalUnits.toFixed(3)}
              sub={`avg buy NAV ${inr(investment.avgBuyNav)}`}
            />
            <Stat
              label="Value now"
              value={inr(investment.totalValue)}
              sub={`at NAV ${inr(report.latestNav)} · ${prettyDate(report.latestIso)}`}
            />
            <Stat
              label="Gain / loss"
              value={`${investment.totalPnl >= 0 ? '+' : '−'}${inr(Math.abs(investment.totalPnl))}`}
              tone={investment.totalPnl >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}
              sub={`${signedPct(investment.totalPnlPct, 2)} since you started`}
            />
            <Stat
              label="Lowest buy"
              value={inr(investment.lowest.buyNav)}
              tone="text-[var(--growth)]"
              sub={`${shortDate(investment.lowest.iso)} · ${signedPct(investment.lowest.buyDd ?? 0)} from ATH`}
            />
          </div>

          <div className="mt-4 h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={investment.zoomChart} margin={{ top: 12, right: 14, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="researchBuyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-portfolio)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--chart-portfolio)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="iso" ticks={investment.zoomTicks} tickFormatter={shortMonthLabel}
                  tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={16}
                />
                <YAxis
                  width={48} domain={['dataMin - 6', 'dataMax + 6']}
                  tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => `₹${Math.round(v)}`}
                />
                <Tooltip content={<NavTooltip latestNav={report.latestNav} buyColor={buyColor} />} />
                <ReferenceLine
                  y={report.ath.nav} stroke="var(--warn)" strokeDasharray="4 4"
                  label={{ value: `ATH ${inr(report.ath.nav, 0)}`, position: 'insideTopLeft', fill: 'var(--warn)', fontSize: 10 }}
                />
                <ReferenceLine
                  y={investment.avgBuyNav} stroke={buyColor} strokeDasharray="5 4"
                  label={{ value: `Your avg cost ${inr(investment.avgBuyNav, 0)}`, position: 'insideTopLeft', fill: buyColor, fontSize: 10 }}
                />
                <Area type="monotone" dataKey="nav" name="NAV" stroke="var(--chart-portfolio)" strokeWidth={2} fill="url(#researchBuyFill)" dot={false} isAnimationActive={false} />
                {investment.zoomMarkers.map((m) => (
                  <ReferenceDot
                    key={`zoom-buy-${m.buys[0].n}`} x={m.iso} y={m.buyNav} r={0} ifOverflow="extendDomain"
                    shape={(props) => <BuyMarker cx={props.cx} cy={props.cy} labels={m.buys.map((b) => b.n)} numbered color={buyColor} />}
                  />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[780px] text-xs tabular">
              <thead className="text-[10px] uppercase text-[var(--muted)]">
                <tr className="border-b border-[var(--border)]">
                  <th className="py-2 pr-2 text-left">#</th>
                  <th className="py-2 text-left">Buy date</th>
                  <th className="py-2 text-right">Buy NAV</th>
                  <th className="py-2 text-right">From ATH</th>
                  <th className="py-2 text-right">Units</th>
                  <th className="py-2 text-right">Amount</th>
                  <th className="py-2 text-right">Value now</th>
                  <th className="py-2 text-right">Gain / loss</th>
                </tr>
              </thead>
              <tbody>
                {investment.buys.map((b) => (
                  <tr key={`${b.iso}-${b.n}`} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-2">
                      <span
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ background: buyColor }}
                      >
                        {b.n}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2 font-medium">
                      {prettyDate(b.iso)}
                      {b.n === investment.lowest.n && (
                        <span className="ml-1.5 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">lowest</span>
                      )}
                      {b.n === investment.highest.n && b.n !== investment.lowest.n && (
                        <span className="ml-1.5 rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)]">highest</span>
                      )}
                    </td>
                    <td className="py-2 text-right font-semibold">{inr(b.buyNav)}</td>
                    <td className="py-2 text-right text-[var(--muted)]">{b.buyDd == null ? '—' : signedPct(b.buyDd)}</td>
                    <td className="py-2 text-right">{b.units.toFixed(3)}</td>
                    <td className="py-2 text-right">{inr(b.amount)}</td>
                    <td className="py-2 text-right font-semibold">{inr(b.value)}</td>
                    <td className={`py-2 text-right font-semibold ${b.pnl >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>
                      {b.pnl >= 0 ? '+' : '−'}{inr(Math.abs(b.pnl))}{' '}
                      <span className="text-[10px] opacity-80">({signedPct(b.pnlPct)})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold">
                  <td className="py-2.5" colSpan={4}>Total — {investment.buys.length} buys</td>
                  <td className="py-2.5 text-right">{investment.totalUnits.toFixed(3)}</td>
                  <td className="py-2.5 text-right">{inr(investment.totalInvested)}</td>
                  <td className="py-2.5 text-right">{inr(investment.totalValue)}</td>
                  <td className={`py-2.5 text-right ${investment.totalPnl >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>
                    {investment.totalPnl >= 0 ? '+' : '−'}{inr(Math.abs(investment.totalPnl))}{' '}
                    <span className="text-[10px] opacity-80">({signedPct(investment.totalPnlPct)})</span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-[var(--muted)]">
            <strong>From ATH</strong> = how far below the then all-time high the NAV was on your buy date.
            Value now is marked to {prettyDate(report.latestIso)} ({inr(report.latestNav)}); new buys in this fund added to the transactions list appear here automatically.
            {investment.buyLots !== investment.buys.length && ` ${investment.buyLots} orders on ${investment.buys.length} days — same-day orders are combined as one buy.`}
            Your {shortDate(investment.lowest.iso)} buy at {inr(investment.lowest.buyNav)} is {signedPct((report.latestNav / investment.lowest.buyNav - 1) * 100)} since purchase;
            the {shortDate(investment.highest.iso)} buy at {inr(investment.highest.buyNav)} is {signedPct((report.latestNav / investment.highest.buyNav - 1) * 100)}.
          </p>
        </Card>
      )}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Underwater chart — how far below its peak did it trade?</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Each point is that day’s drawdown from the all-time high. Deep valleys are where the big rebounds started.
            </p>
          </div>
          <Badge>Now: {report.ddFromAth.toFixed(1)}% below peak</Badge>
        </div>
        <div className="mt-3 h-[230px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={report.ddMonthly} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis
                dataKey="iso" ticks={yearTicks} tickFormatter={(v) => v.slice(0, 4)}
                tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24}
              />
              <YAxis
                width={46} tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip content={<ChartTooltip labelFormatter={prettyDate} valueFormatter={(v) => `${Number(v).toFixed(1)}%`} />} />
              <ReferenceLine y={-10} stroke="var(--border)" strokeDasharray="3 3" />
              <ReferenceLine y={-20} stroke="var(--border)" strokeDasharray="3 3" />
              <ReferenceLine y={-30} stroke="var(--border)" strokeDasharray="3 3" />
              <Area type="monotone" dataKey="dd" name="From peak" stroke="#ef4444" strokeWidth={1.5} fill="#ef4444" fillOpacity={0.2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Major drawdowns (≥8%) — how many times, and how long recovery took</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {dd.total} falls of 8% or more since {report.firstIso.slice(0, 4)} ({dd.count20} were 20%+, {dd.count30} were 30%+).{' '}
            {dd.recovered} fully recovered{dd.ongoing > 0 ? `, ${dd.ongoing} still underwater` : ''}. All times in days.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Falls ≥8%</div>
              <div className="text-lg font-bold tabular">{dd.total}×</div>
              <div className="text-[10px] text-[var(--muted)]">{dd.count20} fell 20%+ · {dd.count30} fell 30%+</div>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Avg recovery from bottom</div>
              <div className="text-lg font-bold tabular">{dd.avgFromLowDays != null ? `${Math.round(dd.avgFromLowDays)}d` : '—'}</div>
              <div className="text-[10px] text-[var(--muted)]">median {dd.medianFromLowDays != null ? `${Math.round(dd.medianFromLowDays)}d` : '—'} · {dd.recovered} recovered</div>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Avg peak → new high</div>
              <div className="text-lg font-bold tabular">{dd.avgFromPeakDays != null ? `${Math.round(dd.avgFromPeakDays)}d` : '—'}</div>
              <div className="text-[10px] text-[var(--muted)]">median {dd.medianFromPeakDays != null ? `${Math.round(dd.medianFromPeakDays)}d` : '—'}</div>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Avg fall (peak → bottom)</div>
              <div className="text-lg font-bold tabular">{dd.avgDownDays != null ? `${Math.round(dd.avgDownDays)}d` : '—'}</div>
              <div className="text-[10px] text-[var(--muted)]">median {dd.medianDownDays != null ? `${Math.round(dd.medianDownDays)}d` : '—'}</div>
            </div>
          </div>
          <div className="mt-3 max-h-[380px] overflow-auto">
            <table className="w-full min-w-[700px] text-xs tabular">
              <thead className="sticky top-0 bg-[var(--surface)] text-[10px] uppercase text-[var(--muted)]">
                <tr className="border-b border-[var(--border)]">
                  <th className="py-2 text-left">Peak</th>
                  <th className="py-2 text-left">Trough</th>
                  <th className="py-2 text-right">Fall</th>
                  <th className="py-2 text-right">Down (days)</th>
                  <th className="py-2 pl-3 text-left">Back to peak</th>
                  <th className="py-2 pl-3 text-left">Recovery (days)</th>
                  <th className="py-2 text-right">Off low</th>
                </tr>
              </thead>
              <tbody>
                {report.majorDrawdowns.map((e) => (
                  <tr key={e.peak} className={`border-b border-[var(--border)] last:border-0 ${!e.recovery ? 'bg-[var(--surface-2)]' : ''}`}>
                    <td className="whitespace-nowrap py-2">{shortDate(e.peak)}</td>
                    <td className="whitespace-nowrap py-2">{shortDate(e.trough)}</td>
                    <td className="py-2 text-right font-bold text-red-500">{e.depth.toFixed(1)}%</td>
                    <td className="py-2 text-right">{e.downDays.toLocaleString('en-IN')}d</td>
                    <td className="whitespace-nowrap py-2 pl-3">
                      {e.recovery ? shortDate(e.recovery) : <Badge>not yet</Badge>}
                    </td>
                    <td className="whitespace-nowrap py-2 pl-3">
                      {e.recovery
                        ? <><strong>{e.recoverFromLowDays.toLocaleString('en-IN')}d</strong> <span className="text-[var(--muted)]">from bottom · {e.recoveryDays.toLocaleString('en-IN')}d from peak</span></>
                        : <span className="text-[var(--muted)]">—</span>}
                    </td>
                    <td className="py-2 text-right font-semibold text-[var(--growth)]">
                      {e.gainFromLow != null ? `+${e.gainFromLow.toFixed(0)}%` : `+${e.gainFromLowToDate.toFixed(1)}%*`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-[var(--muted)]">
            * Ongoing fall: gain from the trough to today. “Down” = peak to bottom; “from bottom” = trough to the day the old peak was reclaimed; “from peak” = peak to old peak reclaimed (down + recovery). “Off low” is measured from the trough to that day (or today).
          </p>
        </Card>

        <Card>
          <CardTitle>Calendar-year returns — the lifts and the drops</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">Green = up year, red = down year. Direct plan, NAV to NAV.</p>
          <div className="mt-3 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.calendarReturns} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="year" interval={0} angle={-35} textAnchor="end" height={46}
                  tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false}
                />
                <YAxis
                  width={44} tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${Number(v).toFixed(1)}%`} />} />
                <ReferenceLine y={0} stroke="var(--border)" />
                <Bar dataKey="ret" name="Return" radius={[3, 3, 0, 0]}>
                  {report.calendarReturns.map((r) => (
                    <Cell key={r.year} fill={r.ret >= 0 ? 'var(--chart-portfolio)' : '#ef4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle>Is this a good time to buy? Forward returns by drawdown zone</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Every trading day since {report.firstIso.slice(0, 4)} was bucketed by how far NAV was below its all-time high that day, then we measured what happened 1 and 3 years later.
        </p>
        <div className="mt-3 grid gap-4 lg:grid-cols-5">
          <div className="h-[260px] w-full lg:col-span-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bucketChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="zone" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} interval={0} />
                <YAxis
                  width={44} tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${Number(v).toFixed(1)}%`} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={0} stroke="var(--border)" />
                <Bar dataKey="y1" name="1Y median" fill="var(--chart-invested)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="y3" name="3Y median" fill="var(--chart-portfolio)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto lg:col-span-2">
            <table className="w-full min-w-[320px] text-xs tabular">
              <thead className="text-[10px] uppercase text-[var(--muted)]">
                <tr className="border-b border-[var(--border)]">
                  <th className="py-2 text-left">Zone</th>
                  <th className="py-2 text-right">1Y median</th>
                  <th className="py-2 text-right">1Y win</th>
                  <th className="py-2 text-right">3Y median</th>
                  <th className="py-2 text-right">3Y win</th>
                </tr>
              </thead>
              <tbody>
                {report.bucketStats.map((b) => {
                  const isCurrent = b === currentBucket
                  return (
                    <tr key={b.label} className={`border-b border-[var(--border)] last:border-0 ${isCurrent ? 'bg-[var(--accent-soft)] font-semibold' : ''}`}>
                      <td className="whitespace-nowrap py-2">
                        {b.label}
                        {isCurrent && <span className="ml-1.5 text-[10px] text-[var(--accent)]">← now</span>}
                      </td>
                      <td className="py-2 text-right">{b.y1.median == null ? '—' : signedPct(b.y1.median)}</td>
                      <td className="py-2 text-right">{b.y1.positive == null ? '—' : `${b.y1.positive.toFixed(0)}%`}</td>
                      <td className="py-2 text-right">{b.y3.median == null ? '—' : signedPct(b.y3.median)}</td>
                      <td className="py-2 text-right">{b.y3.positive == null ? '—' : `${b.y3.positive.toFixed(0)}%`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-[var(--muted)]">
          Win % = share of days where the forward return was positive. You are here: <strong>{currentBucket ? currentBucket.label : '—'}</strong> below the all-time high ({report.ddFromAth.toFixed(1)}%).
        </p>
      </Card>

      <Card>
        <CardTitle>SIP through the pain — ₹10,000/month, up to 5 years</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">
          What a disciplined monthly SIP earned when started right at a peak (before the fall) or right at a trough. Windows that reach {prettyDate(report.latestIso)} show “to date”.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm tabular">
            <thead className="text-xs uppercase text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]">
                <th className="py-2 text-left">Started</th>
                <th className="py-2 text-left">When</th>
                <th className="py-2 text-right">Period</th>
                <th className="py-2 text-right">Invested</th>
                <th className="py-2 text-right">Value</th>
                <th className="py-2 text-right">XIRR</th>
              </tr>
            </thead>
            <tbody>
              {report.sipScenarios.map((s) => (
                <tr key={s.startIso} className="border-b border-[var(--border)] last:border-0">
                  <td className="whitespace-nowrap py-2 font-semibold">{prettyDate(s.startIso)}</td>
                  <td className="py-2">
                    <span className="font-medium">{s.kind}</span>
                    <span className="ml-1 text-xs text-[var(--muted)]">{s.note}</span>
                  </td>
                  <td className="py-2 text-right">
                    {s.months} mo {s.months < 60 && <span className="text-xs text-[var(--muted)]">(to date)</span>}
                  </td>
                  <td className="py-2 text-right" data-money>{rupees(s.invested)}</td>
                  <td className="py-2 text-right font-semibold" data-money>{rupees(s.value)}</td>
                  <td className={`py-2 text-right font-bold ${s.xirr >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>
                    {s.xirr.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardTitle>Verdict — what this history says about buying the dip</CardTitle>
        <div className="mt-3 grid gap-5 md:grid-cols-2">
          <div className="text-[var(--growth)]">
            <div className="text-[11px] font-bold uppercase tracking-wider">What the data supports</div>
            <ul className="mt-2 space-y-2 text-[var(--text)]">
              {deepFalls.length > 0 && (
                <Bullet>
                  {deepFalls.length} of {report.majorDrawdowns.length} major falls went deeper than 30%
                  {deepFallsRecovered === deepFalls.length ? ' and every one fully recovered' : ''} — the deepest was{' '}
                  <strong>{deepest.depth.toFixed(1)}%</strong>, returning <strong>+{deepest.gainFromLow.toFixed(0)}%</strong> off the low
                  {deepest.recovery ? ` in ${deepest.recoveryDays.toLocaleString('en-IN')} days from peak to new high (${deepest.recoverFromLowDays.toLocaleString('en-IN')} days from the bottom).` : ' and is still underwater.'}
                </Bullet>
              )}
              {isDebt && (
                <Bullet>
                  Stability sleeve: the whole {report.days.toLocaleString('en-IN')}-day series has <strong>no 8%+ fall</strong>
                  {report.rolling3 ? <>, and its worst rolling 3-year CAGR was <strong>{report.rolling3.worst.toFixed(1)}%</strong>.</> : '.'}
                </Bullet>
              )}
              {deepest && twentyPlus === 0 && !isDebt && (
                <Bullet>
                  No 20%+ fall in this history — the deepest was <strong>{deepest.depth.toFixed(1)}%</strong>
                  {deepest.recovery ? ` and it recovered to its old peak in ${deepest.recoverFromLowDays.toLocaleString('en-IN')} days from the bottom (${deepest.recoveryDays.toLocaleString('en-IN')} days from peak).` : ' and is still underwater.'}
                </Bullet>
              )}
              {!isDebt && best3y && (
                <Bullet>
                  Historical entries in the <strong>{best3y.label}</strong> zone had a <strong>{best3y.y3.positive.toFixed(0)}% 3-year win rate</strong>{' '}
                  (median {signedPct(best3y.y3.median)}) across {best3y.y3.n.toLocaleString('en-IN')} entry days.
                </Bullet>
              )}
              {!isDebt && !report.rolling3 && best1y && (
                <Bullet>
                  Too young for a rolling 3-year record, but 1-year outcomes in the <strong>{best1y.label}</strong> zone had median{' '}
                  {signedPct(best1y.y1.median)} ({best1y.y1.positive.toFixed(0)}% positive) across {best1y.y1.n.toLocaleString('en-IN')} days.
                </Bullet>
              )}
              {deepestPeakSip && (
                <Bullet>
                  A ₹10,000/month SIP started at the {shortDate(deepest.peak)} peak still earned{' '}
                  <strong>{deepestPeakSip.xirr.toFixed(1)}% XIRR</strong> over {deepestPeakSip.months} months — being early only hurt if you stopped buying.
                </Bullet>
              )}
              {report.rolling5 && (
                <Bullet>
                  Rolling 5-year CAGR: median <strong>{report.rolling5.median.toFixed(1)}%</strong>, best {report.rolling5.best.toFixed(1)}%,
                  {report.rolling5.negativeShare < 0.5
                    ? ' with no negative 5-year window in this sample.'
                    : ` and only ${report.rolling5.negativeShare.toFixed(0)}% of windows were ever negative.`}
                </Bullet>
              )}
            </ul>
          </div>
          <div className="text-[var(--warn)]">
            <div className="text-[11px] font-bold uppercase tracking-wider">What to watch</div>
            <ul className="mt-2 space-y-2 text-[var(--text)]">
              <Bullet>
                {atHigh
                  ? <>It is trading at its <strong>all-time high today</strong> — there is no dip to buy, just the regular SIP.</>
                  : <>Today it is only <strong>{ddAbs.toFixed(1)}% below its high</strong> — a shallow dip, not a washout.</>}
                {currentBucket && currentBucket.y1.median != null
                  ? ` In the ${currentBucket.label} zone the median 1-year outcome was ${signedPct(currentBucket.y1.median)} with a ${currentBucket.y1.positive.toFixed(0)}% win rate.`
                  : ''}
              </Bullet>
              <Bullet>
                {twentyPlus > 0 ? (
                  <>
                    <strong>{twentyPlus} fall{twentyPlus === 1 ? '' : 's'} exceeded 20%</strong>
                    {deepest?.recovery
                      ? `, and the deepest took ${deepest.recoveryDays.toLocaleString('en-IN')} days from peak (${deepest.recoverFromLowDays.toLocaleString('en-IN')} days from the bottom) to get back to its old peak.`
                      : '.'}
                  </>
                ) : (
                  'No fall exceeded 20% in this history.'
                )}{' '}
                {fundMeta.riskNote}
              </Bullet>
              {isDebt ? (
                <Bullet>
                  This is a stability sleeve, not a dip-buying fund: expect modest returns and keep the equity risk in your equity funds.
                </Bullet>
              ) : (
                <>
                  {report.rolling3 && (
                    <Bullet>
                      Rolling 3-year CAGR ranged from <strong>{report.rolling3.worst.toFixed(1)}%</strong> to {report.rolling3.best.toFixed(1)}%,
                      {report.rolling3.negativeShare < 0.5
                        ? ' with no negative 3-year window in this sample.'
                        : ` with ${report.rolling3.negativeShare.toFixed(0)}% of windows negative.`}{' '}
                      Position-size so a 30–50% fall would not break the plan.
                    </Bullet>
                  )}
                  {worst1y ? (
                    <Bullet>
                      The weakest 1-year entry zone was <strong>{worst1y.label}</strong>: median {signedPct(worst1y.y1.median)} with{' '}
                      {worst1y.y1.positive.toFixed(0)}% positive across {worst1y.y1.n.toLocaleString('en-IN')} days.
                      “Going down” can keep going — entries during a slide only pay off if you keep buying through it.
                      Step up SIPs in tranches on deeper falls instead of guessing the bottom.
                    </Bullet>
                  ) : (
                    <Bullet>
                      “Going down” can keep going — step up SIPs in tranches on deeper falls instead of guessing the bottom.
                    </Bullet>
                  )}
                </>
              )}
            </ul>
          </div>
        </div>
        <p className="mt-4 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted)]">
          Source: mfapi.in daily NAV history for scheme {schemeCode} — {fundInfo.name} (Direct Plan – Growth), {prettyDate(report.firstIso)} → {prettyDate(report.latestIso)}.
          All analytics are computed in your browser from raw NAVs and cached for 12 hours. Educational analysis of historical data — not investment advice.
        </p>
      </Card>
    </div>
  )
}
