// Drawdown, recovery and "buy the dip" analytics for a daily NAV series.
// Pure functions: feed [{ iso: 'YYYY-MM-DD', nav: Number }] in any order.
import { xirr } from './xirr.js'

const DAY = 86400000
const YEAR = 365.25 * DAY
const ms = (iso) => Date.parse(`${iso}T00:00:00Z`)
const daysBetween = (a, b) => Math.round((ms(b) - ms(a)) / DAY)

const addYearsIso = (iso, years) => {
  const [y, m, d] = iso.split('-')
  return `${Number(y) + years}-${m}-${d}`
}

const addMonthsIso = (iso, months) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + months, d)).toISOString().slice(0, 10)
}

const indexOnOrAfter = (rows, iso) => {
  let lo = 0
  let hi = rows.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (rows[mid].iso >= iso) { ans = mid; hi = mid - 1 } else lo = mid + 1
  }
  return ans
}

const summary = (values) => {
  if (!values.length) return { n: 0, median: null, avg: null, positive: null }
  const sorted = [...values].sort((a, b) => a - b)
  return {
    n: values.length,
    median: sorted[Math.floor(sorted.length / 2)],
    avg: values.reduce((s, v) => s + v, 0) / values.length,
    positive: (values.filter((v) => v > 0).length / values.length) * 100,
  }
}

function rollingStats(rows, years) {
  const values = []
  for (const r of rows) {
    const idx = indexOnOrAfter(rows, addYearsIso(r.iso, years))
    if (idx < 0) continue
    values.push((Math.pow(rows[idx].nav / r.nav, 1 / years) - 1) * 100)
  }
  if (!values.length) return null
  values.sort((a, b) => a - b)
  return {
    years,
    n: values.length,
    median: values[Math.floor(values.length / 2)],
    worst: values[0],
    best: values[values.length - 1],
    negativeShare: (values.filter((v) => v < 0).length / values.length) * 100,
  }
}

function simulateSip(rows, startIso, maxMonths, monthly) {
  const lastIso = rows[rows.length - 1].iso
  const limitIso = addMonthsIso(startIso, maxMonths)
  const endIso = limitIso < lastIso ? limitIso : lastIso
  const startMs = ms(startIso)
  let units = 0
  let invested = 0
  let months = 0
  const flows = []

  for (let m = 0; m < maxMonths; m++) {
    const buyIso = addMonthsIso(startIso, m)
    if (buyIso > endIso) break
    const row = rows.find((r) => r.iso >= buyIso)
    if (!row || row.iso > endIso) break
    units += monthly / row.nav
    invested += monthly
    months += 1
    flows.push({ amount: -monthly, year: (ms(row.iso) - startMs) / YEAR })
  }

  let endRow = rows[rows.length - 1]
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].iso <= endIso) { endRow = rows[i]; break }
  }
  const value = units * endRow.nav
  flows.push({ amount: value, year: (ms(endRow.iso) - startMs) / YEAR })

  return {
    startIso,
    endIso: endRow.iso,
    months,
    years: (ms(endRow.iso) - startMs) / YEAR,
    invested,
    value,
    xirr: xirr(flows),
  }
}

const BUCKETS = [
  { label: '0 to -5%', lo: -5, hi: 0.0001 },
  { label: '-5 to -10%', lo: -10, hi: -5 },
  { label: '-10 to -15%', lo: -15, hi: -10 },
  { label: '-15 to -20%', lo: -20, hi: -15 },
  { label: '-20 to -30%', lo: -30, hi: -20 },
  { label: 'Below -30%', lo: -1000, hi: -30 },
]

