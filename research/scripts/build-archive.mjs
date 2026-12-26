// Builds the persistent research archive in research/ from the live mfapi.in NAV
// histories and the fund metadata in src/components/Research.jsx.
//
// Usage (from the repo root):  node research/scripts/build-archive.mjs
//
// Outputs:
//   research/all-funds.json       - every fund with computed metrics, entry stats, drawdowns
//   research/all-funds.csv        - spreadsheet-friendly version of the same
//   research/entry-snapshot.json  - the 24 Dec 2026 snapshot used by the picker
//   research/batches/*.json       - the same records split by research batch
//
// Scores in the app come from the original 26/27 Nov 2026 screen (publishedScore);
// computedScore is the same formula re-run on 18 Dec 2026 for reproducibility.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const RESEARCH_DIR = path.join(ROOT, 'research')
const BATCH_DIR = path.join(RESEARCH_DIR, 'batches')
const SRC = fs.readFileSync(path.join(ROOT, 'src/components/Research.jsx'), 'utf8')

const DAY = 86400000
const YEAR = 365.25 * DAY
const ms = (iso) => Date.parse(`${iso}T00:00:00Z`)
const daysBetween = (a, b) => Math.round((ms(b) - ms(a)) / DAY)
const addYearsIso = (iso, y) => `${Number(iso.slice(0, 4)) + y}${iso.slice(4)}`
const idxOnOrAfter = (rows, iso) => {
  let lo = 0
  let hi = rows.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (rows[mid].iso >= iso) { ans = mid; hi = mid - 1 } else lo = mid + 1
  }
  return ans
}
const median = (v) => {
  if (!v.length) return null
  const s = [...v].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}
const winRate = (v) => (v.length ? (v.filter((x) => x > 0).length / v.length) * 100 : null)
const round = (v, d = 2) => (v == null ? null : Number(v.toFixed(d)))

const SCORE_CUT = '2026-11-26'
const SNAPSHOT = '2026-12-24'
const BUCKETS = [
  ['0 to -5%', -5, 0.0001],
  ['-5 to -10%', -10, -5],
  ['-10 to -15%', -15, -10],
  ['-15 to -20%', -20, -15],
  ['-20 to -30%', -30, -20],
  ['Below -30%', -1000, -30],
]

// ---------------------------------------------------------------------------
// Parse fund metadata out of Research.jsx so the archive stays in sync.
// ---------------------------------------------------------------------------
const OWNED_META = {
  MOSL: { code: 147704, name: 'Motilal Oswal Large & Midcap' },
  PPF: { code: 122639, name: 'Parag Parikh Flexi Cap' },
  SBIH: { code: 119783, name: 'SBI Healthcare Opportunities' },
  NIP: { code: 118763, name: 'Nippon India Power & Infra' },
}

function optionBlock(name) {
  const start = SRC.indexOf(`const ${name} = [`)
  if (start < 0) throw new Error(`Could not find ${name}`)
  const end = SRC.indexOf('\n]', start)
  return SRC.slice(start + `const ${name} = [`.length, end)
}

function parseOptions(name, batch) {
  const block = optionBlock(name)
  const chunks = block.split(/\n  \{\n/).slice(1)
  return chunks.map((chunk) => {
    const get = (re) => (chunk.match(re) || [])[1]
    const unescape = (s) => (s == null ? s : s.replace(/\\'/g, "'"))
    const key = get(/key: '([^']+)'/)
    const owned = OWNED_META[key]
    return {
      key,
      code: Number(get(/code: (\d+)/) || owned?.code),
      name: unescape(get(/name: '((?:\\.|[^'])*)'/)) || owned?.name,
      short: unescape(get(/short: '((?:\\.|[^'])*)'/)),
      color: get(/color: '([^']+)'/) || null,
      publishedScore: Number(get(/score: ([\d.]+)/)),
      section: get(/section: '([^']+)'/),
      category: get(/category: '([^']+)'/),
      group: get(/group: '([^']+)'/) || (owned ? 'owned' : 'researched'),
      riskNote: unescape(get(/riskNote: '((?:\\.|[^'])*)'/)),
      batch,
    }
  })
}

const funds = [
  ...parseOptions('OWNED_OPTIONS', 'owned'),
  ...parseOptions('RESEARCHED_OPTIONS', 'researched'),
  ...parseOptions('BATCH1_OPTIONS', 'batch1'),
  ...parseOptions('BATCH2_OPTIONS', 'batch2'),
  ...parseOptions('BATCH3_OPTIONS', 'batch3'),
  ...parseOptions('RUNNERUP_OPTIONS', 'runnerups'),
]

