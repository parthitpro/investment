// XIRR from cashflows: { amount, year } — outflows negative, final value positive.
export function xirr(flows, guess = 0.1) {
  if (!flows || flows.length < 2) return 0
  const npv = (rate) => flows.reduce((sum, f) => sum + f.amount / Math.pow(1 + rate, f.year), 0)

  let lo = -0.9999
  let hi = 10
  let fLo = npv(lo)
  let fHi = npv(hi)

  if (!Number.isFinite(fLo) || !Number.isFinite(fHi)) return guess * 100
  if (fLo * fHi > 0) return guess * 100

  let rate = guess
  for (let i = 0; i < 200; i++) {
    rate = (lo + hi) / 2
    const f = npv(rate)
    if (Math.abs(f) < 1e-7 || (hi - lo) < 1e-12) break
    if (fLo * f <= 0) { hi = rate; fHi = f } else { lo = rate; fLo = f }
  }
  return Number.isFinite(rate) ? rate * 100 : guess * 100
}

export function flowsFromPlan(contributions, finalValue) {
  const flows = contributions.map((c, m) => ({ amount: -c.amount, year: m / 12 }))
  flows.push({ amount: finalValue, year: contributions.length / 12 })
  return flows
}
