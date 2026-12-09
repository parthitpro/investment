import React from 'react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { Card, CardTitle, Input, ChartTooltip } from './ui/index.jsx'
import { buildScenarios } from '../lib/scenarios.js'
import { rupees } from '../lib/format.js'

const colors = ['var(--chart-real)', 'var(--chart-invested)', 'var(--chart-portfolio)']

export default function ScenarioChart({ plan, update }) {
  const scenarios = buildScenarios(plan)
  const maxMonths = Math.max(...scenarios.map((s) => s.series.length), 0)
  const data = Array.from({ length: maxMonths }, (_, i) => {
    const row = { month: i + 1 }
    scenarios.forEach((s, idx) => { row[`s${idx}`] = Math.round(s.series[i]?.value || 0) })
    return row
  })

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Scenario range — not a prediction</CardTitle>
        <div className="flex flex-wrap gap-3">
          {plan.scenarios.map((rate, i) => (
            <div key={i} className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {['Conservative', 'Base', 'Aggressive'][i] || `Scenario ${i + 1}`}
              </span>
              <label className="flex items-center gap-1 text-xs">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[i] }} />
                <Input
                  className="h-8 w-16 px-2 text-xs"
                  type="text"
                  inputMode="decimal"
                  value={rate}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^\d.]/g, '').replace(/^0+(?=\d)/, '')
                    const next = [...plan.scenarios]
                    next[i] = cleaned === '' ? 0 : Number(cleaned)
                    update({ scenarios: next })
                  }}
                />
                <span className="text-[var(--muted)]">%</span>
              </label>
            </div>
          ))}
        </div>
      </div>
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
            <Tooltip content={<ChartTooltip labelFormatter={(l) => `Month ${l}`} />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {scenarios.map((s, i) => (
              <Line key={i} type="monotone" dataKey={`s${i}`} name={`${s.label} ${s.rate}%`} stroke={colors[i]} dot={false} strokeWidth={2} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {scenarios.map((s, i) => (
          <div key={i} className="rounded-xl bg-[var(--surface-2)] p-3 text-sm">
            <div className="text-xs text-[var(--muted)]">{s.label} · {s.rate}%</div>
            <div className="mt-1 font-bold" data-money>{rupees(s.final, { compact: true })}</div>
          </div>
        ))}
      </div>
    </Card>
  )
}
