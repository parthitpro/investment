import { project } from './calculator.js'
import { monthlyContribution, monthlyRate } from './calculator.js'

// Month-by-month projection with investing phases. Uses the exact same monthly rate as project().
export function projectWithPhases(plan, options = {}) {
  const {
    delayYears = 0,
    investYears = 10,
    pauseYears = 14,
    resumeAfter = null,
    resumeMonthly = null,
    withdrawalYear = null,
    withdrawalAmount = 0,
    windfallYear = null,
    windfallAmount = 0,
    switchYear = null,
    switchToReturn = null,
    stepUpHolidayFrom = null,
    stepUpHolidayTo = null,
  } = options

  const totalMonths = Math.max(0, Math.round((Number(plan.years) || 0) * 12))
  const delayMonths = Math.max(0, Math.round(delayYears * 12))
  const investEnd = delayMonths + Math.round(investYears * 12)
  const resumeStart = resumeAfter === null ? Infinity : investEnd + Math.round(resumeAfter * 12)
  const switchMonth = switchYear === null ? Infinity : Math.round(switchYear * 12)

  let value = Number(plan.oneTime) || 0
  let invested = value
  const series = []

  for (let m = 0; m < totalMonths; m++) {
    const year = m / 12
    const activeMonth = Math.max(0, m - delayMonths)
    const isInvesting = m >= delayMonths && m < investEnd
    const isResumed = m >= resumeStart
    const phase = m < delayMonths ? 'delay' : isInvesting ? 'invest' : isResumed ? 'resume' : 'pause'

    const inHoliday = stepUpHolidayFrom !== null && stepUpHolidayTo !== null && year >= stepUpHolidayFrom && year < stepUpHolidayTo
    const effPlan = {
      ...plan,
      stepUpPct: inHoliday ? 0 : plan.stepUpPct,
      monthly: isResumed && resumeMonthly !== null ? resumeMonthly : plan.monthly,
    }

    let contribution = (isInvesting || isResumed) ? monthlyContribution(effPlan, activeMonth) : 0

    if (windfallYear !== null && m === Math.round(windfallYear * 12)) contribution += windfallAmount
    if (windfallYear !== null && m === Math.round(windfallYear * 12)) invested += windfallAmount

    if (withdrawalYear !== null && m === Math.round(withdrawalYear * 12) && withdrawalAmount > 0) {
      const w = Math.min(withdrawalAmount, value)
      value -= w
      invested = Math.max(0, invested - w)
    }

    const annual = m >= switchMonth && switchToReturn !== null ? switchToReturn : (plan.returnOverrides?.[Math.floor(year)] ?? plan.annualReturn)
    const r = Math.pow(1 + annual / 100, 1 / 12) - 1
    value = (value + contribution) * (1 + r)
    invested += contribution

    series.push({
      month: m + 1,
      year: Math.floor(year) + 1,
      phase,
      invested: Math.round(invested),
      value: Math.round(value),
      contribution: Math.round(contribution),
    })
  }

  const final = value
  return {
    series,
    final,
    invested,
    profit: final - invested,
    months: totalMonths,
    pauseGrowth: final - (series.find((s) => s.phase === 'pause')?.value || final),
  }
}

export function continuousBaseline(plan) {
  return project(plan)
}

// Systematic withdrawal phase: SIP stops at startYear, then monthly withdrawals begin.
export function projectWithSWP(plan, { startYear = 24, monthlyWithdrawal = 50000 } = {}) {
  const months = Math.max(0, Math.round((Number(plan.years) || 0) * 12))
  const startMonth = Math.round(startYear * 12)
  let value = Number(plan.oneTime) || 0
  let invested = value
  let lastsMonths = months
  const series = []

  for (let m = 0; m < months; m++) {
    const contribution = m < startMonth ? monthlyContribution(plan, m) : 0
    const withdrawal = m >= startMonth && value > 0 ? Math.min(monthlyWithdrawal, value) : 0
    value = value - withdrawal + contribution
    invested += contribution - withdrawal
    value = value * (1 + monthlyRate(plan, m))
    if (m >= startMonth && value <= 0 && lastsMonths === months) lastsMonths = m
    series.push({
      month: m + 1,
      year: Math.floor(m / 12) + 1,
      phase: m < startMonth ? 'invest' : 'withdraw',
      value: Math.max(0, Math.round(value)),
      contribution: Math.round(contribution),
      withdrawal: Math.round(withdrawal),
    })
  }
  return { series, final: Math.max(0, value), invested: Math.max(0, invested), lastsMonths }
}

// User-defined cycles: invest / pause / restart with manual monthly amounts.
export function projectWithCycles(plan, phases = []) {
  const months = Math.max(0, Math.round((Number(plan.years) || 0) * 12))
  const schedule = new Array(months).fill(null)
  phases.forEach((ph, i) => {
    const from = Math.max(0, Math.round(Number(ph.from) * 12))
    const to = Math.min(months, Math.round(Number(ph.to) * 12))
    for (let m = from; m < to; m++) {
      schedule[m] = { type: ph.type, monthly: Number(ph.monthly) || 0, index: i, label: ph.label || (ph.type === 'invest' ? 'Invest' : 'Pause') }
    }
  })

  let value = Number(plan.oneTime) || 0
  let invested = value
  const series = []
  for (let m = 0; m < months; m++) {
    const ph = schedule[m] || { type: 'pause', monthly: 0, index: -1, label: 'Gap' }
    const contribution = ph.type === 'invest' ? ph.monthly : 0
    const r = monthlyRate(plan, m)
    value = (value + contribution) * (1 + r)
    invested += contribution
    series.push({
      month: m + 1,
      year: Math.floor(m / 12) + 1,
      phase: ph.label,
      phaseIndex: ph.index,
      value: Math.round(value),
      invested: Math.round(invested),
      contribution: Math.round(contribution),
    })
  }
  return { series, final: value, invested, profit: value - invested }
}

export function lumpSumVsSip(plan, lumpSum) {
  return {
    lump: project({ ...plan, monthly: 0, oneTime: lumpSum }),
    sip: project(plan),
  }
}
