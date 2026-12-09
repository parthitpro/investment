// Derived analytics over the existing lot matrix. Pure functions, no API calls.
import { xirr } from './xirr.js'
import { monthLabel, SHORT } from './monthlyPnl.js'
import { FUNDS } from './transactions.js'

const FUNDS_KEYS = Object.keys(FUNDS)
const pctOf = (a, b) => (b ? ((a - b) / b) * 100 : 0)
const sum = (arr) => arr.reduce((s, n) => s + n, 0)

function navMap(matrix) {
  const map = {}
  FUNDS_KEYS.forEach((key) => {
    map[key] = {}
    const lot = matrix.lots.find((l) => l.fund === key)
    ;(lot?.series || []).forEach((s) => { map[key][s.month] = s.nav })
  })
  return map
}

function latestNav(matrix) {
  let iso = ''
  matrix.lots.forEach((l) => {
    const d = l.series[l.series.length - 1]?.navIso || ''
    if (d > iso) iso = d
  })
  return iso
}

export function navIndexed(matrix) {
  const navs = navMap(matrix)
  const first = matrix.months[0]
  return matrix.months.map((m) => {
    const row = { month: m, label: monthLabel(m) }
    FUNDS_KEYS.forEach((key) => {
      const base = navs[key][first]
      row[key] = base ? +((navs[key][m] || base) / base * 100).toFixed(2) : null
    })
    return row
  })
}

export function buyVsCurrent(matrix) {
  const navs = navMap(matrix)
  const last = matrix.months[matrix.months.length - 1]
  return matrix.lots.map((l) => {
    const currentNav = navs[l.fund][last] || l.buyNav
    return {
      id: l.id,
      label: `${l.fund} · ${l.date}`,
      fund: l.fund,
      color: l.color,
      buyNav: l.buyNav,
      currentNav,
      movePct: pctOf(currentNav, l.buyNav),
    }
  })
}

export function avgBuyVsCurrent(matrix) {
  const navs = navMap(matrix)
  const last = matrix.months[matrix.months.length - 1]
  return FUNDS_KEYS.map((key) => {
    const lots = matrix.lots.filter((l) => l.fund === key)
    const units = sum(lots.map((l) => l.units))
    const amount = sum(lots.map((l) => l.amount))
    const avgBuy = units ? amount / units : 0
    const current = navs[key][last] || 0
    return {
      key,
      name: SHORT[key],
      color: FUNDS[key].color,
      units,
      amount,
      avgBuy,
      current,
      movePct: pctOf(current, avgBuy),
    }
  })
}

export function unitsByMonth(matrix) {
  return matrix.months.map((m) => {
    const row = { month: m, label: monthLabel(m) }
    FUNDS_KEYS.forEach((key) => {
      row[key] = +sum(matrix.lots
        .filter((l) => l.fund === key && l.buyMonth <= m)
        .map((l) => l.units)).toFixed(2)
    })
    return row
  })
}

export function investedVsValue(matrix) {
  return matrix.months.map((m) => {
    const active = matrix.lots.filter((l) => l.buyMonth <= m)
    return {
      month: m,
      label: monthLabel(m),
      invested: sum(active.map((l) => l.amount)),
      value: sum(active.map((l) => l.series.find((s) => s.month === m)?.value || 0)),
    }
  })
}

export function drawdowns(matrix) {
  const navs = navMap(matrix)
  const result = FUNDS_KEYS.map((key) => {
    let peak = 0
    let maxDD = 0
    let from = ''
    let to = ''
    let peakMonth = ''
    matrix.months.forEach((m) => {
      const nav = navs[key][m]
      if (!nav) return
      if (nav > peak) { peak = nav; peakMonth = m }
      const dd = peak ? (nav - peak) / peak * 100 : 0
      if (dd < maxDD) { maxDD = dd; from = peakMonth; to = m }
    })
    return { key, name: SHORT[key], color: FUNDS[key].color, maxDD: +maxDD.toFixed(2), from, to }
  })
  const series = investedVsValue(matrix)
  let peak = 0
  let portfolioDD = 0
  series.forEach((row) => {
    if (row.value > peak) peak = row.value
    const dd = peak ? (row.value - peak) / peak * 100 : 0
    if (dd < portfolioDD) portfolioDD = dd
  })
  return { funds: result, portfolio: +portfolioDD.toFixed(2) }
}

export function rollingReturns(matrix, window = 2) {
  const navs = navMap(matrix)
  return matrix.months.map((m, i) => {
    const row = { month: m, label: monthLabel(m) }
    const prev = matrix.months[i - window]
    FUNDS_KEYS.forEach((key) => {
      const a = navs[key][prev]
      const b = navs[key][m]
      row[key] = a && b ? +pctOf(b, a).toFixed(2) : null
    })
    return row
  }).filter((r) => FUNDS_KEYS.some((k) => r[k] !== null))
}

