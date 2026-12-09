import { project } from './calculator.js'

export function buildScenarios(plan) {
  const rates = Array.isArray(plan.scenarios) && plan.scenarios.length ? plan.scenarios : [8, 12, 15]
  const labels = ['Conservative', 'Base', 'Aggressive']
  return rates.map((rate, i) => {
    const result = project(plan, { annualReturn: Number(rate) || 0, returnOverrides: {} })
    return {
      rate: Number(rate) || 0,
      label: labels[i] || `Scenario ${i + 1}`,
      final: result.final,
      invested: result.invested,
      profit: result.profit,
      series: result.series,
    }
  })
}
