import React, { useMemo, useState, useEffect } from 'react'
import { DEFAULT_PORTFOLIO, MARKET_VALUE } from '../lib/portfolio.js'
import { BETTER_FUNDS } from '../lib/research.js'
import { Card, CardTitle, Slider, Badge } from './ui/index.jsx'
import { rupees, pct } from '../lib/format.js'

const KEY = 'wealthpath:targets'
const core = (c) => /large|flexi/i.test(c)
const sector = (c) => /healthcare|power|infra|sectoral/i.test(c)

export default function RebalancingTracker() {
  const [targets, setTargets] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { core: 60, sector: 25, debt: 15 } } catch { return { core: 60, sector: 25, debt: 15 } }
  })
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(targets)) }, [targets])

  const current = useMemo(() => {
    const groups = { core: 0, sector: 0, debt: 0 }
    DEFAULT_PORTFOLIO.forEach((f) => {
      const key = core(f.category) ? 'core' : sector(f.category) ? 'sector' : 'debt'
      groups[key] += f.value
    })
    return groups
  }, [])

  const rows = Object.keys(targets).map((key) => ({
    key,
    current: current[key] / MARKET_VALUE * 100,
    target: targets[key],
    currentRupees: current[key],
    targetRupees: MARKET_VALUE * targets[key] / 100,
  }))

  const suggestions = BETTER_FUNDS.filter((f) => {
    if (f.category === 'Debt') return targets.debt > 0
    if (core(f.category)) return targets.core > 0
    return targets.sector > 0
  }).slice(0, 4)

  return (
    <Card>
      <CardTitle>Rebalancing tracker</CardTitle>
      <p className="mt-1 text-xs text-[var(--muted)]">Your current holdings are compared with the mix you want. Sector funds are ~47% today — new SIP money is only 25% sector, so time helps, but a yearly rebalance makes it deliberate.</p>
      <div className="mt-4 grid gap-5 md:grid-cols-3">
        {rows.map((r) => (
          <div key={r.key} className="rounded-xl bg-[var(--surface-2)] p-3">
            <div className="flex items-center justify-between text-sm font-semibold capitalize">{r.key}
              <Badge tone={Math.abs(r.current - r.target) > 10 ? 'accent' : 'growth'}>{r.current > r.target ? 'Overweight' : 'Underweight'}</Badge>
            </div>
            <div className="mt-1 text-xs text-[var(--muted)]">Now {pct(r.current, 0)} · Target {pct(r.target, 0)}</div>
            <Slider min={0} max={100} value={r.target} onValueChange={(v) => setTargets({ ...targets, [r.key]: v })} />
            <div className="mt-1 text-xs" data-money>{r.current > r.target
              ? `Trim about ${rupees(r.currentRupees - r.targetRupees, { compact: true })}`
              : `Add about ${rupees(r.targetRupees - r.currentRupees, { compact: true })}`}</div>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-[var(--border)] p-3">
        <div className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">From the saved research</div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {suggestions.map((f) => (
            <div key={f.schemeCode} className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate">{f.name}</span><Badge>{f.category}</Badge>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">Check the full list in MF past records before acting. Rebalance once a year, not on every market move.</p>
      </div>
    </Card>
  )
}
