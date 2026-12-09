// Client-side ML models for daily Mutual Fund NAV prediction.
const SERIES_CACHE_PREFIX = 'wealthpath:mlnav:'
const TTL = 6 * 60 * 60 * 1000

function dmyToIso(dmy) {
  const m = String(dmy || '').match(/^(\d{2})-(\d{2})-(\d{4})$/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : ''
}

export async function fetchNavSeries(code) {
  const key = `${SERIES_CACHE_PREFIX}${code}`
  try {
    const cached = JSON.parse(localStorage.getItem(key) || 'null')
    if (cached && Date.now() - cached.time < TTL && Array.isArray(cached.data) && cached.data.length > 0) {
      return cached.data
    }
  } catch { /* ignore */ }

  let r
  try {
    r = await fetch(`https://api.mfapi.in/mf/${code}`)
  } catch {
    r = await fetch(`/mfapi/mf/${code}`)
  }
  if (!r.ok) throw new Error(`Failed to fetch NAVs for ${code}`)
  const j = await r.json()
  const rows = (j.data || [])
    .map((d) => ({ iso: dmyToIso(d.date), nav: Number(d.nav) }))
    .filter((d) => d.iso && Number.isFinite(d.nav) && d.nav > 0)
    .sort((a, b) => a.iso.localeCompare(b.iso))

  // Keep last ~3 years (~750 trading days) for fast, relevant ML fitting
  const trimmed = rows.slice(-750)
  try {
    localStorage.setItem(key, JSON.stringify({ time: Date.now(), data: trimmed }))
  } catch { /* ignore */ }
  return trimmed
}

function computeR2(actual, predicted) {
  const mean = actual.reduce((s, v) => s + v, 0) / actual.length
  let ssTot = 0
  let ssRes = 0
  for (let i = 0; i < actual.length; i++) {
    ssTot += (actual[i] - mean) ** 2
    ssRes += (actual[i] - predicted[i]) ** 2
  }
  return ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0
}

// 1. Log-Linear Regression (OLS on log(NAV) vs time)
export function fitLinearRegression(points, horizonDays) {
  const n = points.length
  const y = points.map((p) => Math.log(p.nav))
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0
  for (let i = 0; i < n; i++) {
    sumX += i
    sumY += y[i]
    sumXY += i * y[i]
    sumXX += i * i
  }
  const denom = n * sumXX - sumX * sumX
  const slope = denom ? (n * sumXY - sumX * sumY) / denom : 0
  const intercept = (sumY - slope * sumX) / n

  const fitted = points.map((_, i) => Math.exp(intercept + slope * i))
  const r2 = computeR2(points.map((p) => p.nav), fitted)
  const future = []
  for (let d = 1; d <= horizonDays; d++) {
    future.push(Math.exp(intercept + slope * (n - 1 + d)))
  }
  return { fitted, future, r2 }
}

// 2. Polynomial Regression (Degree 2) on normalized t in [0, 1]
export function fitPolyRegression(points, horizonDays) {
  const n = points.length
  const t = points.map((_, i) => i / Math.max(1, n - 1))
  const y = points.map((p) => p.nav)

  // Normal equations for a0 + a1*t + a2*t^2
  let s0 = n, s1 = 0, s2 = 0, s3 = 0, s4 = 0
  let b0 = 0, b1 = 0, b2 = 0
  for (let i = 0; i < n; i++) {
    const ti = t[i], t2 = ti * ti, yi = y[i]
    s1 += ti; s2 += t2; s3 += t2 * ti; s4 += t2 * t2
    b0 += yi; b1 += ti * yi; b2 += t2 * yi
  }
  const A = [
    [s0, s1, s2, b0],
    [s1, s2, s3, b1],
    [s2, s3, s4, b2],
  ]
  for (let col = 0; col < 3; col++) {
    let pivot = col
    for (let row = col + 1; row < 3; row++) {
      if (Math.abs(A[row][col]) > Math.abs(A[pivot][col])) pivot = row
    }
    ;[A[col], A[pivot]] = [A[pivot], A[col]]
    const div = A[col][col] || 1e-12
    for (let j = col; j < 4; j++) A[col][j] /= div
    for (let row = 0; row < 3; row++) {
      if (row === col) continue
      const factor = A[row][col]
      for (let j = col; j < 4; j++) A[row][j] -= factor * A[col][j]
    }
  }
  const [a0, a1, a2] = [A[0][3], A[1][3], A[2][3]]
  const evalPoly = (tv) => Math.max(0.01, a0 + a1 * tv + a2 * tv * tv)

  const fitted = t.map(evalPoly)
  const r2 = computeR2(y, fitted)
  const step = 1 / Math.max(1, n - 1)
  const future = []
  for (let d = 1; d <= horizonDays; d++) {
    future.push(evalPoly(1 + d * step))
  }
  return { fitted, future, r2 }
}

// 3. Holt's Linear Trend (Double Exponential Smoothing)
export function fitHoltTrend(points, horizonDays, alpha = 0.15, beta = 0.05) {
  const n = points.length
  let level = points[0].nav
  let trend = n > 1 ? points[1].nav - points[0].nav : 0
  const fitted = [level]
  for (let i = 1; i < n; i++) {
    const val = points[i].nav
    const prevLevel = level
    level = alpha * val + (1 - alpha) * (level + trend)
    trend = beta * (level - prevLevel) + (1 - beta) * trend
    fitted.push(level)
  }
  const r2 = computeR2(points.map((p) => p.nav), fitted)
  const future = []
  for (let d = 1; d <= horizonDays; d++) {
    future.push(Math.max(0.01, level + d * trend))
  }
  return { fitted, future, r2 }
}

export const ML_MODELS = {
  linear: { name: 'Linear Regression (Log-OLS)', fn: fitLinearRegression },
  poly: { name: 'Polynomial Regression (Deg 2)', fn: fitPolyRegression },
  holt: { name: "Holt's Exponential Trend", fn: fitHoltTrend },
}

export function addDaysIso(iso, days) {
  const ms = Date.parse(iso) + days * 86400000
  return new Date(ms).toISOString().slice(0, 10)
}
