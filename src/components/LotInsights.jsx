// Separate insights section — reads the same cached data, does not touch the Monthly P&L view.
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, CardTitle, ChartTooltip } from './ui/index.jsx'
import { FUNDS } from '../lib/transactions.js'
import { loadNavHistory, buildLotMatrix, SHORT } from '../lib/monthlyPnl.js'
import { rupees, pct } from '../lib/format.js'
import {
  navIndexed, buyVsCurrent, avgBuyVsCurrent, unitsByMonth, investedVsValue,
  drawdowns, rollingReturns, gainDistribution, profitContribution, leaderboard,
  xirrByLot, ltcgEstimate, breakEven, sipConsistency, allocationDrift,
} from '../lib/lotAnalytics.js'
import {
  ResponsiveContainer, LineChart, Line, AreaChart, Area, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts'

const KEYS = Object.keys(FUNDS)
const tone = (v) => (v >= 0 ? 'text-[var(--growth)]' : 'text-red-500')
const signed = (v, digits = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}%`

function Chart({ children, height = 280 }) {
  return <div className="mt-3 w-full" style={{ height }}><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
}

export default function LotInsights() {
  const [matrix, setMatrix] = useState(null)
  const [source, setSource] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [windowSize, setWindowSize] = useState(2)

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true)
    else setLoading(true)
    setError('')
    try {
      const result = await loadNavHistory(force)
      setMatrix(buildLotMatrix(result))
      setSource(result.source)
    } catch (e) {
      setError(e?.message || 'Could not build the insights view.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])
  useEffect(() => { load(false) }, [load])

  const data = useMemo(() => {
    if (!matrix) return null
    return {
      nav: navIndexed(matrix),
      buyVs: buyVsCurrent(matrix),
      avg: avgBuyVsCurrent(matrix),
      units: unitsByMonth(matrix),
      invested: investedVsValue(matrix),
      dd: drawdowns(matrix),
      rolling: rollingReturns(matrix, windowSize),
      dist: gainDistribution(matrix),
      contribution: profitContribution(matrix),
      leaders: leaderboard(matrix),
      xirr: xirrByLot(matrix),
      ltcg: ltcgEstimate(matrix),
      breakEven: breakEven(matrix),
      sip: sipConsistency(matrix),
      allocation: allocationDrift(matrix),
    }
  }, [matrix, windowSize])

  if (loading) return <div className="p-10 text-center text-sm text-[var(--muted)]">Building insights from your cached NAV history…</div>
  if (error) return <Card><p className="text-sm text-red-500">{error}</p><Button className="mt-3" onClick={() => load(false)}>Try again</Button></Card>
  if (!data) return null

  const cards = [
    ['Portfolio XIRR', `${data.xirr.overall.toFixed(1)}%`, tone(data.xirr.overall)],
    ['Long-term tax (est.)', rupees(data.ltcg.tax, { compact: true }), ''],
    ['SIP consistency', `${data.sip.actual}/${data.sip.expected} months`, ''],
    ['Core vs target', `${data.allocation.corePct.toFixed(0)}% / ${data.allocation.targetCore}%`, tone(data.allocation.corePct - data.allocation.targetCore)],
    ['Portfolio drawdown', `${data.dd.portfolio.toFixed(1)}%`, 'text-red-500'],
  ]

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Deeper insights on the same buys</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Fund movements, costs, risk, tax and consistency — a separate view, built from your cached NAV history.</p>
          </div>
          <div className="no-print flex items-center gap-2">
            <Badge tone={source === 'fallback' || source === 'stale' ? 'accent' : 'growth'}>{source === 'live' ? 'Up-to-date NAVs' : source === 'stale' ? 'Cached NAVs' : 'Local NAVs'}</Badge>
            <Button onClick={() => load(true)} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh NAVs'}</Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map(([label, value, cls]) => (
          <div key={label} className="card p-4">
            <div className="text-xs text-[var(--muted)]">{label}</div>
            <div className={`mt-1 truncate text-lg font-extrabold ${cls}`}>{value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>1 · NAV race (first month = 100)</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">Which fund moved the most, regardless of how much you invested.</p>
          <Chart>
            <LineChart data={data.nav} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
              <YAxis domain={['auto', 'auto']} tick={{ stroke: 'var(--muted)', fontSize: 10 }} width={42} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v}`} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine y={100} stroke="var(--border)" strokeDasharray="3 3" />
              {KEYS.map((k) => <Line key={k} type="monotone" dataKey={k} name={SHORT[k]} stroke={FUNDS[k].color} strokeWidth={2} dot={{ r: 2 }} />)}
            </LineChart>
          </Chart>
        </Card>

        <Card>
          <CardTitle>2 · Buy NAV vs latest NAV</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">Each buy's price move since purchase — green up, red down.</p>
          <Chart>
            <BarChart data={data.buyVs} layout="vertical" margin={{ top: 4, right: 20, left: 4, bottom: 4 }}>
              <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(v) => `${v}%`} tick={{ stroke: 'var(--muted)', fontSize: 10 }} />
              <YAxis type="category" dataKey="label" width={110} tick={{ stroke: 'var(--muted)', fontSize: 9 }} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => signed(v)} />} />
              <ReferenceLine x={0} stroke="var(--border)" />
              <Bar dataKey="movePct" name="NAV move" radius={[0, 3, 3, 0]}>
                {data.buyVs.map((r, i) => <Cell key={i} fill={r.movePct >= 0 ? 'var(--chart-portfolio)' : '#ef4444'} />)}
              </Bar>
            </BarChart>
          </Chart>
        </Card>

        <Card>
          <CardTitle>3 · Average buy price vs current NAV</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">Your effective cost per unit against today's NAV, per fund.</p>
          <Chart height={250}>
            <BarChart data={data.avg} margin={{ top: 8, right: 8, left: 4, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 10 }} width={55} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => v.toFixed(2)} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="avgBuy" name="Avg buy NAV" fill="var(--chart-invested)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="current" name="Current NAV" fill="var(--chart-portfolio)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </Chart>
        </Card>

        <Card>
          <CardTitle>4 · Units accumulated by fund</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">How your holdings built up month by month.</p>
          <Chart height={250}>
            <AreaChart data={data.units} margin={{ top: 8, right: 8, left: 4, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 10 }} width={45} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => Number(v).toFixed(2)} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {KEYS.map((k) => <Area key={k} type="monotone" dataKey={k} name={SHORT[k]} stackId="1" stroke={FUNDS[k].color} fill={FUNDS[k].color} fillOpacity={0.35} />)}
            </AreaChart>
          </Chart>
        </Card>

        <Card>
          <CardTitle>5 · Invested vs portfolio value</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">The gap between these lines is your gain.</p>
          <Chart height={250}>
            <AreaChart data={data.invested} margin={{ top: 8, right: 8, left: 4, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(v) => rupees(v, { compact: true })} tick={{ stroke: 'var(--muted)', fontSize: 10 }} width={60} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="invested" name="Invested" stroke="var(--chart-invested)" fill="var(--accent-soft)" strokeWidth={2} />
              <Area type="monotone" dataKey="value" name="Value" stroke="var(--chart-portfolio)" fill="var(--growth-soft)" strokeWidth={2} />
            </AreaChart>
          </Chart>
        </Card>

        <Card>
          <CardTitle>6 · Max drawdown by fund</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">Worst peak-to-trough fall in the months you held it.</p>
          <Chart height={250}>
            <BarChart data={data.dd.funds} layout="vertical" margin={{ top: 8, right: 20, left: 4, bottom: 8 }}>
              <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(v) => `${v}%`} tick={{ stroke: 'var(--muted)', fontSize: 10 }} />
              <YAxis type="category" dataKey="name" width={110} tick={{ stroke: 'var(--muted)', fontSize: 10 }} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v}%`} />} />
              <Bar dataKey="maxDD" name="Max drawdown" fill="#ef4444" radius={[3, 0, 0, 3]} />
            </BarChart>
          </Chart>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>7 · Rolling return heatmap</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">NAV return over the last {windowSize} months, per fund. Darker green = stronger.</p>
          </div>
          <div className="no-print flex gap-1">
            {[1, 2, 3].map((w) => <Button key={w} variant={windowSize === w ? 'primary' : 'default'} onClick={() => setWindowSize(w)}>{w}M</Button>)}
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm tabular">
            <thead className="text-xs uppercase text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]"><th className="py-2 text-left">Month</th>{KEYS.map((k) => <th key={k} className="py-2 text-right">{SHORT[k]}</th>)}</tr>
            </thead>
            <tbody>
              {data.rolling.map((r) => (
                <tr key={r.month} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-1.5 text-left">{r.label}</td>
                  {KEYS.map((k) => {
                    const v = r[k]
                    const alpha = v === null ? 0 : Math.min(0.5, Math.abs(v) / 40)
                    return (
                      <td key={k} className="py-1.5 text-right" style={{ background: v === null ? undefined : `rgba(${v >= 0 ? '16,185,129' : '239,68,68'},${alpha / 2})` }}>
                        <span className={v === null ? 'text-[var(--muted)]' : tone(v)}>{v === null ? '—' : signed(v)}</span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>8 · Gain distribution of 30 lots</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">How many buys sit in each return band.</p>
          <Chart height={250}>
            <BarChart data={data.dist} margin={{ top: 8, right: 8, left: 4, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ stroke: 'var(--muted)', fontSize: 10 }} width={30} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v} lots`} />} />
              <Bar dataKey="count" name="Lots" fill="var(--chart-portfolio)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </Chart>
        </Card>

        <Card>
          <CardTitle>9 · Where the profit came from</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">Contribution by fund and by buy month.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Chart height={200}>
              <BarChart data={data.contribution.byFund} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis type="number" tickFormatter={(v) => rupees(v, { compact: true })} tick={{ stroke: 'var(--muted)', fontSize: 9 }} />
                <YAxis type="category" dataKey="name" width={95} tick={{ stroke: 'var(--muted)', fontSize: 9 }} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="value" name="Gain" radius={[0, 3, 3, 0]}>
                  {data.contribution.byFund.map((r, i) => <Cell key={i} fill={r.color} />)}
                </Bar>
              </BarChart>
            </Chart>
            <Chart height={200}>
              <BarChart data={data.contribution.byMonth} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 9 }} tickLine={false} axisLine={false} />
                <YAxis tickFormatter={(v) => rupees(v, { compact: true })} tick={{ stroke: 'var(--muted)', fontSize: 9 }} width={50} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="value" name="Gain" fill="var(--chart-portfolio)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </Chart>
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle>10 · Lot leaderboard (top 10)</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Your strongest buys, with holding period in the tooltip.</p>
        <Chart height={360}>
          <BarChart data={data.leaders.slice(0, 10)} layout="vertical" margin={{ top: 4, right: 20, left: 4, bottom: 4 }}>
            <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis type="number" tickFormatter={(v) => rupees(v, { compact: true })} tick={{ stroke: 'var(--muted)', fontSize: 10 }} />
            <YAxis type="category" dataKey="label" width={120} tick={{ stroke: 'var(--muted)', fontSize: 9 }} />
            <Tooltip content={<ChartTooltip valueFormatter={(v) => `${rupees(v)} · ${pct(data.leaders.find((l) => l.gain === v)?.gainPct || 0)}`} />} />
            <Bar dataKey="gain" name="Gain" radius={[0, 3, 3, 0]}>
              {data.leaders.slice(0, 10).map((r, i) => <Cell key={i} fill={r.color} />)}
            </Bar>
          </BarChart>
        </Chart>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Break-even NAV per fund</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">The NAV where that fund's total gain becomes zero.</p>
          <div className="mt-3 space-y-2">
            {data.breakEven.map((b) => (
              <div key={b.key} className="flex items-center justify-between gap-2 border-b border-[var(--border)] py-2 text-sm">
                <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: b.color }} />{b.name}</span>
                <span className="tabular text-xs text-[var(--muted)]">Break-even {b.breakEvenNav.toFixed(2)} · Now {b.currentNav.toFixed(2)}</span>
                <span className={`tabular text-sm font-semibold ${tone(b.gapPct)}`}>{signed(b.gapPct)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardTitle>Tax & consistency notes</CardTitle>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between border-b border-[var(--border)] py-1"><span>LTCG eligible lots (&gt;1yr, in profit)</span><strong>{data.ltcg.eligible}</strong></div>
            <div className="flex justify-between border-b border-[var(--border)] py-1"><span>Long-term gain</span><strong>{rupees(data.ltcg.longTermGain, { compact: true })}</strong></div>
            <div className="flex justify-between border-b border-[var(--border)] py-1"><span>Exemption used</span><strong>{rupees(data.ltcg.exempt, { compact: true })}</strong></div>
            <div className="flex justify-between border-b border-[var(--border)] py-1"><span>Taxable gain</span><strong>{rupees(data.ltcg.taxable, { compact: true })}</strong></div>
            <div className="flex justify-between border-b border-[var(--border)] py-1"><span>Est. tax @12.5%</span><strong className={tone(-data.ltcg.tax)}>{rupees(data.ltcg.tax, { compact: true })}</strong></div>
            <div className="flex justify-between border-b border-[var(--border)] py-1"><span>Months without a buy</span><strong>{data.sip.missing.length ? data.sip.missing.join(', ') : 'none'}</strong></div>
            <div className="flex justify-between py-1"><span>Current core / sector</span><strong>{data.allocation.corePct.toFixed(0)}% / {data.allocation.sectorPct.toFixed(0)}%</strong></div>
          </div>
        </Card>
      </div>
      <p className="px-1 text-xs text-[var(--muted)]">All figures are planning estimates from real buys and cached NAVs. XIRR on an 8-month history is volatile; LTCG assumes 12.5% above a ₹1.25 L exemption and only lots held over one year.</p>
    </div>
  )
}
