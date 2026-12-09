// Add-on: effect on every individual MF buy, month by month, from purchase to today.
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, CardTitle, ChartTooltip } from './ui/index.jsx'
import HoverInspector, { InspectorPanel, InspectorBoundary, lotInspection } from './HoverInspector.jsx'
import { FUNDS } from '../lib/transactions.js'
import { loadNavHistory, buildLotMatrix, monthLabel, SHORT } from '../lib/monthlyPnl.js'
import { rupees } from '../lib/format.js'
import {
  ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, LineChart, Line, AreaChart, Area, ReferenceLine,
} from 'recharts'

const tone = (v) => (v >= 0 ? 'text-[var(--growth)]' : 'text-red-500')
const sign = (v) => (v >= 0 ? '+' : '−')

function MiniTrend({ lot, mode = 'line', fmt, onPin }) {
  const [hover, setHover] = useState(null)
  const rows = lot.series
  const vals = rows.map((r) => (mode === 'line' ? r.gain : r.momGain))
  if (!vals.length) return null
  const w = 108
  const h = 28
  const pad = 2
  const min = Math.min(0, ...vals)
  const max = Math.max(0, ...vals)
  const span = max - min || 1
  const x = (i) => pad + i * (w - 2 * pad) / Math.max(1, vals.length - 1)
  const y = (v) => h - pad - ((v - min) / span) * (h - 2 * pad)
  const base = y(0)
  const up = 'var(--chart-portfolio)'
  const down = '#ef4444'
  const last = vals.length - 1
  const color = vals[last] >= 0 ? up : down
  const bw = (w - 2 * pad) / vals.length

  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - box.left) / w))
    setHover(Math.round(ratio * last))
  }
  const hoveredRow = hover !== null ? rows[hover] : null
  const hoveredVal = hover !== null ? vals[hover] : null
  const tipLeft = hover === null ? 0 : Math.max(28, Math.min(w - 28, x(hover)))
  const fmtVal = (v) => `${v >= 0 ? '+' : '−'}${rupees(Math.abs(v), { compact: true })}`

  return (
    <div
      className="relative inline-block cursor-pointer"
      style={{ width: w, height: h }}
      onClick={() => { if (onPin && fmt) onPin(lotInspection(lot, fmt)) }}
    >
      <svg width={w} height={h} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {mode === 'bars' ? (
          <>
            <line x1={0} y1={base} x2={w} y2={base} stroke="var(--border)" strokeWidth={1} />
            {vals.map((v, i) => (
              <rect
                key={i}
                x={x(i) - bw * 0.32}
                y={v >= 0 ? y(v) : base}
                width={Math.max(1, bw * 0.64)}
                height={Math.max(0.6, Math.abs(y(v) - base))}
                fill={v >= 0 ? up : down}
                opacity={hover === null || hover === i ? 1 : 0.35}
                stroke={hover === i ? 'var(--text)' : 'none'}
                strokeWidth={hover === i ? 1 : 0}
                className="transition-all duration-150"
              />
            ))}
          </>
        ) : (
          <>
            <line x1={0} y1={base} x2={w} y2={base} stroke="var(--border)" strokeWidth={1} />
            <polyline
              points={vals.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
              fill="none"
              stroke={color}
              strokeWidth={1.6}
              strokeLinejoin="round"
              className="transition-all duration-150"
            />
            <circle cx={x(last)} cy={y(vals[last])} r={2} fill={color} className="transition-all duration-150" />
            {hover !== null && (
              <>
                <line x1={x(hover)} y1={0} x2={x(hover)} y2={h} stroke="var(--muted)" strokeDasharray="2 2" strokeWidth={1} />
                <circle cx={x(hover)} cy={y(vals[hover])} r={3.2} fill={color} stroke="var(--surface)" strokeWidth={1.2} />
              </>
            )}
          </>
        )}
      </svg>
      {hoveredRow && (
        <div
          className="card pointer-events-none absolute top-0 z-20 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 text-[10px] shadow-lg"
          style={{ left: tipLeft }}
        >
          <span className="text-[var(--muted)]">{monthLabel(hoveredRow.month)}</span>{' '}
          <strong className={tone(hoveredVal)}>{fmtVal(hoveredVal)}</strong>
        </div>
      )}
    </div>
  )
}