export function gainDistribution(matrix) {
  const buckets = [
    { label: '> 20%', min: 20, max: Infinity },
    { label: '10–20%', min: 10, max: 20 },
    { label: '5–10%', min: 5, max: 10 },
    { label: '0–5%', min: 0, max: 5 },
    { label: '−5–0%', min: -5, max: 0 },
    { label: '< −5%', min: -Infinity, max: -5 },
  ]
  return buckets.map((b) => ({
    label: b.label,
    count: matrix.lots.filter((l) => {
      const p = l.gainPct
      return p >= b.min && (b.max === Infinity ? true : p < b.max)
    }).length,
  }))
}

export function profitContribution(matrix) {
  const byFund = FUNDS_KEYS.map((key) => ({
    label: SHORT[key],
    name: SHORT[key],
    color: FUNDS[key].color,
    value: sum(matrix.lots.filter((l) => l.fund === key).map((l) => l.gain)),
  }))
  const byMonth = matrix.months.map((m) => ({
    label: monthLabel(m),
    month: m,
    value: sum(matrix.lots
      .filter((l) => l.buyMonth <= m)
      .map((l) => l.series.find((s) => s.month === m)?.gain || 0)),
  }))
  return { byFund, byMonth }
}

export function leaderboard(matrix) {
  const navDate = latestNav(matrix)
  const end = navDate ? new Date(`${navDate}T00:00:00`) : new Date()
  return [...matrix.lots].sort((a, b) => b.gain - a.gain).map((l) => ({
    id: l.id,
    label: `${l.fund} · ${l.date}`,
    fund: l.fund,
    color: l.color,
    gain: l.gain,
    gainPct: l.gainPct,
    amount: l.amount,
    holdingMonths: Math.max(1, Math.round((end - new Date(`${l.isoDate}T00:00:00`)) / 86400000 / 30)),
  }))
}

export function xirrByLot(matrix) {
  const navDate = latestNav(matrix)
  const end = navDate ? new Date(`${navDate}T00:00:00`) : new Date()
  const start = end.getTime()
  const result = {}
  matrix.lots.forEach((l) => {
    const years = (new Date(`${l.isoDate}T00:00:00`).getTime() - start) / (365.25 * 86400000)
    const last = l.series[l.series.length - 1]
    result[l.id] = xirr([
      { amount: -l.amount, year: years },
      { amount: last?.value || l.amount, year: 0 },
    ])
  })
  const flows = matrix.lots.map((l) => ({
    amount: -l.amount,
    year: (new Date(`${l.isoDate}T00:00:00`).getTime() - start) / (365.25 * 86400000),
  }))
  flows.push({ amount: sum(matrix.lots.map((l) => l.series[l.series.length - 1]?.value || 0)), year: 0 })
  return { byLot: result, overall: xirr(flows) }
}

export function ltcgEstimate(matrix) {
  const navDate = latestNav(matrix)
  const cutoff = new Date(`${navDate || new Date().toISOString().slice(0, 10)}T00:00:00`)
  cutoff.setFullYear(cutoff.getFullYear() - 1)
  const cutIso = cutoff.toISOString().slice(0, 10)
  const eligible = matrix.lots.filter((l) => l.isoDate <= cutIso && l.gain > 0)
  const longTermGain = sum(eligible.map((l) => l.gain))
  const exempt = Math.min(125000, longTermGain)
  const taxable = Math.max(0, longTermGain - exempt)
  return { eligible: eligible.length, longTermGain, exempt, taxable, tax: taxable * 0.125, cutIso }
}

export function breakEven(matrix) {
  return FUNDS_KEYS.map((key) => {
    const lots = matrix.lots.filter((l) => l.fund === key)
    const units = sum(lots.map((l) => l.units))
    const amount = sum(lots.map((l) => l.amount))
    const navs = navMap(matrix)
    const last = matrix.months[matrix.months.length - 1]
    const current = navs[key][last] || 0
    return {
      key,
      name: SHORT[key],
      color: FUNDS[key].color,
      breakEvenNav: units ? amount / units : 0,
      currentNav: current,
      gapPct: pctOf(current, units ? amount / units : 0),
    }
  })
}

export function sipConsistency(matrix) {
  const months = matrix.months
  const bought = new Set(matrix.lots.map((l) => l.buyMonth))
  const missing = months.filter((m) => !bought.has(m))
  return { expected: months.length, actual: bought.size, missing: missing.map(monthLabel) }
}

export function allocationDrift(matrix) {
  const total = sum(matrix.lots.map((l) => l.series[l.series.length - 1]?.value || 0))
  const valueOf = (keys) => sum(matrix.lots.filter((l) => keys.includes(l.fund)).map((l) => l.series[l.series.length - 1]?.value || 0))
  const core = valueOf(['MOSL', 'PPF'])
  const sector = valueOf(['SBIH', 'NIP'])
  return {
    total,
    corePct: total ? core / total * 100 : 0,
    sectorPct: total ? sector / total * 100 : 0,
    targetCore: 60,
    targetSector: 40,
  }
}
