import React from 'react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { Card, CardTitle, ChartTooltip } from './ui/index.jsx'
import { rupees } from '../lib/format.js'

const colors = ['#059669', '#7c3aed', '#f59e0b', '#06b6d4', '#ec4899']

export default function ComparisonChart({ results }) {
  const maxMonths = Math.max(0, ...results.map((r) => r.result.series.length))
  const data = Array.from({ length: maxMonths }, (_, i) => {
    const row = { month: i + 1 }
    results.forEach((r, idx) => { row[`f${idx}`] = Math.round(r.result.series[i]?.value || 0) })
    return row
  })

  return (
    <Card>
      <CardTitle>Portfolio value over time — direct comparison</CardTitle>
      {results.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted)]">Add one or more funds above to compare them on the same timeline.</p>
      ) : (
        <div className="mt-3 h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
              <Tooltip content={<ChartTooltip labelFormatter={(l) => `Month ${l}`} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {results.map((r, i) => (
                <Line key={r.scheme.code} type="monotone" dataKey={`f${i}`} name={r.scheme.name.slice(0, 24)} stroke={colors[i % colors.length]} dot={false} strokeWidth={2} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}