function CohortTooltip({ active, payload, label, fmt }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="card min-w-[200px] px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-[var(--muted)]">{label} · {row.count} buys</div>
      <div className="flex items-center justify-between gap-4 py-0.5">
        <span className="text-[var(--muted)]">Total cost</span>
        <span className="tabular font-semibold" data-money>{rupees(row.cost)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 py-0.5">
        <span className="text-[var(--muted)]">Gain</span>
        <span className={`tabular font-semibold ${tone(row.gain)}`} data-money>{fmt(row.gain)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 py-0.5">
        <span className="text-[var(--muted)]">Return</span>
        <span className={`tabular font-semibold ${tone(row.gain)}`}>{fmt(row.gainPct)}</span>
      </div>
    </div>
  )
}

export default function MonthlyPnl() {
  const [matrix, setMatrix] = useState(null)
  const [source, setSource] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [month, setMonth] = useState('')
  const [unit, setUnit] = useState('money')
  const [filter, setFilter] = useState('ALL')
  const [groupBy, setGroupBy] = useState('fund')
  const [showNav, setShowNav] = useState(false)
  const [lotId, setLotId] = useState(null)
  const [pinnedInspect, setPinnedInspect] = useState(null)

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true)
    else setLoading(true)
    setError('')
    try {
      const result = await loadNavHistory(force)
      const built = buildLotMatrix(result)
      setMatrix(built)
      setMonth(built.months[built.months.length - 1])
      setLotId(built.lots[0]?.id ?? null)
      setSource(result.source)
    } catch (e) {
      setError(e?.message || 'Could not build the month-by-month view.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { load(false) }, [load])

  const fmt = useCallback((v) => (
    unit === 'money'
      ? `${sign(v)}${rupees(Math.abs(v), { compact: true })}`
      : `${sign(v)}${Math.abs(v).toFixed(1)}%`
  ), [unit])

  const filteredLots = useMemo(() => {
    if (!matrix) return []
    return filter === 'ALL' ? matrix.lots : matrix.lots.filter((l) => l.fund === filter)
  }, [matrix, filter])

  const orderedLots = useMemo(() => [...filteredLots].sort((a, b) => (
    groupBy === 'date'
      ? a.isoDate.localeCompare(b.isoDate) || a.fund.localeCompare(b.fund)
      : a.fund.localeCompare(b.fund) || a.isoDate.localeCompare(b.isoDate)
  )), [filteredLots, groupBy])

  const barData = useMemo(() => orderedLots.map((lot) => {
    const row = lot.series.find((s) => s.month === month)
    if (!row) return null
    return {
      id: lot.id,
      label: `${lot.fund} · ${lot.date}`,
      fund: lot.fund,
      gain: row.momGain,
      gainPct: row.momGainPct,
      value: row.value,
      nav: row.nav,
      runningGain: row.gain,
    }
  }).filter(Boolean), [orderedLots, month])

  const detailLot = useMemo(
    () => matrix?.lots.find((l) => l.id === lotId) || matrix?.lots[0] || null,
    [matrix, lotId],
  )
  const inspectCtx = useMemo(() => ({ matrix, detailLot, fmt }), [matrix, detailLot, fmt])

  const detailData = useMemo(() => (detailLot?.series || []).map((s) => ({
    month: s.month,
    label: monthLabel(s.month),
    gain: unit === 'money' ? s.gain : s.gainPct,
    nav: s.nav,
    value: s.value,
    gainPct: s.gainPct,
  })), [detailLot, unit])

  const totalData = useMemo(() => (matrix?.totals || []).map((t) => ({
    month: t.month,
    label: t.label,
    gain: unit === 'money' ? t.gain : t.gainPct,
    lots: t.lots,
  })), [matrix, unit])

  const cohortData = useMemo(() => {
    if (!matrix) return []
    return matrix.months.filter((m) => m <= month).map((m) => {
      const cohort = matrix.lots.filter((l) => l.buyMonth === m)
      const cost = cohort.reduce((s, l) => s + l.amount, 0)
      const gain = cohort.reduce((s, l) => s + (l.series.find((x) => x.month === month)?.gain || 0), 0)
      return {
        month: m,
        label: monthLabel(m),
        cost,
        gain,
        gainPct: cost ? (gain / cost) * 100 : 0,
        count: cohort.length,
      }
    }).filter((d) => d.count > 0)
  }, [matrix, month])

  const totals = useMemo(() => {
    if (!matrix) return { byMonth: [], now: 0, cost: 0 }
    const byMonth = matrix.months.map((m) => {
      const active = orderedLots.filter((l) => l.buyMonth <= m)
      const gain = active.reduce((s, l) => s + (l.series.find((x) => x.month === m)?.momGain || 0), 0)
      const invested = active.reduce((s, l) => s + l.amount, 0)
      return { gain, invested, pct: invested ? (gain / invested) * 100 : 0 }
    })
    const now = orderedLots.reduce((s, l) => s + (l.series[l.series.length - 1]?.gain || 0), 0)
    const cost = orderedLots.reduce((s, l) => s + l.amount, 0)
    const value = orderedLots.reduce((s, l) => s + (l.series[l.series.length - 1]?.value || 0), 0)
    return { byMonth, now, cost, value, pct: cost ? (now / cost) * 100 : 0 }
  }, [matrix, orderedLots])

  if (loading) return <div className="p-10 text-center text-sm text-[var(--muted)]">Tracking each of your 30 buys month by month…</div>
  if (error) return (
    <Card>
      <p className="text-sm text-red-500">{error}</p>
      <Button className="mt-3" onClick={() => load(false)}>Try again</Button>
    </Card>
  )
  if (!matrix) return null

  const shown = barData.map((d) => (unit === 'money' ? d.gain : d.gainPct))
  const best = barData.reduce((a, b) => (!a || (unit === 'money' ? b.gain : b.gainPct) > (unit === 'money' ? a.gain : a.gainPct) ? b : a), null)
  const worst = barData.reduce((a, b) => (!a || (unit === 'money' ? b.gain : b.gainPct) < (unit === 'money' ? a.gain : a.gainPct) ? b : a), null)
  const winners = shown.filter((v) => v > 0).length
  const sourceLabel = source === 'live' ? 'Up-to-date NAVs'
    : source === 'partial' ? 'Partly up-to-date'
      : source === 'stale' ? 'Cached NAVs (stale)'
        : 'Buy-NAV fallback'
  const navAsOf = matrix.lots.reduce((best, l) => {
    const iso = l.series[l.series.length - 1]?.navIso || ''
    return iso > best ? iso : best
  }, '')
  const prettyNAVDate = navAsOf ? `${navAsOf.slice(8, 10)}-${navAsOf.slice(5, 7)}-${navAsOf.slice(0, 4)}` : ''
  const currentTotal = matrix.totals[matrix.months.indexOf(month)]

  return (
    <div className="space-y-4">
      {pinnedInspect && (
        <InspectorBoundary>
          <InspectorPanel data={pinnedInspect} pinned onClose={() => setPinnedInspect(null)} />
        </InspectorBoundary>
      )}
      <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">What each buy did, month by month</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Pick a month to see every lot's gain that month — a 06 Jun buy valued on 06 Jul, then Aug, Sep … up to the latest NAV.
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              NAV as of <strong>{prettyNAVDate || '—'}</strong> · stored on this device, checked once a day.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <Badge tone={source === 'fallback' || source === 'stale' ? 'accent' : 'growth'}>{sourceLabel}</Badge>
            <Button onClick={() => load(true)} disabled={refreshing}>
              {refreshing ? 'Refreshing…' : 'Refresh NAVs'}
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardTitle>As of month</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Pick any month to replay how your buys were doing at that point in time.</p>
        <div className="no-print mt-3 flex flex-wrap gap-1.5">
          {matrix.months.map((m) => (
            <Button key={m} variant={month === m ? 'primary' : 'default'} onClick={() => setMonth(m)}>
              {monthLabel(m)}
            </Button>
          ))}
        </div>
        <div className="no-print mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
          <span className="text-xs text-[var(--muted)]">Fund:</span>
          {[['ALL', 'All'], ...Object.keys(FUNDS).map((k) => [k, SHORT[k]])].map(([key, label]) => (
            <Button key={key} variant={filter === key ? 'primary' : 'default'} onClick={() => setFilter(key)}>{label}</Button>
          ))}
          <span className="mx-1 h-5 w-px bg-[var(--border)]" />
          <span className="text-xs text-[var(--muted)]">Show:</span>
          <Button variant={unit === 'money' ? 'primary' : 'default'} onClick={() => setUnit('money')}>₹ gain</Button>
          <Button variant={unit === 'pct' ? 'primary' : 'default'} onClick={() => setUnit('pct')}>% gain</Button>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Profit this month', fmt(currentTotal?.momGain || 0), tone(currentTotal?.momGain || 0)],
          ['Cumulative gain', fmt(currentTotal?.gain || 0), tone(currentTotal?.gain || 0)],
          [`Lots in profit (${winners}/${shown.length})`, `${shown.length ? Math.round(winners / shown.length * 100) : 0}%`, ''],
          ['Best lot this month', best?.label || '—', tone(unit === 'money' ? best?.gain || 0 : best?.gainPct || 0)],
        ].map(([label, value, cls]) => (
          <div key={label} className="card p-4">
            <div className="text-xs text-[var(--muted)]">{label}</div>
            <div className={`mt-1 truncate text-lg font-extrabold ${cls}`} data-money>{value}</div>
          </div>
        ))}
      </div>

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <CardTitle>Profit in {monthLabel(month)}, on every lot</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">One bar per purchase showing what it gained or lost in that month — green means up, red means down.</p>
          </div>
          <span className="text-xs text-[var(--muted)]">{barData.length} buys so far</span>
        </div>
        <div className="mt-3 w-full" style={{ height: Math.max(420, barData.length * 22) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} layout="vertical" margin={{ top: 4, right: 24, left: 4, bottom: 4 }}>
              <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickFormatter={(v) => fmt(v)} />
              <YAxis type="category" dataKey="label" width={130} tick={{ stroke: 'var(--muted)', fontSize: 9 }} />
              <Tooltip content={<HoverInspector kind="lot" ctx={inspectCtx} onPin={setPinnedInspect} />} />
              <Bar dataKey={unit === 'money' ? 'gain' : 'gainPct'} name="Gain" radius={[0, 3, 3, 0]}>
                {barData.map((entry, i) => {
                  const v = unit === 'money' ? entry.gain : entry.gainPct
                  return <Cell key={i} fill={v >= 0 ? 'var(--chart-portfolio)' : '#ef4444'} />
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <CardTitle>Gain by purchase month</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Each bar groups the buys you made that month. Bar = gain as of {monthLabel(month)}; the small line under the month is the total cost you put in. Red means that batch is underwater.
            </p>
          </div>
          <Badge tone="accent">{cohortData.length} buy months</Badge>
        </div>
        <div className="mt-3 h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cohortData} margin={{ top: 16, right: 8, left: 4, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                height={50}
                tickLine={false}
                axisLine={false}
                tick={(props) => {
                  const row = cohortData.find((d) => d.label === props.payload.value)
                  return (
                    <g transform={`translate(${props.x},${props.y})`}>
                      <text y={13} textAnchor="middle" fill="var(--muted)" fontSize={11}>{props.payload.value}</text>
                      <text y={28} textAnchor="middle" fill="var(--muted)" fontSize={9}>
                        {rupees(row?.cost || 0, { compact: true })}
                      </text>
                    </g>
                  )
                }}
              />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => fmt(v)} width={65} />
              <Tooltip content={<HoverInspector kind="cohort" ctx={inspectCtx} onPin={setPinnedInspect} />} cursor={{ fill: 'var(--accent-soft)' }} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Bar dataKey={unit === 'money' ? 'gain' : 'gainPct'} name="Gain" radius={[4, 4, 0, 0]}>
                {cohortData.map((d, i) => (
                  <Cell key={i} fill={d.gain >= 0 ? 'var(--chart-portfolio)' : '#ef4444'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>One buy, followed month by month</CardTitle>
              <p className="mt-1 text-xs text-[var(--muted)]">Pick a purchase — see its gain from the buy month through today.</p>
            </div>
            <select className="input h-8 w-auto max-w-[190px] text-xs" value={detailLot?.id ?? ''} onChange={(e) => setLotId(Number(e.target.value))}>
              {matrix.lots.map((l) => (
                <option key={l.id} value={l.id}>{l.fund} · {l.date}</option>
              ))}
            </select>
          </div>
          <div className="mt-3 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={detailData} margin={{ top: 8, right: 8, left: 4, bottom: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => fmt(v)} width={65} />
                <Tooltip content={<HoverInspector kind="detail" ctx={inspectCtx} onPin={setPinnedInspect} />} />
                <ReferenceLine y={0} stroke="var(--border)" />
                <Line type="monotone" dataKey="gain" name="Gain on this lot" stroke={detailLot?.color || 'var(--chart-portfolio)'} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {detailLot && (
            <p className="mt-2 text-xs text-[var(--muted)]">
              {detailLot.fundName} · bought {detailLot.date} at {detailLot.buyNav.toFixed(2)} · {detailLot.units.toFixed(2)} units · paid {rupees(detailLot.amount)}.
              Latest: {fmt(detailLot.series[detailLot.series.length - 1]?.gain || 0)} at NAV {detailLot.series[detailLot.series.length - 1]?.nav.toFixed(2)}.
            </p>
          )}
        </Card>

        <Card>
          <CardTitle>Total gain building up, month by month</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">All buys combined, valued at each month's NAV.</p>
          <div className="mt-3 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={totalData} margin={{ top: 8, right: 8, left: 4, bottom: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => fmt(v)} width={65} />
                <Tooltip content={<HoverInspector kind="total" ctx={inspectCtx} onPin={setPinnedInspect} />} />
                <ReferenceLine y={0} stroke="var(--border)" />
                <Area type="monotone" dataKey="gain" name="Total gain" stroke="var(--chart-portfolio)" fill="var(--growth-soft)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">Worst lot this month: <strong>{worst?.label || '—'} · {fmt(unit === 'money' ? worst?.gain || 0 : worst?.gainPct || 0)}</strong></p>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <CardTitle>The month-by-month effect of each buy</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Each month cell is the <strong>profit earned in that month</strong> (change from the previous month), not a running total.
              Blank cells are months before you bought. "Now" shows the cumulative status; "Trend" shows each lot's gain line and monthly profit bars. Click a row to follow it above.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--muted)]">Group:</span>
            <Button variant={groupBy === 'fund' ? 'primary' : 'default'} onClick={() => setGroupBy('fund')}>By fund</Button>
            <Button variant={groupBy === 'date' ? 'primary' : 'default'} onClick={() => setGroupBy('date')}>By date</Button>
            <span className="mx-1 h-5 w-px bg-[var(--border)]" />
            <Button variant={showNav ? 'primary' : 'default'} onClick={() => setShowNav((v) => !v)}>
              {showNav ? 'Hide NAV' : 'Show NAV'}
            </Button>
            <Badge tone="accent">₹ / % above</Badge>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm tabular">
            <thead className="text-xs uppercase text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]">
                <th className="sticky left-0 z-10 bg-[var(--surface)] py-2 pr-3 text-left">Buy (lot)</th>
                {matrix.months.map((m) => (
                  <th key={m} className={`py-2 text-right ${month === m ? 'text-[var(--text)]' : ''}`}>{monthLabel(m)}</th>
                ))}
                <th className="py-2 text-right text-[var(--text)]">Now (status)</th>
                <th className="py-2 text-right text-[var(--text)]">Trend</th>
              </tr>
            </thead>
            <tbody>
              {orderedLots.map((lot) => {
                const latest = lot.series[lot.series.length - 1]
                const latestGain = latest?.gain || 0
                const latestPct = latest?.gainPct || 0
                return (
                  <tr
                    key={lot.id}
                    className={`cursor-pointer border-b border-[var(--border)] last:border-0 ${lotId === lot.id ? 'bg-[var(--accent-soft)]' : ''}`}
                    onClick={() => setLotId(lot.id)}
                  >
                    <td className="sticky left-0 z-10 bg-[var(--surface)] py-2 pr-3 font-medium whitespace-nowrap">
                      <div>
                        <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: lot.color }} />
                        {lot.fund} · {lot.date}
                      </div>
                      <div className="text-[10px] font-normal text-[var(--muted)]">Buy NAV {lot.buyNav.toFixed(2)}</div>
                    </td>
                    {matrix.months.map((m) => {
                      const row = lot.series.find((s) => s.month === m)
                      const value = row ? (unit === 'money' ? row.momGain : row.momGainPct) : null
                      return (
                        <td key={m} className={`py-2 text-right whitespace-nowrap ${value === null ? 'text-[var(--muted)]' : tone(value)}`}
                          title={row
                            ? `Profit this month ${rupees(row.momGain)} · Running gain ${rupees(row.gain)} · Value ${rupees(row.value)} · NAV ${row.nav.toFixed(2)} (${row.navIso})`
                            : 'Not bought yet'}>
                          <div>{value === null ? '—' : fmt(value)}</div>
                          {showNav && row && (
                            <div className="text-[10px] font-normal text-[var(--muted)]">NAV {row.nav.toFixed(2)}{row.carried ? '*' : ''}</div>
                          )}
                        </td>
                      )
                    })}
                    <td className="py-2 text-right whitespace-nowrap" title={latest ? `NAV ${latest.nav.toFixed(2)} as of ${latest.navIso}` : ''}>
                      <div className={`font-semibold ${tone(latestGain)}`} data-money>
                        {latestGain >= 0 ? '↑ Profit ' : '↓ Loss '}{rupees(Math.abs(latestGain), { compact: true })}
                      </div>
                      <div className="text-[10px] text-[var(--muted)]" data-money>
                        Invested {rupees(lot.amount, { compact: true })} → Value {rupees(latest?.value || 0, { compact: true })}
                      </div>
                      <div className={`text-[10px] font-semibold ${tone(latestPct)}`}>
                        {sign(latestPct)}{Math.abs(latestPct).toFixed(1)}% return
                      </div>
                      {showNav && latest && (
                        <div className="text-[10px] font-normal text-[var(--muted)]">
                          NAV {latest.nav.toFixed(2)} · {latest.navIso}
                        </div>
                      )}
                    </td>
                    <td className="py-2 text-right whitespace-nowrap" title="Line: running gain. Bars: profit each month. Click to pin.">
                      <MiniTrend lot={lot} fmt={fmt} onPin={setPinnedInspect} />
                      <MiniTrend lot={lot} mode="bars" fmt={fmt} onPin={setPinnedInspect} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[var(--border)] font-semibold">
                <td className="sticky left-0 z-10 bg-[var(--surface)] py-2 pr-3 text-left whitespace-nowrap">
                  TOTAL · {rupees(totals.cost, { compact: true })} cost
                </td>
                {matrix.months.map((m, i) => {
                  const row = totals.byMonth[i] || { gain: 0, invested: 0, pct: 0 }
                  return (
                    <td key={m} className="py-2 text-right whitespace-nowrap">
                      <div className={tone(row.gain)} data-money>{fmt(row.gain)}</div>
                      <div className="text-[10px] font-normal text-[var(--muted)]" data-money>
                        {rupees(row.invested, { compact: true })} invested
                      </div>
                      {unit === 'money' && (
                        <div className={`text-[10px] font-semibold ${tone(row.pct)}`}>
                          {sign(row.pct)}{Math.abs(row.pct).toFixed(1)}% return
                        </div>
                      )}
                    </td>
                  )
                })}
                <td className="py-2 text-right whitespace-nowrap">
                  <div className={`font-semibold ${tone(totals.now)}`} data-money>
                    {totals.now >= 0 ? '↑ Profit ' : '↓ Loss '}{rupees(Math.abs(totals.now), { compact: true })}
                  </div>
                  <div className="text-[10px] font-normal text-[var(--muted)]" data-money>
                    Invested {rupees(totals.cost, { compact: true })} → Value {rupees(totals.value, { compact: true })}
                  </div>
                  <div className={`text-[10px] font-semibold ${tone(totals.pct)}`}>
                    {sign(totals.pct)}{Math.abs(totals.pct).toFixed(1)}% return
                  </div>
                </td>
                <td className="py-2 text-right text-[10px] font-normal text-[var(--muted)]">All lots</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-3 text-xs text-[var(--muted)]">
          Method: month cells show that month's profit — the change in gain from the previous month — while "Now" is cumulative. The buy month is anchored
          to the NAV you actually paid, later months use the NAV on the same day of month (a 06 Jun buy → 06 Jul, 06 Aug …), and the last column uses
          the newest NAV available. {''}
          {source === 'fallback' && 'Live NAV history was unavailable, so buy-date NAVs were carried forward — treat those cells as indicative.'}
          {source === 'stale' && 'Using cached NAVs because the data service did not respond — press Refresh NAVs when you are back online.'}
        </p>
      </Card>
    </div>
  )
}
