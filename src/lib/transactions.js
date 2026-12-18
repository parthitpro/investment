import { xirr } from './xirr.js'
import { fetchMfJson } from './mfApi.js'

// Your 34 real MF purchases, from the Dhan MF order report (Apr–Dec 2026).
export const FUNDS = {
  MOSL: { name: 'Motilal Oswal Large & Midcap', code: 147704, color: '#ff6b4a' },
  SBIH: { name: 'SBI Healthcare Opportunities', code: 119783, color: '#7c3aed' },
  NIP: { name: 'Nippon India Power & Infra', code: 118763, color: '#f59e0b' },
  PPF: { name: 'Parag Parikh Flexi Cap', code: 122639, color: '#00806c' },
}

// date, fund, units, buy NAV, amount paid
export const TRANSACTIONS = [
  ['07 Dec 26', 'SBIH', 1.489, 671.531, 999.95],
  ['07 Dec 26', 'MOSL', 84.15, 41.5902, 3499.83],
  ['07 Dec 26', 'NIP', 2.466, 405.4782, 999.95],
  ['03 Dec 26', 'SBIH', 6.03, 662.9, 3999.8],
  ['06 Nov 26', 'MOSL', 86.57, 40.43, 3499.83],
  ['06 Nov 26', 'SBIH', 1.64, 608.26, 999.95],
  ['06 Nov 26', 'NIP', 2.51, 398.22, 999.95],
  ['03 Nov 26', 'SBIH', 6.76, 591.25, 3999.8],
  ['06 Oct 26', 'SBIH', 1.71, 584.19, 999.95],
  ['06 Oct 26', 'MOSL', 86.64, 40.39, 3499.83],
  ['06 Oct 26', 'NIP', 2.47, 405.38, 999.95],
  ['05 Oct 26', 'SBIH', 6.92, 577.69, 3999.8],
  ['07 Sep 26', 'NIP', 2.4, 416.19, 999.95],
  ['07 Sep 26', 'SBIH', 1.66, 604.05, 999.95],
  ['07 Sep 26', 'MOSL', 84.57, 41.38, 3499.83],
  ['03 Sep 26', 'SBIH', 6.6, 605.77, 3999.8],
  ['06 Aug 26', 'SBIH', 1.67, 599.06, 999.95],
  ['06 Aug 26', 'MOSL', 87.46, 40.02, 3499.83],
  ['06 Aug 26', 'NIP', 2.36, 423.37, 999.95],
  ['06 Jul 26', 'SBIH', 6.93, 577.31, 3999.8],
  ['06 Jul 26', 'SBIH', 1.73, 577.31, 999.95],
  ['06 Jul 26', 'MOSL', 88.43, 39.58, 3499.83],
  ['06 Jul 26', 'NIP', 2.38, 419.18, 999.95],
  ['08 Jun 26', 'MOSL', 92.51, 37.83, 3499.83],
  ['08 Jun 26', 'SBIH', 1.86, 537.76, 999.95],
  ['08 Jun 26', 'NIP', 2.46, 406.13, 999.95],
  ['06 May 26', 'SBIH', 1.91, 524.67, 999.95],
  ['06 May 26', 'PPF', 48.94, 91.94, 4499.78],
  ['06 May 26', 'MOSL', 91, 38.46, 3499.83],
  ['06 May 26', 'NIP', 2.39, 418.54, 999.95],
  ['06 Apr 26', 'PPF', 51.43, 87.49, 4499.78],
  ['06 Apr 26', 'SBIH', 2.11, 473.39, 999.95],
  ['06 Apr 26', 'MOSL', 103.3, 33.88, 3499.83],
  ['06 Apr 26', 'NIP', 2.76, 362.78, 999.95],
]

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }

export function parseBoughtDate(s) {
  const m = String(s).match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{2})$/)
  if (!m) return ''
  const y = 2000 + Number(m[3])
  const mo = MONTHS[m[2].toLowerCase()]
  return `${y}-${String(mo + 1).padStart(2, '0')}-${String(Number(m[1])).padStart(2, '0')}`
}