if (funds.length !== 54) throw new Error(`Expected 54 funds, parsed ${funds.length}`)
if (new Set(funds.map((f) => f.code)).size !== 54) throw new Error('Duplicate scheme codes found')

// ---------------------------------------------------------------------------
// Parse the picker's 24 Dec 2026 ENTRY_SNAPSHOT.
// ---------------------------------------------------------------------------
const snapStart = SRC.indexOf('const ENTRY_SNAPSHOT = {')
const snapEnd = SRC.indexOf('\n}', snapStart)
const entrySnapshot = {}
for (const line of SRC.slice(snapStart, snapEnd).split('\n')) {
  const m = line.match(/^\s*(\d+): \{ firstIso: '([^']+)', dd: (-?[\d.]+), zone: '([^']+)', y1win: (\d+|null), y1med: (-?[\d.]+|null), y3win: (\d+|null), y3med: (-?[\d.]+|null) \},?$/)
  if (!m) continue
  entrySnapshot[m[1]] = {
    firstIso: m[2],
    dd: Number(m[3]),
    zone: m[4],
    y1win: m[5] === 'null' ? null : Number(m[5]),
    y1med: m[6] === 'null' ? null : Number(m[6]),
    y3win: m[7] === 'null' ? null : Number(m[7]),
    y3med: m[8] === 'null' ? null : Number(m[8]),
  }
}
if (Object.keys(entrySnapshot).length !== 54) throw new Error(`Expected 54 entry snapshots, parsed ${Object.keys(entrySnapshot).length}`)

// ---------------------------------------------------------------------------
// Fetch + compute.
// ---------------------------------------------------------------------------
async function fetchRows(code) {
  let res
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      res = await fetch(`https://api.mfapi.in/mf/${code}`)
      if (res.ok) break
      throw new Error(`HTTP ${res.status}`)
    } catch (err) {
      if (attempt === 3) throw new Error(`mfapi ${code}: ${err.message}`)
      await new Promise((r) => setTimeout(r, 700 * attempt))
    }
  }
  const json = await res.json()
  const raw = (json.data || [])
    .map((d) => {
      const [dd, mm, yy] = d.date.split('-')
      return { iso: `${yy}-${mm}-${dd}`, nav: Number(d.nav) }
    })
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.iso) && Number.isFinite(r.nav) && r.nav > 0)
    .sort((a, b) => a.iso.localeCompare(b.iso))

  // Drop isolated one-day spikes that revert the next day (bad feed ticks).
  const rows = []
  const dropped = []
  for (let i = 0; i < raw.length; i++) {
    const prev = raw[i - 1]
    const cur = raw[i]
    const next = raw[i + 1]
    const spike = prev && next
      && cur.nav > prev.nav * 1.25 && cur.nav > next.nav * 1.25
      && prev.nav / next.nav > 0.8 && prev.nav / next.nav < 1.25
    if (spike) dropped.push(cur)
    else rows.push(cur)
  }
  return { meta: json.meta || {}, raw, rows, dropped }
}

