import React, { useMemo, useRef, useState } from 'react'
import { Upload, FileSpreadsheet, Search, Calculator, Loader2 } from 'lucide-react'
import { Button, Card, CardTitle, Input, Field } from './ui/index.jsx'
import { fetchScheme, searchFunds } from '../lib/mfApi.js'
import { xirr } from '../lib/xirr.js'
import { rupees, pct, parseDDMMYYYY, toISO, addMonthsISO, diffMonths } from '../lib/format.js'
import { readXlsx } from '../lib/xlsx.js'
import { project } from '../lib/calculator.js'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'

function splitLine(line, delimiter) {
  return line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, ''))
}

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }

const KNOWN_CODES = [
  { match: 'Motilal Oswal Large and Midcap', code: 147704 },
  { match: 'Nippon India Power & Infra', code: 118763 },
  { match: 'Parag Parikh Flexi Cap', code: 122639 },
  { match: 'SBI Healthcare Opportunities', code: 119783 },
]

function parseDate(value) {
  const s = String(value || '').trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const named = s.match(/^(\d{1,2})[\s\-/]+([A-Za-z]{3})[\s\-/]*(\d{2}|\d{4})$/)
  if (named && MONTHS[named[2].toLowerCase()] !== undefined) {
    let year = Number(named[3])
    if (year < 100) year += year < 50 ? 2000 : 1900
    return toISO(new Date(year, MONTHS[named[2].toLowerCase()], Number(named[1])))
  }
  const d = parseDDMMYYYY(s)
  return d ? toISO(d) : ''
}

function parseAmount(value) {
  const n = Number(String(value || '').replace(/[₹,\s]/g, ''))
  return Number.isFinite(n) ? Math.abs(n) : 0
}

function navOnOrBefore(rows, iso) {
  let answer = null
  for (const row of rows) {
    if (row.dateISO <= iso) answer = row
    else break
  }
  return answer
}

function daysBetween(a, b) {
  return (new Date(b).getTime() - new Date(a).getTime()) / 86400000
}

