import { TRANSACTIONS, LAST_KNOWN_NAVS, parseBoughtDate } from './transactions.js'

// Your actual MF portfolio is derived from the Dhan orders, so the totals here
// can never drift from the Transactions tab. Values are a snapshot at the
// last-known NAV date (see LAST_KNOWN_NAVS), so any buys after that date are
// excluded here (the Transactions tab values every lot with live NAVs).
const lastNavDmy = Object.values(LAST_KNOWN_NAVS).find((n) => n?.date)?.date || ''
const SNAPSHOT_ISO = /^\d{2}-\d{2}-\d{4}$/.test(lastNavDmy)
  ? `${lastNavDmy.slice(6)}-${lastNavDmy.slice(3, 5)}-${lastNavDmy.slice(0, 2)}`
  : '2026-12-10'
const FUND_KEY = { mosl: 'MOSL', sbi: 'SBIH', nippon: 'NIP', ppf: 'PPF' }

const FUND_META = [
  {
    id: 'mosl',
    code: 147704,
    name: 'Motilal Oswal Large and Midcap Fund',
    short: 'MOSL Large & Midcap',
    category: 'Large & Mid Cap',
    monthly: 3500,
    cagr5y: 21.37,
  },
  {
    id: 'sbi',
    code: 119783,
    name: 'SBI Healthcare Opportunities Fund',
    short: 'SBI Healthcare',
    category: 'Sectoral / Thematic',
    monthly: 1500, // current ₹1,000 + ₹500 added
    cagr5y: 18.61,
  },
  {
    id: 'nippon',
    code: 118763,
    name: 'Nippon India Power & Infra Fund',
    short: 'Nippon Power & Infra',
    category: 'Sectoral',
    monthly: 1000,
    cagr5y: 14.59,
  },
  {
    id: 'ppf',
    code: 122639,
    name: 'Parag Parikh Flexi Cap Fund',
    short: 'Parag Parikh Flexi Cap',
    category: 'Flexi Cap',
    monthly: 4000,
    cagr5y: 18.29,
  },
]

function snapshot(id) {
  const key = FUND_KEY[id]
  const rows = TRANSACTIONS.filter((t) => t[1] === key && parseBoughtDate(t[0]) <= SNAPSHOT_ISO)
  const units = rows.reduce((sum, t) => sum + t[2], 0)
  const invested = rows.reduce((sum, t) => sum + t[4], 0)
  const nav = LAST_KNOWN_NAVS[key].nav
  return { units, invested: Math.round(invested), value: Math.round(units * nav), nav }
}

export const DEFAULT_PORTFOLIO = FUND_META.map((fund) => ({ ...fund, ...snapshot(fund.id) }))

export const MARKET_VALUE = DEFAULT_PORTFOLIO.reduce((sum, f) => sum + f.value, 0)

export function blendedPastRate(funds) {
  const total = funds.reduce((sum, f) => sum + f.value, 0)
  if (!total) return 0
  return funds.reduce((sum, f) => sum + f.value * f.cagr5y, 0) / total
}

export function totalMonthly(funds) {
  return funds.reduce((sum, f) => sum + (Number(f.monthly) || 0), 0)
}