function compute(code, meta, fetched) {
  const rows = fetched.rows
  const first = rows[0]
  const latest = rows[rows.length - 1]

  // Score window ending 26 Nov 2026 (same basis as FUND_RESEARCH.md §2).
  const cutIdx = rows.findIndex((r) => r.iso > SCORE_CUT) - 1
  const sLast = rows[cutIdx >= 0 ? cutIdx : rows.length - 1]
  const sStartIso = addYearsIso(sLast.iso, -5)
  const sw = rows.filter((r) => r.iso >= sStartIso && r.iso <= sLast.iso)
  const sYears = (ms(sLast.iso) - ms(sw[0].iso)) / YEAR
  const cagr = (Math.pow(sLast.nav / sw[0].nav, 1 / sYears) - 1) * 100
  let peakNav = sw[0].nav
  let maxDD = 0
  for (const r of sw) {
    if (r.nav > peakNav) peakNav = r.nav
    const dd = (r.nav / peakNav - 1) * 100
    if (dd < maxDD) maxDD = dd
  }
  const monthly = []
  for (let i = 0; i < sw.length; i++) {
    const nextKey = i + 1 < sw.length ? sw[i + 1].iso.slice(0, 7) : ''
    if (sw[i].iso.slice(0, 7) !== nextKey) monthly.push(sw[i])
  }
  const mret = []
  for (let i = 12; i < monthly.length; i++) mret.push((monthly[i].nav / monthly[i - 12].nav - 1) * 100)
  const mean = mret.reduce((a, b) => a + b, 0) / mret.length
  const sd = Math.sqrt(mret.reduce((a, b) => a + (b - mean) ** 2, 0) / mret.length)
  const computedScore = cagr - 0.35 * Math.abs(maxDD) - 0.20 * sd

  // Entry snapshot at 24 Dec 2026.
  let snapIdx = rows.findIndex((r) => r.iso > SNAPSHOT) - 1
  if (snapIdx < 0) snapIdx = rows.length - 1
  const snapRows = rows.slice(0, snapIdx + 1)
  let ath = snapRows[0]
  const ddBy = []
  for (const r of snapRows) {
    if (r.nav > ath.nav) ath = r
    ddBy.push((r.nav / ath.nav - 1) * 100)
  }
  const ddNow = ddBy[ddBy.length - 1]
  const zone = BUCKETS.find(([, lo, hi]) => ddNow > lo && ddNow <= hi)
  const y1 = []
  const y3 = []
  if (zone) {
    for (let i = 0; i < snapRows.length; i++) {
      if (!(ddBy[i] > zone[1] && ddBy[i] <= zone[2])) continue
      const i1 = idxOnOrAfter(snapRows, addYearsIso(snapRows[i].iso, 1))
      if (i1 >= 0) y1.push((snapRows[i1].nav / snapRows[i].nav - 1) * 100)
      const i3 = idxOnOrAfter(snapRows, addYearsIso(snapRows[i].iso, 3))
      if (i3 >= 0) y3.push((snapRows[i3].nav / snapRows[i].nav - 1) * 100)
    }
  }

  // Drawdown episodes (peak -> trough -> recovery).
  const episodes = []
  let peak = { ...rows[0] }
  let inDd = false
  let trough = null
  for (const r of rows) {
    if (r.nav >= peak.nav) {
      if (inDd) {
        episodes.push({
          peak: peak.iso,
          trough: trough.iso,
          depth: (trough.nav / peak.nav - 1) * 100,
          recovery: r.iso,
          downDays: daysBetween(peak.iso, trough.iso),
          recoveryDays: daysBetween(peak.iso, r.iso),
          recoverFromLowDays: daysBetween(trough.iso, r.iso),
          recoveryYears: (ms(r.iso) - ms(peak.iso)) / YEAR,
          open: false,
        })
        inDd = false
      }
      peak = { ...r }
    } else if (!inDd) {
      inDd = true
      trough = { ...r }
    } else if (r.nav < trough.nav) {
      trough = { ...r }
    }
  }
  if (inDd) {
    episodes.push({
      peak: peak.iso,
      trough: trough.iso,
      depth: (trough.nav / peak.nav - 1) * 100,
      recovery: null,
      downDays: daysBetween(peak.iso, trough.iso),
      recoveryDays: null,
      recoverFromLowDays: null,
      recoveryYears: null,
      open: true,
    })
  }
  const majors = episodes.filter((e) => e.depth <= -8).sort((a, b) => a.depth - b.depth)

  const recoveredEpisodes = majors.filter((e) => e.recovery)
  const avgOf = (vals) => (vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null)
  const medianOf = (vals) => {
    if (!vals.length) return null
    const s = [...vals].sort((a, b) => a - b)
    const mid = s.length >> 1
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
  }
  const drawdownSummary = {
    total: majors.length,
    count20: majors.filter((e) => e.depth <= -20).length,
    count30: majors.filter((e) => e.depth <= -30).length,
    recovered: recoveredEpisodes.length,
    ongoing: majors.length - recoveredEpisodes.length,
    avgDownDays: round(avgOf(majors.map((e) => e.downDays)), 1),
    medianDownDays: round(medianOf(majors.map((e) => e.downDays)), 1),
    avgFromLowDays: round(avgOf(recoveredEpisodes.map((e) => e.recoverFromLowDays)), 1),
    medianFromLowDays: round(medianOf(recoveredEpisodes.map((e) => e.recoverFromLowDays)), 1),
    avgFromPeakDays: round(avgOf(recoveredEpisodes.map((e) => e.recoveryDays)), 1),
    medianFromPeakDays: round(medianOf(recoveredEpisodes.map((e) => e.recoveryDays)), 1),
  }

  const rolling = (years) => {
    const vals = []
    for (const r of rows) {
      const i = idxOnOrAfter(rows, addYearsIso(r.iso, years))
      if (i >= 0) vals.push((Math.pow(rows[i].nav / r.nav, 1 / years) - 1) * 100)
    }
    if (!vals.length) return null
    const s = [...vals].sort((a, b) => a - b)
    return {
      n: vals.length,
      median: round(s[Math.floor(s.length / 2)]),
      worst: round(s[0]),
      best: round(s[s.length - 1]),
      negativeShare: round((vals.filter((v) => v < 0).length / vals.length) * 100, 3),
    }
  }

  const prevYearEnd = rows.filter((r) => r.iso < '2026-01-01').slice(-1)[0]
  const ret2026 = prevYearEnd ? (latest.nav / prevYearEnd.nav - 1) * 100 : null

  return {
    key: meta.key,
    code,
    name: meta.name,
    apiName: fetched.meta.scheme_name || null,
    short: meta.short,
    color: meta.color,
    group: meta.group,
    batch: meta.batch,
    section: meta.section,
    category: meta.category,
    publishedScore: meta.publishedScore,
    computedScore: round(computedScore),
    scoreMetrics: {
      cutoff: SCORE_CUT,
      windowStart: sw[0].iso,
      windowEnd: sLast.iso,
      windowYears: round(sYears),
      cagr: round(cagr),
      maxDD: round(maxDD),
      sd: round(sd),
    },
    entrySnapshot: entrySnapshot[String(code)] || null,
    entryComputed: {
      asOf: SNAPSHOT,
      dd: round(ddNow),
      zone: zone ? zone[0] : null,
      y1: { n: y1.length, win: y1.length ? Math.round(winRate(y1)) : null, median: round(median(y1), 1) },
      y3: { n: y3.length, win: y3.length ? Math.round(winRate(y3)) : null, median: round(median(y3), 1) },
    },
    latest: { iso: latest.iso, nav: latest.nav },
    first: { iso: first.iso, nav: first.nav },
    ath: { iso: ath.iso, nav: ath.nav },
    days: rows.length,
    dataQuality: {
      rawRows: fetched.raw.length,
      cleanRows: rows.length,
      droppedSpikes: fetched.dropped.map((r) => ({ iso: r.iso, nav: r.nav })),
    },
    majorDrawdowns: majors.map((e) => ({
      peak: e.peak,
      trough: e.trough,
      depth: round(e.depth, 1),
      recovery: e.recovery,
      downDays: e.downDays,
      recoveryDays: e.recoveryDays,
      recoverFromLowDays: e.recoverFromLowDays,
      recoveryYears: round(e.recoveryYears, 1),
      open: e.open,
    })),
    drawdownSummary,
    drawdownCount8: majors.length,
    drawdownCount20: majors.filter((e) => e.depth <= -20).length,
    rolling3: rolling(3),
    rolling5: rolling(5),
    ret2026: round(ret2026, 1),
    riskNote: meta.riskNote,
  }
}

