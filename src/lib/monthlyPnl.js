// Add-on: month-by-month effect on each individual MF purchase (lot).
// Reads the same 30 Dhan buys as the AGY MF Analysis tab — no other app logic is changed.
import { TRANSACTIONS, FUNDS, LAST_KNOWN_NAVS, parseBoughtDate } from './transactions.js'
import { fetchScheme } from './mfApi.js'

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const SHORT = { MOSL: 'MOSL', SBIH: 'SBI Healthcare', NIP: 'Nippon Power', PPF: 'Parag Parikh' }

export function monthLabel(key) {
  const [y, m] = String(key || '').split('-').map(Number)
  if (!y || !m) return String(key || '')
  return `${MONTH_NAMES[m - 1] || '??'} ${String(y).slice(2)}`
}

// Fallback NAV series from the real NAV recorded on each purchase date.
function buildBase() {
  const funds = {}
  Object.keys(FUNDS).forEach((key) => { funds[key] = { months: {}, buys: [] } })
  TRANSACTIONS.forEach(([date, fund, units, buyNav, amount], id) => {
    if (!funds[fund]) return
    const iso = parseBoughtDate(date)
    const month = iso.slice(0, 7)
    funds[fund].buys.push({ id, date, iso, month, units, buyNav, amount })
    const prev = funds[fund].months[month]
    if (!prev || prev.iso <= iso) funds[fund].months[month] = { nav: buyNav, iso, date }
  })
  // Final month reconciles with the "value today" NAV used elsewhere in the app.
  Object.keys(funds).forEach((key) => {
    const months = Object.keys(funds[key].months).sort()
    const last = months[months.length - 1]
    const known = LAST_KNOWN_NAVS[key]
    if (last && known) funds[key].months[last] = { nav: known.nav, iso: `${last}-27`, date: known.date }
  })
  return funds
}

function clearNavCache() {
  Object.values(FUNDS).forEach((f) => {
    try { localStorage.removeItem(`wp:nv:scheme:${f.code}`) } catch { /* ignore */ }
  })
}

// Real daily NAV history when available; buy-NAV series when the API is unreachable.
export async function loadNavHistory(force = false) {
  if (force) clearNavCache()
  const base = buildBase()
  const entries = Object.entries(FUNDS)
  const results = await Promise.allSettled(entries.map(([, f]) => fetchScheme(f.code)))
  const history = {}
  let live = 0
  let stale = 0
  results.forEach((result, i) => {
    const key = entries[i][0]
    if (result.status === 'fulfilled' && Array.isArray(result.value?.data) && result.value.data.length) {
      history[key] = result.value.data
      if (result.value.stale) stale += 1
      else live += 1
    }
  })
  const source = live === entries.length ? 'live'
    : live ? 'partial'
      : stale ? 'stale'
        : 'fallback'
  return { base, history, source }
}

// NAV on the same day-of-month as the buy (06 Jun → 06 Jul → 06 Aug …).
// The final month uses the latest NAV available so it matches "value today" elsewhere.
function navForTarget(fundKey, month, day, base, history, prev, latest) {
  const rows = history[fundKey] || []
  const target = `${month}-${String(day).padStart(2, '0')}`
  let chosen = null
  if (rows.length) {
    // Final month = the newest NAV we have, matching "value today" in the other tab.
    if (latest) chosen = rows[rows.length - 1]
    else {
      const inMonth = rows.filter((r) => r.dateISO.slice(0, 7) === month && r.dateISO <= target)
      chosen = inMonth.length ? inMonth[inMonth.length - 1] : rows.filter((r) => r.dateISO <= target).slice(-1)[0]
    }
  }
  if (chosen) return { nav: chosen.nav, iso: chosen.dateISO }
  const fallback = base[fundKey]?.months?.[month]
  if (fallback) return { nav: fallback.nav, iso: fallback.iso }
  if (prev) return { nav: prev.nav, iso: prev.iso, carried: true }
  return { nav: 0, iso: '' }
}

export function buildLotMatrix({ base, history }) {
  const firstMonth = [...new Set(
    Object.values(base).flatMap((fb) => [...Object.keys(fb.months), ...fb.buys.map((b) => b.month)])
  )].sort()[0]
  const now = new Date()
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const endMonth = currentMonth > firstMonth ? currentMonth : firstMonth
  // Show every month from the first buy through the current month, not just buy months.
  const months = []
  for (let d = new Date(`${firstMonth}-01T00:00:00`); d <= new Date(`${endMonth}-01T00:00:00`); d.setMonth(d.getMonth() + 1)) {
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  const lastMonth = months[months.length - 1]

  const lots = TRANSACTIONS.map(([date, fund, units, buyNav, amount], id) => {
    const info = FUNDS[fund]
    const iso = parseBoughtDate(date)
    const buyMonth = iso.slice(0, 7)
    const day = Number(iso.slice(8, 10))
    let prevNav = null
    let prevGain = 0
    const series = months.filter((m) => m >= buyMonth).map((month) => {
      // Anchor the purchase month to the NAV actually paid, so it always starts at zero gain.
      // (Some Dhan buy dates fall on a non-trading day and carry the next/previous NAV.)
      const navRow = month === buyMonth && month !== lastMonth
        ? { nav: buyNav, iso, carried: false }
        : navForTarget(fund, month, day, base, history, prevNav, month === lastMonth)
      prevNav = navRow
      const value = units * navRow.nav
      const gain = value - amount
      const momGain = gain - prevGain
      prevGain = gain
      return {
        month,
        nav: navRow.nav,
        navIso: navRow.iso,
        carried: navRow.carried,
        value,
        gain,
        gainPct: amount ? (gain / amount) * 100 : 0,
        momGain,
        momGainPct: amount ? (momGain / amount) * 100 : 0,
      }
    })
    return {
      id,
      fund,
      fundName: info.name,
      short: SHORT[fund] || fund,
      color: info.color,
      date,
      isoDate: iso,
      buyMonth,
      units,
      amount,
      buyNav,
      series,
    }
  }).sort((a, b) => a.fund.localeCompare(b.fund) || a.isoDate.localeCompare(b.isoDate))

  const totals = months.map((month) => {
    const active = lots.filter((l) => l.buyMonth <= month)
    const gain = active.reduce((s, l) => s + (l.series.find((x) => x.month === month)?.gain || 0), 0)
    const momGain = active.reduce((s, l) => s + (l.series.find((x) => x.month === month)?.momGain || 0), 0)
    const invested = active.reduce((s, l) => s + l.amount, 0)
    return {
      month,
      label: monthLabel(month),
      gain,
      momGain,
      invested,
      gainPct: invested ? (gain / invested) * 100 : 0,
      momPct: invested ? (momGain / invested) * 100 : 0,
      lots: active.length,
    }
  })

  return { months, labels: months.map(monthLabel), lots, totals }
}