export default function ActualBuys() {
  const fileRef = useRef(null)
  const [text, setText] = useState('')
  const [rows, setRows] = useState([])
  const [mapping, setMapping] = useState({ date: 0, fund: 1, amount: 2, units: -1, nav: -1 })
  const [codes, setCodes] = useState({})
  const [suggestions, setSuggestions] = useState({})
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [projYears, setProjYears] = useState(15)
  const [projMonthly, setProjMonthly] = useState(9000)
  const [projStepUp, setProjStepUp] = useState(10)
  const [rateMode, setRateMode] = useState('past')
  const [customRate, setCustomRate] = useState(12)

  const applyRows = (parsed) => {
    if (!parsed.length) { setRows([]); return }
    setRows(parsed)
    const guess = (words, fallback) => {
      const idx = parsed[0].findIndex((h) => words.some((w) => String(h).toLowerCase().includes(w)))
      return idx >= 0 ? idx : fallback
    }
    const nextMapping = {
      date: guess(['date', 'trade', 'order'], 0),
      fund: guess(['fund', 'scheme', 'name'], 1),
      amount: guess(['amount', 'invest', 'value', 'pay'], 2),
      units: guess(['unit', 'qty', 'quantity'], -1),
      nav: guess(['nav', 'price', 'rate'], -1),
    }
    setMapping(nextMapping)
    const auto = {}
    for (const row of parsed.slice(1)) {
      const name = String(row[nextMapping.fund] || '')
      for (const known of KNOWN_CODES) {
        if (name.toLowerCase().includes(known.match.toLowerCase())) auto[name] = String(known.code)
      }
    }
    setCodes((prev) => ({ ...auto, ...prev }))
  }

  const processText = (value) => {
    setText(value)
    setResults([])
    const lines = value.split(/\r?\n/).filter((l) => l.trim())
    if (lines.length < 2) { setRows([]); return }
    const delimiter = (lines[0].match(/\t/g) || []).length > 0 ? '\t' : ','
    applyRows(lines.slice(0, 400).map((line) => splitLine(line, delimiter)))
  }

  const trades = useMemo(() => rows.slice(1).map((r) => ({
    date: parseDate(r[mapping.date]),
    fund: r[mapping.fund] || 'Unknown fund',
    amount: parseAmount(r[mapping.amount]),
    units: mapping.units >= 0 ? parseAmount(r[mapping.units]) : 0,
    nav: mapping.nav >= 0 ? parseAmount(r[mapping.nav]) : 0,
  })).filter((t) => t.date && t.amount > 0), [rows, mapping])

  const funds = useMemo(() => [...new Set(trades.map((t) => t.fund))], [trades])

  const findFund = async (fund) => {
    try {
      const list = await searchFunds(fund.replace(/direct|growth|regular/gi, '').trim())
      setSuggestions((prev) => ({ ...prev, [fund]: list.slice(0, 6) }))
    } catch (err) { setError(err.message || 'Search failed') }
  }

  const calculate = async () => {
    if (!trades.length) { setError('No valid trades found. Check the column mapping.'); return }
    setLoading(true)
    setError('')
    const out = []
    for (const fund of funds) {
      const code = codes[fund]
      if (!code) continue
      try {
        const scheme = await fetchScheme(code)
        if (!scheme.data.length) continue
        const list = trades.filter((t) => t.fund === fund).sort((a, b) => a.date.localeCompare(b.date))
        const firstDate = list[0].date
        let units = 0
        let invested = 0
        const flows = []
        for (const t of list) {
          const nav = t.nav || navOnOrBefore(scheme.data, t.date)?.nav
          if (!nav) continue
          units += t.units || t.amount / nav
          invested += t.amount
          flows.push({ amount: -t.amount, year: daysBetween(firstDate, t.date) / 365.25 })
        }
        const latest = scheme.data[scheme.data.length - 1]
        const value = units * latest.nav
        flows.push({ amount: value, year: daysBetween(firstDate, new Date()) / 365.25 })

        // Historical market return (5y CAGR from real NAVs) — used as the forward assumption.
        const fiveYearsAgo = addMonthsISO(latest.dateISO, -60)
        const windowStart = scheme.data.find((r) => r.dateISO >= fiveYearsAgo) || scheme.data[0]
        const windowYears = daysBetween(windowStart.dateISO, latest.dateISO) / 365.25
        const histCagr = windowYears > 0.5 ? (Math.pow(latest.nav / windowStart.nav, 1 / windowYears) - 1) * 100 : 0

        out.push({
          fund, code: scheme.code, schemeName: scheme.name, count: list.length,
          invested, units, value, profit: value - invested,
          absoluteReturn: invested ? (value - invested) / invested * 100 : 0,
          xirr: xirr(flows), latestNav: latest.nav, latestDate: latest.dateISO,
          histCagr, histYears: windowYears,
        })
      } catch (err) { setError(`Could not load ${fund}: ${err.message}`) }
    }
    const sortedDates = trades.map((t) => t.date).sort()
    if (sortedDates.length) {
      const span = Math.max(1, diffMonths(sortedDates[0], sortedDates[sortedDates.length - 1]) + 1)
      const historicMonthly = trades.reduce((s, t) => s + t.amount, 0) / span
      setProjMonthly(Math.max(0, Math.round(historicMonthly / 500) * 500))
    }
    setResults(out)
    setLoading(false)
  }

  const projection = useMemo(() => {
    if (!results.length) return null
    const marketValue = results.reduce((s, r) => s + r.value, 0)
    const rawRate = results.reduce((s, r) => s + r.value * (rateMode === 'past' ? r.histCagr : customRate), 0) / marketValue
    const rate = Math.max(-10, Math.min(25, rawRate))
    const hypothetical = project({
      years: projYears,
      monthly: projMonthly,
      oneTime: marketValue,
      stepUpPct: projStepUp,
      stepUpAmount: 0,
      annualReturn: rate,
      inflation: 6,
      overrides: {},
      returnOverrides: {},
    })
    return { marketValue, rate, hypothetical }
  }, [results, rateMode, customRate, projYears, projMonthly, projStepUp])

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
        <div className="flex items-start gap-3">
          <FileSpreadsheet size={18} className="mt-1 shrink-0 text-[var(--accent)]" />
          <div>
            <h2 className="text-lg font-bold">My actual buys</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Upload your Dhan MF order report <strong>directly as .xlsx</strong> (or save as CSV / paste the rows), map the columns, then match each fund to its mfapi.in scheme code. We compute XIRR on your <strong>real purchase dates</strong> using actual NAVs — not a hypothetical SIP.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>1 · Paste or upload your CSV</CardTitle>
          <input
            ref={fileRef} type="file" accept=".csv,.xlsx,text/csv,text/plain" className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              setError('')
              if (/\.xlsx$/i.test(file.name)) {
                try {
                  const parsed = await readXlsx(file)
                  setText('')
                  setResults([])
                  applyRows(parsed.slice(0, 400))
                } catch (err) { setError(err.message || 'Could not read this .xlsx file.') }
              } else {
                const reader = new FileReader()
                reader.onload = () => processText(String(reader.result || ''))
                reader.readAsText(file)
              }
            }}
          />
          <Button onClick={() => fileRef.current?.click()}><Upload size={14} /> Upload .xlsx / .csv</Button>
        </div>
        <textarea
          className="input mt-3 h-40 font-mono text-xs"
          placeholder={'Paste rows like:\nDate,Fund Name,Amount,Units,NAV\n15-06-2025,Parag Parikh Flexi Cap Direct Growth,10000,....,....'}
          value={text}
          onChange={(e) => processText(e.target.value)}
        />
        {rows.length > 0 && (
          <>
            <div className="mt-4 text-xs font-bold tracking-wide text-[var(--accent)]">2 · MAP YOUR COLUMNS</div>
            <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[['date', 'Date'], ['fund', 'Fund name'], ['amount', 'Amount (₹)'], ['units', 'Units (optional)'], ['nav', 'NAV (optional)']].map(([key, label]) => (
                <label key={key} className="text-xs">
                  <span className="mb-1 block font-semibold text-[var(--muted)]">{label}</span>
                  <select
                    className="input h-9 text-xs"
                    value={mapping[key]}
                    onChange={(e) => setMapping({ ...mapping, [key]: Number(e.target.value) })}
                  >
                    <option value={-1}>Not present</option>
                    {rows[0].map((h, i) => <option key={i} value={i}>{i + 1}. {h || '(no header)'}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-xs">
                <tbody>
                  {rows.slice(0, 5).map((r, i) => (
                    <tr key={i} className="border-b border-[var(--border)]">
                      {r.map((cell, j) => <td key={j} className="px-2 py-1 whitespace-nowrap text-[var(--muted)]">{cell}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">Found {trades.length} valid trades across {funds.length} fund(s).</p>
          </>
        )}
      </Card>

      {funds.length > 0 && (
        <Card>
          <CardTitle>3 · Match each fund to its scheme code</CardTitle>
          <div className="mt-3 space-y-3">
            {funds.map((fund) => (
              <div key={fund} className="rounded-xl bg-[var(--surface-2)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 text-sm font-semibold">{fund}</div>
                  <div className="flex gap-2">
                    <Button onClick={() => findFund(fund)}><Search size={14} /> Find</Button>
                    <Input className="h-9 w-28" placeholder="Code" value={codes[fund] || ''} onChange={(e) => setCodes({ ...codes, [fund]: e.target.value })} />
                  </div>
                </div>
                {suggestions[fund]?.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {suggestions[fund].map((s) => (
                      <button key={s.schemeCode} className="block w-full truncate rounded-lg px-2 py-1 text-left text-xs hover:bg-[var(--surface)]" onClick={() => setCodes({ ...codes, [fund]: String(s.schemeCode) })}>
                        {s.schemeCode} · {s.schemeName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <Button variant="primary" className="mt-4" onClick={calculate} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Calculator size={15} />} Calculate my actual returns
          </Button>
          {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
        </Card>
      )}

      {results.length > 0 && (
        <Card>
          <CardTitle>Your actual returns</CardTitle>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm tabular">
              <thead className="text-xs uppercase text-[var(--muted)]">
                <tr className="border-b border-[var(--border)]">
                  <th className="py-2 text-left">Fund</th><th className="py-2 text-right">Buys</th>
                  <th className="py-2 text-right">Invested</th><th className="py-2 text-right">Current value</th>
                  <th className="py-2 text-right">Profit</th><th className="py-2 text-right">Abs return</th>
                  <th className="py-2 text-right">XIRR</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.code} className="border-b border-[var(--border)] last:border-0">
                    <td className="py-2"><div className="max-w-[240px] truncate font-semibold">{r.fund}</div><div className="text-xs text-[var(--muted)]">NAV {r.latestNav} as of {r.latestDate}</div></td>
                    <td className="py-2 text-right">{r.count}</td>
                    <td className="py-2 text-right" data-money>{rupees(r.invested, { compact: true })}</td>
                    <td className="py-2 text-right font-bold" data-money>{rupees(r.value, { compact: true })}</td>
                    <td className={`py-2 text-right ${r.profit >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`} data-money>{rupees(r.profit, { compact: true })}</td>
                    <td className={`py-2 text-right ${r.absoluteReturn >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>{r.absoluteReturn >= 0 ? '↑' : '↓'} {pct(r.absoluteReturn)}</td>
                    <td className={`py-2 text-right ${r.xirr >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>{r.xirr >= 0 ? '↑' : '↓'} {pct(r.xirr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-[var(--muted)]">XIRR uses your actual transaction dates and the latest available NAV. Educational estimate only.</p>
        </Card>
      )}

      {projection && (
        <Card>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Forward projection from your actual portfolio</CardTitle>
              <p className="mt-1 text-xs text-[var(--muted)]">Starts from today's market value, then adds your SIP. The return assumption is derived from your funds' past NAV data.</p>
            </div>
            <div className="no-print flex gap-2">
              <Button variant={rateMode === 'past' ? 'primary' : 'default'} onClick={() => setRateMode('past')}>Past data</Button>
              <Button variant={rateMode === 'custom' ? 'primary' : 'default'} onClick={() => setRateMode('custom')}>Custom</Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Current market value"><div className="text-lg font-bold" data-money>{rupees(projection.marketValue, { compact: true })}</div></Field>
            <Field label="Next (years)"><Input type="number" min={1} max={40} value={projYears} onChange={(e) => setProjYears(Math.max(1, Math.min(40, Number(e.target.value) || 1)))} /></Field>
            <Field label="Monthly SIP (₹)"><Input type="number" min={0} step={500} value={projMonthly} onChange={(e) => setProjMonthly(Number(e.target.value))} /></Field>
            <Field label="Yearly step-up (%)"><Input type="number" min={0} max={30} value={projStepUp} onChange={(e) => setProjStepUp(Number(e.target.value))} /></Field>
            <Field label={rateMode === 'past' ? 'Assumed return (past data)' : 'Custom return (%)'}>
              {rateMode === 'past'
                ? <div className="text-lg font-bold text-[var(--growth)]">{pct(projection.rate)}</div>
                : <Input type="number" min={-10} max={25} step={0.5} value={customRate} onChange={(e) => setCustomRate(Number(e.target.value))} />}
            </Field>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            {[
              ['Projected portfolio', projection.hypothetical.final],
              ['Future SIP added', projection.hypothetical.invested - projection.marketValue],
              ['Total invested', projection.hypothetical.invested],
              ['Profit', projection.hypothetical.profit],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[var(--surface-2)] p-3">
                <div className="text-xs text-[var(--muted)]">{label}</div>
                <div className="mt-1 text-xl font-extrabold" data-money>{rupees(value, { compact: true })}</div>
              </div>
            ))}
          </div>

          <div className="mt-5 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projection.hypothetical.series.map((s) => ({ ...s, value: Math.round(s.value), invested: Math.round(s.invested) }))} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
                <Tooltip formatter={(v) => rupees(v)} labelFormatter={(l) => `Month ${l}`} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="invested" name="Invested" stroke="var(--chart-invested)" fill="var(--accent-soft)" strokeWidth={2} />
                <Area type="monotone" dataKey="value" name="Portfolio" stroke="var(--chart-portfolio)" fill="var(--growth-soft)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">Past performance does not guarantee future returns. This is a planning estimate, not advice.</p>
        </Card>
      )}
    </div>
  )
}