const results = []
const navRowsByCode = new Map()
for (let i = 0; i < funds.length; i += 6) {
  const chunk = funds.slice(i, i + 6)
  const settled = await Promise.allSettled(chunk.map(async (f) => {
    const fetched = await fetchRows(f.code)
    navRowsByCode.set(f.code, fetched.rows)
    return compute(f.code, f, fetched)
  }))
  for (let j = 0; j < settled.length; j++) {
    const s = settled[j]
    if (s.status === 'fulfilled') {
      results.push(s.value)
      console.log(`ok   ${chunk[j].code} ${chunk[j].name}`)
    } else {
      console.error(`FAIL ${chunk[j].code} ${chunk[j].name}: ${s.reason?.message || s.reason}`)
      results.push({ ...chunk[j], error: String(s.reason?.message || s.reason) })
    }
  }
}

results.sort((a, b) => {
  const order = ['owned', 'researched', 'batch1', 'batch2', 'batch3', 'runnerups']
  return order.indexOf(a.batch) - order.indexOf(b.batch) || a.name.localeCompare(b.name)
})

// ---------------------------------------------------------------------------
// Write files.
// ---------------------------------------------------------------------------
const NAV_DIR = path.join(RESEARCH_DIR, 'nav')
fs.mkdirSync(BATCH_DIR, { recursive: true })
fs.mkdirSync(NAV_DIR, { recursive: true })
fs.writeFileSync(path.join(RESEARCH_DIR, 'all-funds.json'), JSON.stringify(results, null, 2))
fs.writeFileSync(path.join(RESEARCH_DIR, 'entry-snapshot.json'), JSON.stringify(entrySnapshot, null, 2))

