import { fetchScheme } from './mfApi.js'

// Deterministic RNG so the same inputs always give the same simulation.
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

// Real monthly NAV returns from the fund's own history (last `months` months).
export function monthlyReturnsFromScheme(scheme, months = 60) {
  const byMonth = {}
  for (const row of scheme.data || []) {
    if (!row.dateISO || !Number.isFinite(row.nav)) continue
    byMonth[row.dateISO.slice(0, 7)] = row.nav
  }
  const navs = Object.keys(byMonth).sort().slice(-months - 1).map((k) => byMonth[k])
  const returns = []
  for (let i = 1; i < navs.length; i++) returns.push(navs[i] / navs[i - 1] - 1)
  return returns
}

function percentile(sorted, p) {
  if (!sorted.length) return 0
  const idx = (sorted.length - 1) * p
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  if (lo === hi) return sorted[lo]
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)
}

// Bootstrap Monte Carlo: resample real monthly returns, apply the user's SIP pattern.
export function bootstrapForecast({ returns, currentValue, monthly, years, sims = 1000, target = 0, seed = 1 }) {
  if (!returns.length) return null
  const rand = seeded(seed)
  const months = Math.max(1, Math.round(years * 12))
  const tracks = []
  const finals = []
  let worstDrawdown = 0

  for (let s = 0; s < sims; s++) {
    let value = currentValue
    let peak = value
    let dd = 0
    const track = [value]
    for (let m = 0; m < months; m++) {
      const r = returns[Math.floor(rand() * returns.length)]
      value = (value + monthly) * (1 + r)
      peak = Math.max(peak, value)
      dd = Math.min(dd, (value - peak) / peak * 100)
      track.push(value)
    }
    tracks.push(track)
    finals.push(value)
    worstDrawdown = Math.min(worstDrawdown, dd)
  }

  const bands = Array.from({ length: months + 1 }, (_, m) => {
    const col = tracks.map((t) => t[m]).sort((a, b) => a - b)
    const p10 = percentile(col, 0.1)
    const p25 = percentile(col, 0.25)
    const p50 = percentile(col, 0.5)
    const p75 = percentile(col, 0.75)
    const p90 = percentile(col, 0.9)
    return { month: m, band: [p10, p90], inner: [p25, p75], p10, p25, p50, p75, p90 }
  })

  const sortedFinals = [...finals].sort((a, b) => a - b)
  return {
    bands,
    months,
    finals,
    median: percentile(sortedFinals, 0.5),
    low: percentile(sortedFinals, 0.1),
    high: percentile(sortedFinals, 0.9),
    probability: target > 0 ? finals.filter((v) => v >= target).length / finals.length * 100 : 0,
    worstDrawdown,
    sims,
  }
}

export async function loadScheme(code) {
  return await fetchScheme(code)
}
