// Your actual MF portfolio, from the Dhan order report + live mfapi.in NAVs (26-11-2026).
export const DEFAULT_PORTFOLIO = [
  {
    id: 'mosl',
    code: 147704,
    name: 'Motilal Oswal Large and Midcap Fund',
    short: 'MOSL Large & Midcap',
    category: 'Large & Mid Cap',
    monthly: 3500,
    value: 29123,
    invested: 27999,
    cagr5y: 21.37,
    nav: 40.4214,
  },
  {
    id: 'sbi',
    code: 119783,
    name: 'SBI Healthcare Opportunities Fund',
    short: 'SBI Healthcare',
    category: 'Sectoral / Thematic',
    monthly: 1500, // current ₹1,000 + ₹500 added
    value: 26766,
    invested: 23999,
    cagr5y: 18.61,
    nav: 644.9557,
  },
  {
    id: 'nippon',
    code: 118763,
    name: 'Nippon India Power & Infra Fund',
    short: 'Nippon Power & Infra',
    category: 'Sectoral',
    monthly: 1000,
    value: 7894,
    invested: 8000,
    cagr5y: 14.59,
    nav: 400.0963,
  },
  {
    id: 'ppf',
    code: 122639,
    name: 'Parag Parikh Flexi Cap Fund',
    short: 'Parag Parikh Flexi Cap',
    category: 'Flexi Cap',
    monthly: 4000,
    value: 9686,
    invested: 9000,
    cagr5y: 18.29,
    nav: 96.5013,
  },
]

export const MARKET_VALUE = DEFAULT_PORTFOLIO.reduce((sum, f) => sum + f.value, 0)

export function blendedPastRate(funds) {
  const total = funds.reduce((sum, f) => sum + f.value, 0)
  if (!total) return 0
  return funds.reduce((sum, f) => sum + f.value * f.cagr5y, 0) / total
}

export function totalMonthly(funds) {
  return funds.reduce((sum, f) => sum + (Number(f.monthly) || 0), 0)
}