// Last verified NAVs (10-12-2026) — used only if the live API is unreachable.
export const LAST_KNOWN_NAVS = {
  MOSL: { nav: 41.9739, date: '10-12-2026' },
  SBIH: { nav: 672.6075, date: '10-12-2026' },
  NIP: { nav: 401.6398, date: '10-12-2026' },
  PPF: { nav: 96.5525, date: '10-12-2026' },
}

const CACHE_KEY = 'wealthpath:navcache'
const TTL = 6 * 60 * 60 * 1000

export async function fetchLatestNavs(forceRefresh = false) {
  if (!forceRefresh) {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
      if (cached && Date.now() - cached.time < TTL && cached.navs) {
        return { navs: cached.navs, source: 'cache' }
      }
    } catch { /* ignore */ }
  }
  const navs = {}
  try {
    await Promise.all(Object.values(FUNDS).map(async (f) => {
      const j = await fetchMfJson(`/mf/${f.code}/latest`)
      navs[f.code] = { nav: Number(j.data[0].nav), date: j.data[0].date }
    }))
  } catch {
    return { navs: LAST_KNOWN_NAVS, source: 'fallback' }
  }
  const byKey = {}
  Object.entries(FUNDS).forEach(([key, f]) => { byKey[key] = navs[f.code] || LAST_KNOWN_NAVS[key] })
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), navs: byKey })) } catch { /* ignore */ }
  return { navs: byKey, source: 'live' }
}

function parseDmyToMs(dmy) {
  const m = String(dmy || '').match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (!m) return null
  return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
}

export function computeLotsXirr(lots, navDateStr) {
  if (!lots || lots.length === 0) return 0
  const sorted = [...lots].sort((a, b) => a.isoDate.localeCompare(b.isoDate))
  const startMs = Date.parse(sorted[0].isoDate)
  const endMs = Math.max(parseDmyToMs(navDateStr) ?? startMs + 86400000, startMs + 86400000)
  const msPerYear = 365.25 * 86400000
  const flows = sorted.map((l) => ({
    amount: -l.amount,
    year: (Date.parse(l.isoDate) - startMs) / msPerYear,
  }))
  const totalValue = sorted.reduce((s, l) => s + l.value, 0)
  flows.push({ amount: totalValue, year: (endMs - startMs) / msPerYear })
  return xirr(flows)
}

export async function fetchFundHistory(code) {
  const key = `agy_mf_hist_v3_${code}`
  try {
    const cached = JSON.parse(localStorage.getItem(key) || 'null')
    if (cached && Date.now() - cached.at < 24 * 60 * 60 * 1000) return cached.data
  } catch {}
  const j = await fetchMfJson(`/mf/${code}`)
  const data = (j.data || [])
    .map((d) => {
      const [dd, mm, yyyy] = d.date.split('-')
      return { iso: `${yyyy}-${mm}-${dd}`, year: Number(yyyy), month: Number(mm) - 1, nav: Number(d.nav) }
    })
    .filter((d) => d.year <= 2026 && d.nav > 0)
    .reverse()
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }))
  } catch {}
  return data
}

export function computeLots(navs) {
  const lots = TRANSACTIONS.map(([date, fund, units, buyNav, amount], i) => {
    const info = FUNDS[fund]
    const latest = navs[fund] || { nav: buyNav, date }
    const value = units * latest.nav
    const gain = value - amount
    return {
      id: i,
      date,
      isoDate: parseBoughtDate(date),
      fund,
      fundName: info.name,
      color: info.color,
      units,
      buyNav,
      currentNav: latest.nav,
      navDate: latest.date,
      amount,
      value,
      gain,
      gainPct: amount ? gain / amount * 100 : 0,
    }
  })
  return lots.sort((a, b) => b.isoDate.localeCompare(a.isoDate))
}
