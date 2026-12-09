import { addMonthsISO, diffMonths, fromISO } from './format.js'
import { xirr } from './xirr.js'

function navOnOrBefore(rows, iso) {
  let lo = 0
  let hi = rows.length - 1
  let answer = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (rows[mid].dateISO <= iso) { answer = mid; lo = mid + 1 } else hi = mid - 1
  }
  return rows[answer]
}

export function backtest({ data, startDate, monthly, oneTime = 0, stepUpPct = 0, stepUpAmount = 0 }) {
  const rows = [...(data || [])].sort((a, b) => a.dateISO.localeCompare(b.dateISO))
  if (rows.length < 2 || !startDate) return null

  const endDate = rows[rows.length - 1].dateISO
  const months = diffMonths(startDate, endDate)
  if (months < 1) return null

  let units = 0
  let invested = 0
  let peak = 0
  let maxDrawdown = 0
  let bestMonth = 0
  let worstMonth = 0
  const flows = []
  const series = []
  let previousNav = 0

  for (let m = 0; m <= months; m++) {
    const dateISO = addMonthsISO(startDate, m)
    const navRow = navOnOrBefore(rows, dateISO)
    const y = Math.floor(m / 12)
    const contribution = ((Number(monthly) || 0) + y * (Number(stepUpAmount) || 0)) *
      Math.pow(1 + (Number(stepUpPct) || 0) / 100, y)
    const amount = m === 0 ? contribution + (Number(oneTime) || 0) : contribution

    units += amount / navRow.nav
    invested += amount
    flows.push({ amount: -amount, year: m / 12 })

    // Mark to this month's NAV — not the terminal NAV — so drawdown and rolling returns are real.
    const value = units * navRow.nav
    peak = Math.max(peak, value)
    const drawdown = peak > 0 ? (value - peak) / peak * 100 : 0
    maxDrawdown = Math.min(maxDrawdown, drawdown)

    if (m > 0 && previousNav > 0) {
      const marketChange = (navRow.nav / previousNav - 1) * 100
      bestMonth = Math.max(bestMonth, marketChange)
      worstMonth = Math.min(worstMonth, marketChange)
    }
    previousNav = navRow.nav
    series.push({ month: m, date: dateISO, invested, value, nav: navRow.nav, drawdown })
  }

  const final = units * rows[rows.length - 1].nav
  flows.push({ amount: final, year: months / 12 })
  const years = months / 12
  const firstNav = navOnOrBefore(rows, startDate).nav
  const lumpSumInvested = invested
  const lumpFinal = (lumpSumInvested / firstNav) * rows[rows.length - 1].nav

  const rolling = []
  for (const window of [12, 36, 60]) {
    for (let i = window; i < series.length; i++) {
      const before = series[i - window].nav
      if (before > 0) {
        rolling.push({
          date: series[i].date,
          window: `${window / 12}y`,
          return: (Math.pow(series[i].nav / before, 12 / window) - 1) * 100,
        })
      }
    }
  }

  return {
    startDate,
    endDate,
    months,
    years,
    invested,
    final,
    profit: final - invested,
    absoluteReturn: invested > 0 ? (final - invested) / invested * 100 : 0,
    xirr: xirr(flows),
    cagr: invested > 0 && years > 0 ? (Math.pow(final / invested, 1 / years) - 1) * 100 : 0,
    maxDrawdown,
    bestMonth,
    worstMonth,
    lumpFinal,
    lumpProfit: lumpFinal - lumpSumInvested,
    series,
    rolling,
  }
}