// Save the cleaned daily NAV history for every fund so the archive can be
// re-analysed offline without calling mfapi.in again.
const navIndex = []
for (const f of funds) {
  const code = String(f.code)
  const rows = navRowsByCode.get(f.code)
  if (!rows) continue
  fs.writeFileSync(
    path.join(NAV_DIR, `${code}.csv`),
    ['date,nav', ...rows.map((r) => `${r.iso},${r.nav}`)].join('\n') + '\n',
  )
  navIndex.push({ code: f.code, name: f.name, file: `nav/${code}.csv`, rows: rows.length, first: rows[0].iso, latest: rows[rows.length - 1].iso })
  console.log(`nav  ${code} ${f.name} (${rows.length} rows)`)
}
fs.writeFileSync(path.join(RESEARCH_DIR, 'nav-index.json'), JSON.stringify(navIndex, null, 2))

const batchNames = {
  owned: 'owned',
  researched: 'researched-main',
  batch1: 'batch1-large-cap-large-mid-cap',
  batch2: 'batch2-flexi-cap-multi-cap',
  batch3: 'batch3-focused-mid-cap',
  runnerups: 'runnerups',
}
for (const [batch, filename] of Object.entries(batchNames)) {
  const subset = results.filter((r) => r.batch === batch)
  fs.writeFileSync(path.join(BATCH_DIR, `${filename}.json`), JSON.stringify(subset, null, 2))
}

const csvEscape = (v) => {
  if (v == null) return ''
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const header = [
  'batch', 'section', 'category', 'key', 'code', 'name', 'group',
  'publishedScore', 'computedScore', 'scoreWindowStart', 'scoreWindowYears',
  'cagr5', 'maxDD5', 'sd5',
  'entryDate', 'entryDD', 'entryZone', 'entryY1Win', 'entryY1Median', 'entryY3Win', 'entryY3Median',
  'firstIso', 'latestIso', 'latestNav', 'drawdownCount8', 'drawdownCount20',
  'deepestPeak', 'deepestTrough', 'deepestDepth', 'deepestDownDays', 'deepestRecoverFromLowDays', 'deepestRecoveryDays', 'deepestRecoveryYears', 'deepestOpen',
  'avgFromLowDays', 'medianFromLowDays', 'avgFromPeakDays', 'medianFromPeakDays',
  'rolling5Worst', 'rolling5NegativeShare', 'rolling3Worst', 'rolling3NegativeShare', 'ret2026',
  'dataDroppedSpikes', 'riskNote',
]
const rowsCsv = results.map((r) => {
  const deepest = r.majorDrawdowns?.[0] || {}
  return [
    r.batch, r.section, r.category, r.key, r.code, r.name, r.group,
    r.publishedScore, r.computedScore, r.scoreMetrics?.windowStart, r.scoreMetrics?.windowYears,
    r.scoreMetrics?.cagr, r.scoreMetrics?.maxDD, r.scoreMetrics?.sd,
    r.entryComputed?.asOf, r.entryComputed?.dd, r.entryComputed?.zone, r.entryComputed?.y1?.win, r.entryComputed?.y1?.median, r.entryComputed?.y3?.win, r.entryComputed?.y3?.median,
    r.first?.iso, r.latest?.iso, r.latest?.nav, r.drawdownCount8, r.drawdownCount20,
    deepest.peak, deepest.trough, deepest.depth, deepest.downDays, deepest.recoverFromLowDays, deepest.recoveryDays, deepest.recoveryYears, deepest.open,
    r.drawdownSummary?.avgFromLowDays, r.drawdownSummary?.medianFromLowDays, r.drawdownSummary?.avgFromPeakDays, r.drawdownSummary?.medianFromPeakDays,
    r.rolling5?.worst, r.rolling5?.negativeShare, r.rolling3?.worst, r.rolling3?.negativeShare, r.ret2026,
    r.dataQuality?.droppedSpikes?.length || 0, r.riskNote,
  ].map(csvEscape).join(',')
})
fs.writeFileSync(path.join(RESEARCH_DIR, 'all-funds.csv'), [header.join(','), ...rowsCsv].join('\n'))

console.log(`\nSaved ${results.length} funds to research/all-funds.json and research/all-funds.csv`)
console.log('Batches:', Object.entries(batchNames).map(([b, f]) => `${b}=${results.filter((r) => r.batch === b).length}`).join(', '))
