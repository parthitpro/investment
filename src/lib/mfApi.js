import { parseDDMMYYYY, toISO } from './format.js'

const BASE = 'https://api.mfapi.in'
const PREFIX = 'wp:nv:'
const CACHE_VERSION = 2

const SEARCH_TTL = 7 * 24 * 60 * 60 * 1000
const SCHEME_MAX_AGE = 7 * 24 * 60 * 60 * 1000 // never trust a cache older than this
const FRESH_NAV_DAYS = 4 // covers weekends + a market holiday

function readCache(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (!raw) return null
    const item = JSON.parse(raw)
    if (item.version !== CACHE_VERSION) return null
    return item
  } catch { return null }
}

function writeCache(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({
      version: CACHE_VERSION,
      time: Date.now(),
      checkedAt: Date.now(),
      value,
    }))
  } catch { /* storage unavailable */ }
}

function daysSince(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return Infinity
  return (Date.now() - new Date(`${iso}T00:00:00`).getTime()) / 86400000
}

function freshByAge(item, ttl) {
  return !!item && Date.now() - item.time <= ttl
}

function schemeIsFresh(item) {
  if (!item || Date.now() - item.time > SCHEME_MAX_AGE) return false
  const rows = item.value?.data
  if (!Array.isArray(rows) || !rows.length) return false
  return daysSince(rows[rows.length - 1].dateISO) <= FRESH_NAV_DAYS
}

// api.mfapi.in is usually CORS-open, but cached responses sometimes come back
// without Access-Control-Allow-Origin, which makes a direct browser fetch throw
// "Failed to fetch". Fall back to the /mfapi dev/preview proxy in that case.
export async function fetchMfJson(path) {
  let lastError = null
  for (const url of [BASE + path, '/mfapi' + path]) {
    try {
      const res = await fetch(url)
      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status}`)
        continue
      }
      return await res.json()
    } catch (error) {
      lastError = error
    }
  }
  const error = new Error('Could not reach the mutual fund data service. Please check your connection and try again.')
  error.cause = lastError
  throw error
}

// Kept as an alias for the existing callers below.
const getJSON = fetchMfJson

// Info for the UI: what date the stored data reaches and when we last checked.
export function schemeCacheInfo(code) {
  const item = readCache(`scheme:${code}`)
  if (!item) return null
  const rows = item.value?.data
  return {
    lastNavDate: rows?.length ? rows[rows.length - 1].dateISO : '',
    checkedAt: item.checkedAt || item.time,
    stale: !schemeIsFresh(item),
  }
}

export async function searchFunds(query) {
  const q = String(query || '').trim()
  if (q.length < 2) return []
  const key = `search:${q.toLowerCase()}`
  const hit = readCache(key)
  if (freshByAge(hit, SEARCH_TTL)) return hit.value
  const data = await getJSON(`/mf/search?q=${encodeURIComponent(q)}`)
  const list = Array.isArray(data) ? data : []
  writeCache(key, list)
  return list
}

// Downloads once, then reuses the stored history while its last NAV date is recent.
// A manual force (the Refresh button) clears the cache first.
export async function fetchScheme(code, force = false) {
  const key = `scheme:${code}`
  const hit = force ? null : readCache(key)
  if (hit && schemeIsFresh(hit)) return hit.value

  let data
  try {
    data = await getJSON(`/mf/${code}`)
  } catch (error) {
    // Keep using what we have rather than falling back to buy NAVs unnecessarily.
    if (hit) return { ...hit.value, stale: true }
    throw error
  }

  const rows = Array.isArray(data?.data) ? data.data : []
  const result = {
    code,
    name: data?.meta?.scheme_name || `Scheme ${code}`,
    category: data?.meta?.scheme_category || 'Unknown',
    fundHouse: data?.meta?.fund_house || '',
    status: data?.status || '',
    data: rows
      .map((row) => ({ dateISO: toISO(parseDDMMYYYY(row.date)), nav: Number(row.nav) }))
      .filter((row) => row.dateISO && Number.isFinite(row.nav) && row.nav > 0)
      .sort((a, b) => a.dateISO.localeCompare(b.dateISO)),
  }
  // Never overwrite a good cache with an empty/error response.
  if (rows.length) writeCache(key, result)
  return result
}
