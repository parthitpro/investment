import React, { useEffect, useMemo, useState } from 'react'
import { Search, Plus, Trash2, Star, ArrowRight } from 'lucide-react'
import { Button, Card, CardTitle, Input, Field, Badge, ChartTooltip } from './ui/index.jsx'
import { searchFunds, fetchScheme } from '../lib/mfApi.js'
import { backtest } from '../lib/backtest.js'
import { DEFAULT_PORTFOLIO } from '../lib/portfolio.js'
import { rupees, pct, toISO, addMonthsISO } from '../lib/format.js'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'

const WATCH_KEY = 'wealthpath:watchlist'
const COLORS = ['#7c3aed', '#ff6b4a', '#f59e0b', '#00806c', '#06b6d4', '#ec4899']

function fiveYearsAgo() {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 5)
  return toISO(d)
}

function cagrFor(data, years) {
  if (!data.length) return 0
  const last = data[data.length - 1]
  const cut = addMonthsISO(last.dateISO, -years * 12)
  const start = data.find((r) => r.dateISO >= cut) || data[0]
  const span = (new Date(last.dateISO) - new Date(start.dateISO)) / 86400000 / 365.25
  return span > 0.2 ? (Math.pow(last.nav / start.nav, 1 / span) - 1) * 100 : 0
}

