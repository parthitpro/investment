import { project } from './calculator.js'
import { solveRequiredMonthly, solveYearsForTarget } from './goalSolver.js'
import { rupees, ageAt } from './format.js'

export function buildInsights(plan, result) {
  const lines = []
  const years = Number(plan.years) || 0
  const endAge = ageAt(plan.dob, years)

  const flat = project(plan, { stepUpPct: 0, stepUpAmount: 0 })
  const stepGain = result.final - flat.final
  if (Math.abs(stepGain) > 1) {
    lines.push(`Your step-up adds ${rupees(stepGain, { compact: true })} by age ${endAge} versus a flat SIP.`)
  }

  // Uses the exact same project() engine (monthly compounding, step-ups, overrides,
  // per-year return overrides) as the dashboard — only the base monthly SIP changes.
  const extra = project(plan, { monthly: (Number(plan.monthly) || 0) + 1000 })
  const extraGain = extra.final - result.final
  if (extraGain > 1) {
    lines.push(`Adding ₹1,000/month would add ${rupees(extraGain, { compact: true })} to your final corpus.`)
  }

  if (plan.mode === 'goal') {
    const required = solveRequiredMonthly(plan)
    const fasterYears = solveYearsForTarget({ ...plan, monthly: required + 1000 }, plan.goalTarget)
    if (fasterYears && years > fasterYears) {
      lines.push(`Adding ₹1,000/month reaches your goal about ${years - fasterYears} year(s) sooner.`)
    }
    lines.push(`You need about ${rupees(required)}/month to hit ${rupees(plan.goalTarget, { compact: true })} by age ${endAge}.`)
  }

  if ((Number(plan.inflation) || 0) > 0) {
    lines.push(`At ${plan.inflation}% inflation, ${rupees(result.final, { compact: true })} is worth about ${rupees(result.realValue, { compact: true })} in today's money.`)
  }

  lines.push('Markets are uncertain — these are scenarios, not promises.')
  return lines
}
