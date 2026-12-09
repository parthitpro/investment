import React, { useState, useEffect } from 'react'
import { Bell, BellRing } from 'lucide-react'
import { Card, CardTitle, Badge } from './ui/index.jsx'
import { BETTER_FUNDS, BENCHMARKS } from '../lib/research.js'
import { pct } from '../lib/format.js'

const KEY = 'wealthpath:watch'

export default function FundWatch() {
  const [watching, setWatching] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
  })
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(watching)) }, [watching])
  const toggle = (code) => setWatching((prev) => (prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]))

  const rows = BETTER_FUNDS.map((f) => {
    const bench = BENCHMARKS.find((b) => b.category === f.category)
    const advantage = bench ? f.score - bench.score : null
    return { ...f, bench, advantage }
  })

  return (
    <Card>
      <div className="flex items-center justify-between">
        <CardTitle>Fund watch — does any researched fund still beat yours?</CardTitle>
        <Badge>{watching.length} watching</Badge>
      </div>
      <p className="mt-1 text-xs text-[var(--muted)]">Scores come from the saved 27 Nov 2026 research (5y NAV, risk-adjusted). Re-run the research later to refresh them.</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm tabular">
          <thead className="text-xs uppercase text-[var(--muted)]">
            <tr className="border-b border-[var(--border)]">
              <th className="py-2 text-left">Fund</th><th className="py-2 text-left">Category</th>
              <th className="py-2 text-right">Score</th><th className="py-2 text-right">Your fund</th>
              <th className="py-2 text-right">Advantage</th><th className="py-2 text-right">Alert</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((f) => (
              <tr key={f.schemeCode} className="border-b border-[var(--border)] last:border-0">
                <td className="py-2"><div className="max-w-[230px] truncate font-semibold">{f.name}</div><div className="text-xs text-[var(--muted)]">{f.code}</div></td>
                <td className="py-2 text-xs text-[var(--muted)]">{f.category}</td>
                <td className="py-2 text-right font-bold">{f.score.toFixed(2)}</td>
                <td className="py-2 text-right text-[var(--muted)]">{f.bench ? f.bench.score.toFixed(2) : '—'}</td>
                <td className={`py-2 text-right ${f.advantage > 0 ? 'text-[var(--growth)]' : 'text-[var(--muted)]'}`}>{f.advantage === null ? 'New category' : `${f.advantage > 0 ? '+' : ''}${f.advantage.toFixed(2)}`}</td>
                <td className="py-2 text-right">
                  <button onClick={() => toggle(f.schemeCode)} className="text-[var(--accent)]" aria-label="Toggle watch">
                    {watching.includes(f.schemeCode) ? <BellRing size={16} /> : <Bell size={16} />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-[var(--muted)]">Watched funds stay flagged here. Check current NAVs and expense ratios before investing — this is a trigger to recheck, not a buy signal.</p>
    </Card>
  )
}
