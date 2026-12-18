// Reusable medium-size hover popup + pin-to-modal for the P&L charts.
import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid,
} from 'recharts'
import { rupees } from '../lib/format.js'
import { monthLabel, SHORT } from '../lib/monthlyPnl.js'
import { FUNDS } from '../lib/transactions.js'

const mouse = { x: 0, y: 0 }
if (typeof document !== 'undefined') {
  document.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY }, { passive: true })
}

const good = 'text-[var(--growth)]'
const bad = 'text-red-500'
const gainColor = (v) => (v >= 0 ? good : bad)
const barColor = (v) => (v >= 0 ? 'var(--chart-portfolio)' : '#ef4444')

export class InspectorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <div className="card p-3 text-xs text-red-500">Could not open this inspector.</div>
    return this.props.children
  }
}

function Preview({ data, color, big }) {
  if (!Array.isArray(data) || !data.length) return null
  return (
    <div style={{ height: big ? 220 : 64 }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 9 }} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis hide domain={['auto', 'auto']} />
          <Tooltip content={() => null} />
          <ReferenceLine y={0} stroke="var(--border)" />
          <Area type="monotone" dataKey="value" stroke={color || 'var(--chart-portfolio)'} fill="var(--growth-soft)" strokeWidth={2} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

function Bars({ bars }) {
  if (!Array.isArray(bars) || !bars.length) return null
  return (
    <div className="space-y-1">
      {bars.map((b, i) => (
        <div key={i} className="flex items-center gap-2 text-[10px]">
          <span className="w-16 shrink-0 truncate text-[var(--muted)]">{b.label}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.abs(b.value))}%`, background: b.color || barColor(b.value) }} />
          </div>
          <span className={`w-14 shrink-0 text-right tabular ${gainColor(b.value)}`}>{rupees(b.value, { compact: true })}</span>
        </div>
      ))}
    </div>
  )
}

export function InspectorPanel({ data, pinned = false, onPin, onClose }) {
  const [shown, setShown] = useState(pinned)
  useEffect(() => {
    if (shown || pinned) return undefined
    const timer = setTimeout(() => setShown(true), 120)
    return () => clearTimeout(timer)
  }, [shown, pinned])
  useEffect(() => {
    if (!pinned) return undefined
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pinned, onClose])

  if (!data || !shown) return null
  const w = pinned ? 560 : 330
  const h = pinned ? 360 : 224
  const left = Math.max(8, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1200) - w - 8, mouse.x + 16))
  const top = Math.max(8, Math.min((typeof window !== 'undefined' ? window.innerHeight : 800) - h - 8, mouse.y + 16))

  const body = (
    <div
      className="card overflow-hidden border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
      style={pinned ? { width: w } : { width: w, cursor: 'pointer' }}
      onClick={() => { if (!pinned) onPin?.(data) }}
    >
      <div className="flex items-start justify-between gap-2 px-3 pb-1 pt-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{data.title}</div>
          <div className="truncate text-[10px] text-[var(--muted)]">{data.subtitle}</div>
        </div>
        {pinned
          ? <button className="btn h-6 px-2 text-xs" onClick={(e) => { e.stopPropagation(); onClose?.() }}>Close ✕</button>
          : <button
              className="btn h-6 px-2 text-[10px]"
              onClick={(e) => { e.stopPropagation(); onPin?.(data) }}
            >Pin ⤢</button>}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 px-3 pb-2">
        {(Array.isArray(data.stats) ? data.stats : []).map((s, i) => (
          <div key={i} className="flex items-baseline justify-between gap-1 border-b border-[var(--border)] py-0.5">
            <span className="text-[10px] text-[var(--muted)]">{s.label}</span>
            <span className={`tabular text-[11px] font-semibold ${s.tone || ''}`}>{s.value}</span>
          </div>
        ))}
      </div>
      <div className="px-3 pb-2">
        <Preview data={data.series} color={data.color} big={pinned} />
      </div>
      <div className="px-3 pb-2">
        <Bars bars={data.bars} />
      </div>
    </div>
  )

  if (pinned) {
    return createPortal(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
        <div onClick={(e) => e.stopPropagation()}>{body}</div>
      </div>,
      document.body,
    )
  }
  return createPortal(<div className="fixed z-[90]" style={{ left, top }}>{body}</div>, document.body)
}

export function lotInspection(lot, fmt, row) {
  const last = lot?.series[lot.series.length - 1]
  const gain = row?.gain ?? last?.gain ?? 0
  const nav = row?.nav ?? last?.nav ?? 0
  const value = row?.value ?? last?.value ?? 0
  return {
    title: row?.label || `${lot?.fund} · ${lot?.date}`,
    subtitle: `${lot?.fundName || ''} · bought ${lot?.date || ''} at ${lot?.buyNav?.toFixed(2) || ''}`,
    color: lot?.color || 'var(--chart-portfolio)',
    stats: [
      { label: 'Profit this month', value: fmt(row?.gain ?? 0), tone: gainColor(row?.gain ?? 0) },
      { label: 'Value now', value: rupees(value) },
      { label: 'NAV', value: nav.toFixed(2) },
      { label: 'Running gain', value: fmt(row?.runningGain ?? last?.gain ?? 0), tone: gainColor(row?.runningGain ?? last?.gain ?? 0) },
    ],
    bars: (lot?.series || []).map((s) => ({ label: monthLabel(s.month), value: s.momGain, color: barColor(s.momGain) })),
    series: (lot?.series || []).map((s) => ({ label: monthLabel(s.month), value: s.gain })),
  }
}

export default function HoverInspector({ active, payload, label, kind, ctx, onPin }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  const { matrix, detailLot, fmt } = ctx || {}
  let data = null

  if (kind === 'lot' && matrix) {
    const lot = matrix.lots.find((l) => l.id === row.id)
    data = lotInspection(lot, fmt, row)
  } else if (kind === 'detail' && detailLot) {
    const matched = detailLot.series.find((s) => monthLabel(s.month) === label)
    data = lotInspection(detailLot, fmt, matched ? { ...matched, label, runningGain: matched.gain } : null)
  } else if (kind === 'cohort' && matrix) {
    const month = row.month
    const cohort = matrix.lots.filter((l) => l.buyMonth === month)
    data = {
      title: `${label} · bought that month`,
      subtitle: `${row.count} buys · total cost ${rupees(row.cost)}`,
      color: 'var(--chart-portfolio)',
      stats: [
        { label: 'Gain now', value: fmt(row.gain), tone: gainColor(row.gain) },
        { label: 'Total cost', value: rupees(row.cost) },
        { label: 'Return', value: fmt(row.gainPct), tone: gainColor(row.gainPct) },
        { label: 'Buys', value: String(row.count) },
      ],
      bars: Object.keys(FUNDS).map((key) => ({
        label: SHORT[key],
        value: cohort.filter((l) => l.fund === key).reduce((s, l) => s + (l.series.find((x) => x.month === month)?.gain || 0), 0),
      })).map((b) => ({ ...b, color: barColor(b.value) })),
      series: matrix.months.map((m) => {
        const activeLots = matrix.lots.filter((l) => l.buyMonth <= m)
        return { label: monthLabel(m), value: activeLots.reduce((s, l) => s + (l.series.find((x) => x.month === m)?.gain || 0), 0) }
      }),
    }
  } else if (kind === 'total' && matrix) {
    data = {
      title: `${label} · all buys`,
      subtitle: 'Cumulative gain across every lot',
      color: 'var(--chart-portfolio)',
      stats: [
        { label: 'Gain', value: fmt(row.gain), tone: gainColor(row.gain) },
        { label: 'Lots held', value: String(row.lots || '') },
      ],
      bars: matrix.months.slice(-6).map((m) => {
        const t = matrix.totals.find((x) => x.month === m)
        return { label: monthLabel(m), value: t?.momGain || 0, color: barColor(t?.momGain || 0) }
      }),
      series: matrix.totals.map((t) => ({ label: t.label, value: t.gain })),
    }
  }

  return data ? <InspectorPanel data={data} onPin={onPin} /> : null
}
