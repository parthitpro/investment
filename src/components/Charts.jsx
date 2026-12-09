import React from 'react'
import {
  ResponsiveContainer, AreaChart, Area, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ReferenceLine, PieChart, Pie, Cell,
} from 'recharts'
import { Card, CardTitle, ChartTooltip } from './ui/index.jsx'
import { rupees, ageAt } from '../lib/format.js'

const axis = { stroke: 'var(--muted)', fontSize: 11 }
const grid = 'var(--border)'

function GrowthTooltip({ active, payload, label, plan }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  const age = point.ageYear ?? ageAt(plan.dob, Math.floor((label - 1) / 12))
  return (
    <div className="card px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-bold">Month {label} · Age {age}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex justify-between gap-4">
          <span style={{ color: p.color }}>{p.name}</span>
          <span data-money className="tabular">{rupees(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

export function GrowthChart({ result, plan, showReal }) {
  const data = result.series.map((row) => ({
    ...row,
    invested: Math.round(row.invested),
    value: Math.round(row.value),
    real: Math.round(row.value / Math.pow(1 + (Number(plan.inflation) || 0) / 100, row.year - 1 + (row.month % 12) / 12)),
  }))
  const milestones = [1000000, 5000000, 10000000].filter((v) => v <= result.final * 1.1)

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <CardTitle>Invested vs portfolio value</CardTitle>
        <span className="text-xs text-[var(--muted)]">Hover any point for the exact amount and your age</span>
      </div>
      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 8, left: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="valueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-portfolio)" stopOpacity={0.45} />
                <stop offset="100%" stopColor="var(--chart-portfolio)" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="investedFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-invested)" stopOpacity={0.25} />
                <stop offset="100%" stopColor="var(--chart-invested)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={grid} strokeDasharray="3 3" />
            <XAxis dataKey="month" tick={axis} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
            <Tooltip content={<GrowthTooltip plan={plan} />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {milestones.map((v) => <ReferenceLine key={v} y={v} stroke="var(--warn)" strokeDasharray="4 4" />)}
            <Area type="monotone" dataKey="invested" name="Invested" stroke="var(--chart-invested)" fill="url(#investedFill)" strokeWidth={2} />
            <Area type="monotone" dataKey="value" name="Portfolio" stroke="var(--chart-portfolio)" fill="url(#valueFill)" strokeWidth={2.5} />
            {showReal && <Line type="monotone" dataKey="real" name="Today's ₹" stroke="var(--chart-real)" strokeDasharray="5 4" dot={false} strokeWidth={1.5} />}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

export function SplitChart({ result }) {
  const data = [
    { name: 'Invested', value: Math.round(result.invested), color: 'var(--chart-invested)' },
    { name: 'Profit', value: Math.max(0, Math.round(result.profit)), color: 'var(--chart-portfolio)' },
  ]
  return (
    <Card>
      <CardTitle>Final portfolio split</CardTitle>
      <div className="h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3} stroke="none">
              {data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
