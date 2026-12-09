import React, { useEffect, useMemo, useState } from 'react'
import { Card, CardTitle, Badge, Button, Input, Field, ChartTooltip } from './ui/index.jsx'
import { FUNDS, fetchLatestNavs, computeLots } from '../lib/transactions.js'
import { monthlyReturnsFromScheme, bootstrapForecast, loadScheme } from '../lib/forecast.js'
import { rupees, pct } from '../lib/format.js'
import { ResponsiveContainer, AreaChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine } from 'recharts'

export default function FundForecast() {
  const [fundKey, setFundKey] = useState('SBIH')
  const [years, setYears] = useState(10)
  const [target, setTarget] = useState('')
  const [sims, setSims] = useState(1000)
  const [navs, setNavs] = useState(null)
  const [scheme, setScheme] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchLatestNavs().then(setNavs).catch(() => setNavs({})) }, [])
  useEffect(() => {
    let alive = true
    setLoading(true)
    loadScheme(FUNDS[fundKey].code).then((s) => { if (alive) { setScheme(s); setLoading(false) } }).catch(() => { if (alive) { setScheme(null); setLoading(false) } })
    return () => { alive = false }
  }, [fundKey])

  const lots = useMemo(() => (navs ? computeLots(navs) : []), [navs])
  const fundLots = useMemo(() => lots.filter((l) => l.fund === fundKey), [lots, fundKey])
  const currentValue = fundLots.reduce((s, l) => s + l.value, 0)
  const investedSoFar = fundLots.reduce((s, l) => s + l.amount, 0)
  const distinctMonths = new Set(fundLots.map((l) => l.isoDate.slice(0, 7))).size || 1
  const monthly = distinctMonths ? investedSoFar / distinctMonths : 0

  const returns = useMemo(() => (scheme ? monthlyReturnsFromScheme(scheme, 60) : []), [scheme])
  const result = useMemo(() => {
    if (!returns.length || !currentValue) return null
    return bootstrapForecast({
      returns,
      currentValue,
      monthly,
      years,
      sims,
      target: Number(target) || 0,
      seed: FUNDS[fundKey].code + years * 31 + sims,
    })
  }, [returns, currentValue, monthly, years, target, sims, fundKey])

  const navHistory = useMemo(() => {
    if (!scheme) return []
    const byMonth = {}
    for (const row of scheme.data || []) if (row.dateISO) byMonth[row.dateISO.slice(0, 7)] = row.nav
    return Object.keys(byMonth).sort().slice(-60).map((k) => ({ date: k, nav: byMonth[k] }))
  }, [scheme])

  const hasTarget = Number(target) > 0
  const verdict = !result ? '' : !hasTarget
    ? 'Set a target corpus above to see whether this fund’s history makes it likely.'
    : result.probability >= 70
      ? 'Continue — your pattern has a strong chance of reaching the target if this fund behaves like its past.'
      : result.probability >= 40
        ? 'Cautious — the outcome is finely balanced. Consider a smaller top-up or a longer horizon.'
        : 'Slow down — based on this fund’s own history, this target is unlikely. Revisit the goal or the fund.'

  const milestones = result ? [1, 3, 5, 10, 15, 20].filter((y) => y <= years).map((y) => ({
    year: y,
    p10: result.bands[y * 12]?.p10 || 0,
    p50: result.bands[y * 12]?.p50 || 0,
    p90: result.bands[y * 12]?.p90 || 0,
  })) : []

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Fund forecast — simulation from real NAV history</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Pick one fund. The model resamples that fund's actual monthly returns thousands of times, applying your real monthly buying pattern. No invented returns.</p>
          </div>
          <Badge tone="growth">Bootstrap · {sims.toLocaleString('en-IN')} paths</Badge>
        </div>
      </Card>

      <Card>
        <CardTitle>Set up the simulation</CardTitle>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(FUNDS).map(([key, f]) => (
            <button key={key} onClick={() => setFundKey(key)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${fundKey === key ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] text-[var(--muted)]'}`}>
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: f.color }} />{f.name}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <Field label="Years ahead"><Input type="number" min={1} max={40} value={years} onChange={(e) => setYears(Math.max(1, Math.min(40, Number(e.target.value) || 1)))} /></Field>
          <Field label="Target corpus (₹)" moneyValue={target}><Input type="number" min={0} value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
          <Field label="Simulations"><select className="input" value={sims} onChange={(e) => setSims(Number(e.target.value))}><option value={500}>500</option><option value={1000}>1,000</option><option value={2000}>2,000</option></select></Field>
          <div className="flex items-end text-xs text-[var(--muted)]">Your pattern: {rupees(monthly)}/mo · you hold {rupees(currentValue, { compact: true })} today</div>
        </div>
      </Card>

      {loading && <div className="p-6 text-center text-sm text-[var(--muted)]">Loading fund history…</div>}
      {!loading && !result && <div className="p-6 text-center text-sm text-red-500">Not enough NAV history for this fund.</div>}

      {result && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ['Median outcome', result.median],
              ['10th–90th range', null],
              ['Chance of target', null],
              ['Worst drawdown', null],
            ].map(([label, value]) => (
              <div key={label} className="card p-4">
                <div className="text-xs text-[var(--muted)]">{label}</div>
                <div className="mt-1 text-lg font-extrabold" data-money>
                  {label === '10th–90th range' ? `${rupees(result.low, { compact: true })} – ${rupees(result.high, { compact: true })}`
                    : label === 'Chance of target' ? (target ? pct(result.probability, 0) : 'Set a target')
                      : label === 'Worst drawdown' ? pct(result.worstDrawdown, 0)
                        : rupees(value, { compact: true })}
                </div>
              </div>
            ))}
          </div>

          <Card className={hasTarget && result && result.probability < 40 ? 'border-red-500/40' : ''}>
            <CardTitle>Verdict</CardTitle>
            <p className="mt-2 text-sm">{verdict}</p>
            <p className="mt-2 text-xs text-[var(--muted)]">This is a simulation of past behaviour, not a prediction. It cannot see future market regimes, fees or taxes.</p>
          </Card>

          <Card>
            <CardTitle>Forecast fan — {FUNDS[fundKey].name}</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">Dark band = middle 50% of outcomes. Light band = 10th–90th percentile. Line = median.</p>
            <div className="mt-3 h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={result.bands.map((b) => ({ ...b, median: Math.round(b.p50) }))} margin={{ top: 10, right: 12, left: 4, bottom: 16 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={40} tickFormatter={(m) => `${Math.round(m / 12)}y`} label={{ value: 'Years ahead →', position: 'insideBottom', offset: -10, fill: 'var(--muted)', fontSize: 11 }} />
                  <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={72} />
                  <Tooltip content={<ChartTooltip valueFormatter={(v) => (Array.isArray(v) ? `${rupees(v[0], { compact: true })} – ${rupees(v[1], { compact: true })}` : rupees(v))} labelFormatter={(m) => `Month ${m}`} />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="band" name="10th–90th" stroke="none" fill="var(--accent)" fillOpacity={0.16} />
                  <Area type="monotone" dataKey="inner" name="25th–75th" stroke="none" fill="var(--chart-portfolio)" fillOpacity={0.28} />
                  <Line type="monotone" dataKey="median" name="Median" stroke="var(--chart-portfolio)" dot={false} strokeWidth={2.5} />
                  {target > 0 && <ReferenceLine y={Number(target)} stroke="var(--warn)" strokeDasharray="5 4" label="Target" />}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardTitle>The fund's real NAV history (last 5 years)</CardTitle>
              <div className="mt-3 h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={navHistory} margin={{ top: 8, right: 8, left: 4, bottom: 8 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={40} />
                    <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} domain={['auto', 'auto']} width={60} />
                    <Tooltip content={<ChartTooltip valueFormatter={(v) => `₹${Number(v).toFixed(2)}`} />} />
                    <Area type="monotone" dataKey="nav" name="NAV" stroke="var(--chart-invested)" fill="var(--accent-soft)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">{returns.length} real monthly returns were resampled to build the forecast.</p>
            </Card>

            <Card>
              <CardTitle>Milestones from the simulation</CardTitle>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm tabular">
                  <thead className="text-xs uppercase text-[var(--muted)]">
                    <tr className="border-b border-[var(--border)]"><th className="py-2 text-left">Year</th><th className="py-2 text-right">P10</th><th className="py-2 text-right">Median</th><th className="py-2 text-right">P90</th></tr>
                  </thead>
                  <tbody>
                    {milestones.map((r) => (
                      <tr key={r.year} className="border-b border-[var(--border)] last:border-0">
                        <td className="py-2 font-semibold">{r.year}y</td>
                        <td className="py-2 text-right" data-money>{rupees(r.p10, { compact: true })}</td>
                        <td className="py-2 text-right font-bold" data-money>{rupees(r.p50, { compact: true })}</td>
                        <td className="py-2 text-right" data-money>{rupees(r.p90, { compact: true })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-[var(--muted)]">Currently invested in this fund: {rupees(investedSoFar, { compact: true })} · monthly pattern: {rupees(monthly)}.</p>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
