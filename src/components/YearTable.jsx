import React from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { Card, CardTitle, ChartTooltip } from './ui/index.jsx'
import { rupees, ageAt } from '../lib/format.js'

export default function YearTable({ result, plan }) {
  const months = result.months
  const data = result.years.map((r, y) => {
    // Compound each month of this year's contribution forward to the end of the plan.
    let growsTo = 0
    const from = y * 12
    const to = Math.min((y + 1) * 12, months)
    for (let m = from; m < to; m++) {
      let value = result.contributions[m]?.amount || 0
      for (let k = m; k < months; k++) {
        const annual = plan.returnOverrides?.[Math.floor(k / 12)] ?? plan.annualReturn ?? 0
        value *= Math.pow(1 + annual / 100, 1 / 12)
      }
      growsTo += value
    }
    return {
      ...r,
      label: `Y${r.year}`,
      age: ageAt(plan.dob, r.year),
      invested: Math.round(r.invested),
      profit: Math.round(r.profit),
      growsTo: Math.round(growsTo),
      multiple: r.invested > 0 ? growsTo / r.invested : 0,
    }
  })

  return (
    <Card>
      <CardTitle>Year-by-year: investment, profit, portfolio</CardTitle>
      <div className="mt-4 h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 5, right: 8, left: 8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
            <Tooltip content={<ChartTooltip labelFormatter={(l) => `Year ${String(l).replace('Y', '')}`} />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="invested" name="Invested" stackId="a" fill="var(--chart-invested)" radius={[0, 0, 0, 0]} />
            <Bar dataKey="profit" name="Profit" stackId="a" fill="var(--chart-portfolio)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[780px] text-sm">
          <thead className="text-xs uppercase tracking-wide text-[var(--muted)]">
            <tr className="border-b border-[var(--border)]">
              <th className="py-2 text-left">Year</th><th className="py-2 text-left">Age</th>
              <th className="py-2 text-right">Opening</th><th className="py-2 text-right">Invested</th>
              <th className="py-2 text-right">Profit</th><th className="py-2 text-right">Closing</th>
              <th className="py-2 text-right" title="Compounded value of this year's contributions at the end of the plan">Grows to (end) <sup className="text-[var(--accent)]">1</sup></th>
            </tr>
          </thead>
          <tbody className="tabular">
            {data.map((r) => (
              <tr key={r.year} className="border-b border-[var(--border)] last:border-0">
                <td className="py-2 font-semibold">Y{r.year}</td>
                <td className="py-2 text-[var(--muted)]">{r.age}</td>
                <td className="py-2 text-right" data-money>{rupees(r.opening, { compact: true })}</td>
                <td className="py-2 text-right" data-money>{rupees(r.invested, { compact: true })}</td>
                <td className="py-2 text-right text-[var(--growth)]" data-money>{rupees(r.profit, { compact: true })}</td>
                <td className="py-2 text-right font-bold" data-money>{rupees(r.closing, { compact: true })}</td>
                <td className="py-2 text-right font-semibold text-[var(--accent)]" data-money title={`${r.multiple.toFixed(2)}× this year's money`}>{rupees(r.growsTo, { compact: true })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-[var(--muted)]"><sup className="text-[var(--accent)]">1</sup> Compounded value of that year's contributions at the end of the horizon. All rows sum to your final portfolio.</p>
    </Card>
  )
}