export default function FuturePicks() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [candidate, setCandidate] = useState(null)
  const [selected, setSelected] = useState(DEFAULT_PORTFOLIO.map((f) => f.id))
  const [startDate, setStartDate] = useState(fiveYearsAgo)
  const [sip, setSip] = useState('')
  const [lump, setLump] = useState('')
  const [personalData, setPersonalData] = useState({})
  const [watchlist, setWatchlist] = useState(() => {
    try { return JSON.parse(localStorage.getItem(WATCH_KEY) || '[]') } catch { return [] }
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    localStorage.setItem(WATCH_KEY, JSON.stringify(watchlist))
  }, [watchlist])

  useEffect(() => {
    let cancelled = false
    Promise.all(DEFAULT_PORTFOLIO.map(async (f) => {
      try { return [f.id, await fetchScheme(f.code)] } catch { return [f.id, null] }
    })).then((pairs) => {
      if (!cancelled) setPersonalData(Object.fromEntries(pairs.filter(([, v]) => v)))
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); return }
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const list = await searchFunds(query)
        if (!cancelled) setResults(list.slice(0, 10))
      } catch (err) { if (!cancelled) setError(err.message) }
    }, 300)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [query])

  const loadCandidate = async (fund) => {
    setLoading(true)
    setError('')
    try {
      const scheme = await fetchScheme(fund.schemeCode)
      if (!scheme.data.length) throw new Error('No NAV history for this fund.')
      setCandidate(scheme)
      setQuery('')
      setResults([])
    } catch (err) { setError(err.message || 'Could not load fund') }
    setLoading(false)
  }

  const rows = useMemo(() => {
    const list = []
    if (candidate) list.push({ id: 'candidate', name: candidate.name, category: candidate.category, code: candidate.code, scheme: candidate, color: COLORS[0] })
    DEFAULT_PORTFOLIO.filter((f) => selected.includes(f.id)).forEach((f, i) => {
      const scheme = personalData[f.id]
      if (scheme) list.push({ id: f.id, name: f.short, category: f.category, code: f.code, scheme, color: COLORS[(i + 1) % COLORS.length] })
    })
    return list
  }, [candidate, selected, personalData])

  const analysis = useMemo(() => rows.map((r) => {
    const navStart = r.scheme.data.find((x) => x.dateISO >= startDate) || r.scheme.data[0]
    const lastNav = r.scheme.data[r.scheme.data.length - 1]
    const lumpFinal = navStart ? lump * (lastNav.nav / navStart.nav) : 0
    const sipResult = backtest({ data: r.scheme.data, startDate, monthly: sip, oneTime: 0, stepUpPct: 0, stepUpAmount: 0 })
    return {
      ...r,
      lumpFinal,
      lumpReturn: lump ? (lumpFinal - lump) / lump * 100 : 0,
      sip: sipResult,
      cagr1: cagrFor(r.scheme.data, 1),
      cagr3: cagrFor(r.scheme.data, 3),
      cagr5: cagrFor(r.scheme.data, 5),
    }
  }), [rows, startDate, sip, lump])

  const lumpData = useMemo(() => {
    const max = Math.max(...analysis.map((a) => a.scheme.data.length), 0)
    return Array.from({ length: max }, (_, i) => {
      const row = { index: i }
      analysis.forEach((a, j) => {
        const nav = a.scheme.data[i]
        const first = a.scheme.data[0]
        row[`l${j}`] = first && nav ? Math.round(lump * nav.nav / first.nav) : 0
      })
      return row
    })
  }, [analysis, lump])

  const sipData = useMemo(() => {
    const max = Math.max(...analysis.map((a) => a.sip?.series.length || 0), 0)
    return Array.from({ length: max }, (_, i) => {
      const row = { month: i + 1 }
      analysis.forEach((a, j) => { row[`s${j}`] = Math.round(a.sip?.series[i]?.value || 0) })
      return row
    })
  }, [analysis])

  const fitNote = useMemo(() => {
    if (!candidate) return ''
    const cat = candidate.category.toLowerCase()
    const chosen = DEFAULT_PORTFOLIO.filter((f) => selected.includes(f.id))
    const overlaps = chosen.filter((f) => {
      const a = f.category.toLowerCase()
      return (cat.includes('sectoral') && a.includes('sectoral')) ||
        (cat.includes('flexi') && a.includes('flexi')) ||
        (cat.includes('large') && a.includes('large'))
    })
    const sectorCount = chosen.filter((f) => /sectoral|thematic/i.test(f.category)).length + (cat.includes('sectoral') ? 1 : 0)
    if (overlaps.length >= 2) return `This fund overlaps strongly with ${overlaps.length} of your funds (${overlaps.map((f) => f.short).join(', ')}). It adds more of the same exposure rather than diversification.`
    if (cat.includes('sectoral') || cat.includes('thematic')) return `This is a sector/thematic fund. With it, sector funds would be ${sectorCount} of your compared funds — keep a small, deliberate allocation and rebalance yearly.`
    if (cat.includes('flexi') || cat.includes('international')) return `This adds diversification: a different category from most of your current funds. A modest allocation could reduce concentration in your sector funds.`
    return `This fund brings a category that is different from most of your current holdings — useful for spreading risk. Check the numbers below before deciding.`
  }, [candidate, selected])

  const toggle = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
        <div className="flex items-start gap-3">
          <Star size={18} className="mt-1 shrink-0 text-[var(--accent)]" />
          <div>
            <h2 className="text-lg font-bold">Next investment — compare before you commit</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Pick one fund you're considering, compare it with your own funds on the same timeline, then decide if it deserves a place in your portfolio.</p>
          </div>
        </div>
      </Card>

      <Card>
        <CardTitle>1 · Choose a candidate fund</CardTitle>
        <div className="relative mt-3">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <Input className="pl-9" placeholder="Search any mutual fund (e.g. HDFC, SBI, Parag)" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {results.length > 0 && (
          <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-[var(--border)] p-1">
            {results.map((f) => (
              <button key={f.schemeCode} className="flex w-full items-center justify-between gap-2 rounded-lg p-2 text-left text-sm hover:bg-[var(--surface-2)]" onClick={() => loadCandidate(f)}>
                <span className="truncate">{f.schemeName}</span>
                <Badge tone={/direct/i.test(f.schemeName) ? 'growth' : 'accent'}>{/direct/i.test(f.schemeName) ? 'Direct' : 'Regular'}</Badge>
              </button>
            ))}
          </div>
        )}
        {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
        {candidate && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-2)] p-3">
            <div className="min-w-0">
              <div className="truncate font-semibold">{candidate.name}</div>
              <div className="text-xs text-[var(--muted)]">{candidate.category} · {candidate.code} · NAV as of {candidate.data[candidate.data.length - 1]?.dateISO}</div>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => setWatchlist((prev) => (prev.some((w) => w.code === candidate.code) ? prev : [...prev, { code: candidate.code, name: candidate.name }]))}><Plus size={14} /> Save</Button>
              <Button onClick={() => setCandidate(null)}>Clear</Button>
            </div>
          </div>
        )}
        {watchlist.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {watchlist.map((w) => (
              <span key={w.code} className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2 py-1 text-xs">
                <button onClick={() => loadCandidate({ schemeCode: w.code })}>{w.name.slice(0, 28)}</button>
                <button onClick={() => setWatchlist((prev) => prev.filter((x) => x.code !== w.code))} aria-label="Remove"><Trash2 size={12} /></button>
              </span>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>2 · Compare with your funds</CardTitle>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEFAULT_PORTFOLIO.map((f) => (
            <button key={f.id} onClick={() => toggle(f.id)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${selected.includes(f.id) ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] text-[var(--muted)]'}`}>
              {f.short}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Start date"><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></Field>
          <Field label="Monthly SIP (₹)" moneyValue={sip}><Input type="number" min={0} step={500} value={sip} onChange={(e) => setSip(e.target.value)} /></Field>
          <Field label="Lump sum (₹)" moneyValue={lump}><Input type="number" min={0} step={1000} value={lump} onChange={(e) => setLump(e.target.value)} /></Field>
          <div className="flex items-end text-xs text-[var(--muted)]">{candidate ? `Comparing ${analysis.length} funds` : 'Add a candidate to begin'}</div>
        </div>
      </Card>

      {candidate && (
        <>
          <Card>
            <div className="flex items-start gap-2 rounded-xl bg-[var(--accent-soft)] p-3 text-sm">
              <ArrowRight size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
              <p>{fitNote}</p>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">If you invest {rupees(sip)}/month here, your new monthly split becomes {rupees(10000 + sip)} total ({pct(sip / (10000 + sip) * 100, 0)} to the new fund).</p>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardTitle>₹{lump.toLocaleString('en-IN')} lump sum, normalised growth</CardTitle>
              <div className="mt-3 h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lumpData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="index" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={30} tickFormatter={(v) => `${Math.round(v / 12)}y`} />
                    <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={65} />
                    <Tooltip content={<ChartTooltip labelFormatter={(v) => `Month ${v}`} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {analysis.map((a, i) => <Line key={a.id} type="monotone" dataKey={`l${i}`} name={a.name} stroke={a.color} dot={false} strokeWidth={2} />)}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card>
              <CardTitle>{rupees(sip)}/month SIP, same period</CardTitle>
              <div className="mt-3 h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sipData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={30} tickFormatter={(v) => `${Math.round(v / 12)}y`} />
                    <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={65} />
                    <Tooltip content={<ChartTooltip labelFormatter={(v) => `Month ${v}`} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {analysis.map((a, i) => <Line key={a.id} type="monotone" dataKey={`s${i}`} name={a.name} stroke={a.color} dot={false} strokeWidth={2} />)}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card>
            <CardTitle>Numbers side by side</CardTitle>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm tabular">
                <thead className="text-xs uppercase text-[var(--muted)]">
                  <tr className="border-b border-[var(--border)]">
                    <th className="py-2 text-left">Fund</th><th className="py-2 text-left">Category</th>
                    <th className="py-2 text-right">Lump →</th><th className="py-2 text-right">Lump return</th>
                    <th className="py-2 text-right">SIP →</th><th className="py-2 text-right">SIP XIRR</th>
                    <th className="py-2 text-right">Max DD</th><th className="py-2 text-right">1y / 3y / 5y</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.map((a) => (
                    <tr key={a.id} className="border-b border-[var(--border)] last:border-0">
                      <td className="py-2"><div className="max-w-[220px] truncate font-semibold">{a.name}</div>{a.id === 'candidate' && <Badge>Candidate</Badge>}</td>
                      <td className="py-2 text-xs text-[var(--muted)]">{a.category}</td>
                      <td className="py-2 text-right" data-money>{rupees(a.lumpFinal, { compact: true })}</td>
                      <td className={`py-2 text-right ${a.lumpReturn >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>{pct(a.lumpReturn)}</td>
                      <td className="py-2 text-right font-bold" data-money>{rupees(a.sip?.final || 0, { compact: true })}</td>
                      <td className="py-2 text-right">{pct(a.sip?.xirr || 0)}</td>
                      <td className="py-2 text-right">{pct(a.sip?.maxDrawdown || 0)}</td>
                      <td className="py-2 text-right text-xs">{pct(a.cagr1, 0)} / {pct(a.cagr3, 0)} / {pct(a.cagr5, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">Past returns are not a promise. Use this to judge fit and risk, not to chase the highest line.</p>
          </Card>
        </>
      )}
    </div>
  )
}
