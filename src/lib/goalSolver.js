import { project } from './calculator.js'

// Finds the base monthly SIP needed to reach the target in the given horizon.
export function solveRequiredMonthly(plan, target = plan.goalTarget) {
  const goal = Number(target) || 0
  if (goal <= 0) return 0
  let lo = 0
  let hi = Math.max(1000, goal / (Math.max(1, Number(plan.years) || 1) * 12))
  let guard = 0
  while (project(plan, { monthly: hi }).final < goal && guard < 60) { hi *= 2; guard++ }

  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2
    if (project(plan, { monthly: mid }).final >= goal) hi = mid
    else lo = mid
  }
  return hi
}

export function solveYearsForTarget(plan, target, maxYears = 60) {
  const goal = Number(target) || 0
  for (let y = 1; y <= maxYears; y++) {
    if (project(plan, { years: y }).final >= goal) return y
  }
  return null
}