export function analyzeFund(input) {
  let rows = (input || [])
    .filter((r) => r && /^\d{4}-\d{2}-\d{2}$/.test(r.iso) && Number.isFinite(r.nav) && r.nav > 0)
    .map((r) => ({ iso: r.iso, nav: r.nav }))
    .sort((a, b) => a.iso.localeCompare(b.iso))
  if (rows.length < 60) return null

  // Drop isolated one-day NAV spikes that revert the next day (bad feed ticks,
  // e.g. Quant Large & Mid Cap's 27 May 2015 jump 25.11 → 42.65 → 25.05).
  const cleaned = []
  for (let i = 0; i < rows.length; i++) {
    const prev = rows[i - 1]
    const cur = rows[i]
    const next = rows[i + 1]
    const spike = prev && next
      && cur.nav > prev.nav * 1.25 && cur.nav > next.nav * 1.25
      && prev.nav / next.nav > 0.8 && prev.nav / next.nav < 1.25
    if (!spike) cleaned.push(cur)
  }
  if (cleaned.length >= 60) rows = cleaned

  const n = rows.length
  const first = rows[0]
  const latest = rows[n - 1]

  // Running all-time high and drawdown from it for every day.
  let ath = rows[0]
  const ddByRow = new Array(n)
  for (let i = 0; i < n; i++) {
    if (rows[i].nav > ath.nav) ath = rows[i]
    ddByRow[i] = (rows[i].nav / ath.nav - 1) * 100
  }
  const ddFromAth = ddByRow[n - 1]

  // Last 52 weeks.
  const yearAgoIso = new Date(ms(latest.iso) - 365 * DAY).toISOString().slice(0, 10)
  const lastYear = rows.filter((r) => r.iso >= yearAgoIso)
  let hi52 = lastYear[0]
  let lo52 = lastYear[0]
  for (const r of lastYear) {
    if (r.nav > hi52.nav) hi52 = r
    if (r.nav < lo52.nav) lo52 = r
  }
  const return1y = (latest.nav / lastYear[0].nav - 1) * 100

  // Month-end samples keep the charts light.
  const navMonthly = []
  const ddMonthly = []
  let lastKey = ''
  for (let i = 0; i < n; i++) {
    const key = rows[i].iso.slice(0, 7)
    if (key !== lastKey) {
      if (i > 0) {
        navMonthly.push({ iso: rows[i - 1].iso, nav: rows[i - 1].nav })
        ddMonthly.push({ iso: rows[i - 1].iso, dd: Number(ddByRow[i - 1].toFixed(2)) })
      }
      lastKey = key
    }
  }
  navMonthly.push({ iso: latest.iso, nav: latest.nav })
  ddMonthly.push({ iso: latest.iso, dd: Number(ddFromAth.toFixed(2)) })

  // Every peak -> trough -> recovery cycle.
  const episodes = []
  let peak = { ...rows[0] }
  let inDd = false
  let trough = null
  for (let i = 0; i < n; i++) {
    const r = rows[i]
    if (r.nav >= peak.nav) {
      if (inDd) {
        episodes.push({
          peak: peak.iso,
          peakNav: peak.nav,
          trough: trough.iso,
          troughNav: trough.nav,
          depth: (trough.nav / peak.nav - 1) * 100,
          downDays: daysBetween(peak.iso, trough.iso),
          recovery: r.iso,
          recoveryDays: daysBetween(peak.iso, r.iso),
          recoverFromLowDays: daysBetween(trough.iso, r.iso),
          gainFromLow: (r.nav / trough.nav - 1) * 100,
        })
        inDd = false
      }
      peak = { ...r }
    } else {
      if (!inDd) { inDd = true; trough = { ...r } }
      else if (r.nav < trough.nav) trough = { ...r }
    }
  }
  if (inDd) {
    episodes.push({
      peak: peak.iso,
      peakNav: peak.nav,
      trough: trough.iso,
      troughNav: trough.nav,
      depth: (trough.nav / peak.nav - 1) * 100,
      downDays: daysBetween(peak.iso, trough.iso),
      recovery: null,
      recoveryDays: null,
      recoverFromLowDays: null,
      gainFromLow: null,
      gainFromLowToDate: (latest.nav / trough.nav - 1) * 100,
      offPeakNow: (latest.nav / peak.nav - 1) * 100,
    })
  }
  const majorDrawdowns = episodes.filter((e) => e.depth <= -8).sort((a, b) => a.depth - b.depth)
  const currentEpisode = episodes.find((e) => !e.recovery) || null

  // How often falls happen and how long recovery takes, in days.
  const recoveredDowndowns = majorDrawdowns.filter((e) => e.recovery)
  const avgOf = (vals) => (vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null)
  const medianOf = (vals) => {
    if (!vals.length) return null
    const s = [...vals].sort((a, b) => a - b)
    const mid = s.length >> 1
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
  }
  const drawdownSummary = {
    total: majorDrawdowns.length,
    count20: majorDrawdowns.filter((e) => e.depth <= -20).length,
    count30: majorDrawdowns.filter((e) => e.depth <= -30).length,
    recovered: recoveredDowndowns.length,
    ongoing: majorDrawdowns.length - recoveredDowndowns.length,
    avgDownDays: avgOf(majorDrawdowns.map((e) => e.downDays)),
    medianDownDays: medianOf(majorDrawdowns.map((e) => e.downDays)),
    avgFromLowDays: avgOf(recoveredDowndowns.map((e) => e.recoverFromLowDays)),
    medianFromLowDays: medianOf(recoveredDowndowns.map((e) => e.recoverFromLowDays)),
    avgFromPeakDays: avgOf(recoveredDowndowns.map((e) => e.recoveryDays)),
    medianFromPeakDays: medianOf(recoveredDowndowns.map((e) => e.recoveryDays)),
  }

  // Calendar-year returns.
  const calendarReturns = []
  const firstYear = Number(first.iso.slice(0, 4))
  const lastYearNum = Number(latest.iso.slice(0, 4))
  for (let y = firstYear; y <= lastYearNum; y++) {
    const yearRows = rows.filter((r) => r.iso.startsWith(String(y)))
    if (!yearRows.length) continue
    const prev = rows.filter((r) => r.iso < `${y}-01-01`).slice(-1)[0]
    const startNav = prev ? prev.nav : yearRows[0].nav
    const endNav = yearRows[yearRows.length - 1].nav
    calendarReturns.push({ year: String(y), ret: Number(((endNav / startNav - 1) * 100).toFixed(1)) })
  }

  // Forward returns after buying at a given drawdown from the all-time high.
  const bucketStats = BUCKETS.map((b) => {
    const f1 = []
    const f3 = []
    for (let i = 0; i < n; i++) {
      if (!(ddByRow[i] > b.lo && ddByRow[i] <= b.hi)) continue
      const i1 = indexOnOrAfter(rows, addYearsIso(rows[i].iso, 1))
      if (i1 >= 0) f1.push((rows[i1].nav / rows[i].nav - 1) * 100)
      const i3 = indexOnOrAfter(rows, addYearsIso(rows[i].iso, 3))
      if (i3 >= 0) f3.push((rows[i3].nav / rows[i].nav - 1) * 100)
    }
    return { label: b.label, lo: b.lo, hi: b.hi, y1: summary(f1), y3: summary(f3) }
  })

  // ₹10,000/month SIP started at the top and at the bottom of the deepest falls.
  const sipScenarios = []
  const seen = new Set()
  const deepest = majorDrawdowns.slice(0, 4)
  const starts = []
  for (const e of deepest) {
    starts.push({ kind: 'Peak', note: `before the ${Math.abs(Math.round(e.depth))}% fall`, startIso: e.peak })
    starts.push({ kind: 'Trough', note: 'at the bottom', startIso: e.trough })
  }
  starts.push({ kind: 'Year start', note: `start of ${latest.iso.slice(0, 4)}`, startIso: `${latest.iso.slice(0, 4)}-01-01` })
  for (const s of starts) {
    if (seen.has(s.startIso)) continue
    seen.add(s.startIso)
    sipScenarios.push({ ...s, ...simulateSip(rows, s.startIso, 60, 10000) })
  }
  sipScenarios.sort((a, b) => a.startIso.localeCompare(b.startIso))

  return {
    firstIso: first.iso,
    firstNav: first.nav,
    latestIso: latest.iso,
    latestNav: latest.nav,
    days: n,
    ath: { iso: ath.iso, nav: ath.nav },
    ddFromAth,
    hi52: { iso: hi52.iso, nav: hi52.nav },
    lo52: { iso: lo52.iso, nav: lo52.nav },
    return1y,
    navMonthly,
    ddMonthly,
    episodes,
    majorDrawdowns,
    drawdownSummary,
    currentEpisode,
    calendarReturns,
    bucketStats,
    rolling3: rollingStats(rows, 3),
    rolling5: rollingStats(rows, 5),
    sipScenarios,
  }
}
