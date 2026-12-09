import { xirr, flowsFromPlan } from './xirr.js'

export function monthlyContribution(plan, m) {
  const y = Math.floor(m / 12)
  const stepPct = Number(plan.stepUpPct) || 0
  const stepAmt = Number(plan.stepUpAmount) || 0
  let c = (Number(plan.monthly) + y * stepAmt) * Math.pow(1 + stepPct / 100, y)
  const override = plan.overrides?.[m]
  if (override) {
    c = override.type === 'set' ? Number(override.amount) || 0 : c + (Number(override.amount) || 0)
  }
  return Math.max(0, c)
}

export function monthlyRate(plan, m) {
  const y = Math.floor(m / 12)
  const annual = plan.returnOverrides?.[y] ?? (Number(plan.annualReturn ?? 0) || 0)
  return Math.pow(1 + annual / 100, 1 / 12) - 1
}

export function project(plan, overrides = {}) {
  const p = { ...plan, ...overrides }
  const months = Math.max(0, Math.round((Number(p.years) || 0) * 12))
  let value = 0
  let invested = 0
  const contributions = []
  const series = []
  const years = []

  for (let m = 0; m < months; m++) {
    const base = monthlyContribution(p, m)
    const contribution = m === 0 ? base + (Number(p.oneTime) || 0) : base
    const open = value
    const r = monthlyRate(p, m)
    value = (open + contribution) * (1 + r)
    const profit = value - open - contribution
    invested += contribution
    contributions.push({ amount: contribution })
    series.push({
      month: m + 1,
      year: Math.floor(m / 12) + 1,
      ageYear: p._startAge != null ? p._startAge + Math.floor(m / 12) : null,
      invested,
      value,
      profit: value - invested,
      contribution,
    })

    const y = Math.floor(m / 12)
    if (!years[y]) years[y] = { year: y + 1, opening: open, invested: 0, profit: 0, closing: open, cumulativeProfit: 0 }
    years[y].invested += contribution
    years[y].profit += profit
    years[y].closing = value
    years[y].cumulativeProfit = value - invested
  }

  const final = value
  const profit = final - invested
  const inflation = Number(p.inflation) || 0
  return {
    months,
    invested,
    final,
    profit,
    absoluteReturn: invested > 0 ? (profit / invested) * 100 : 0,
    xirr: xirr(flowsFromPlan(contributions, final)),
    realValue: final / Math.pow(1 + inflation / 100, Math.max(0, Number(p.years) || 0)),
    contributions,
    series,
    years: years.filter(Boolean),
  }
}
