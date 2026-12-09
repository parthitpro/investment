import React from 'react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { Card, CardTitle, Badge, ChartTooltip } from './ui/index.jsx'
import { rupees, pct, signed } from '../lib/format.js'

export default function BacktestAnalytics({ results }) {
  if (!results.length) return null

  // backtest.js emits rolling windows grouped by window; merge into one row per date
  const byDate = {}
  for (const row of results[0].result.rolling) {
    const bucket = byDate[row.date] || (byDate[row.date] = { date: row.date })
    bucket[row.window === '1y' ? 'w1' : row.window === '3y' ? 'w3' : 'w5'] = row.return
  }
  const rolling = Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date)).slice(-120)

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>Results · real NAV-based SIP</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="text-xs uppercase text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]">
                <th className="py-2 text-left">Fund</th><th className="py-2 text-left">Category</th>
                <th className="py-2 text-right">Invested</th><th className="py-2 text-right">Final</th>
                <th className="py-2 text-right">Abs return</th><th className="py-2 text-right">XIRR</th>
                <th className="py-2 text-right">Max drawdown</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {results.map(({ scheme, result }) => (
                <tr key={scheme.code} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2">
                    <div className="max-w-[220px] truncate font-semibold">{scheme.name}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <Badge tone={/direct/i.test(scheme.name) ? 'growth' : 'accent'}>{/direct/i.test(scheme.name) ? 'Direct' : 'Regular'}</Badge>
                      <span className="text-xs text-[var(--muted)]">{scheme.fundHouse}</span>
                    </div>
                  </td>
                  <td className="py-2 text-xs text-[var(--muted)]">{scheme.category}</td>
                  <td className="py-2 text-right" data-money>{rupees(result.invested, { compact: true })}</td>
                  <td className="py-2 text-right font-bold" data-money>{rupees(result.final, { compact: true })}</td>
                  <td className={`py-2 text-right ${result.absoluteReturn >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>{result.absoluteReturn >= 0 ? '↑' : '↓'} {signed(result.absoluteReturn)}</td>
                  <td className={`py-2 text-right ${result.xirr >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>{result.xirr >= 0 ? '↑' : '↓'} {signed(result.xirr)}</td>
                  <td className="py-2 text-right">{pct(result.maxDrawdown)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[var(--muted)]">
          Best performer by XIRR: <strong>{results.reduce((a, b) => (a.result.xirr >= b.result.xirr ? a : b)).scheme.name}</strong>.
          Worst peak-to-bottom drop is normal for equity funds — staying invested is usually more important than the drop itself.
        </p>
      </Card>

      <Card>
        <CardTitle>SIP vs lump sum · {results[0].scheme.name.slice(0, 40)}</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-[var(--surface-2)] p-3">
            <Badge>SIP</Badge>
            <div className="mt-2 text-xl font-bold" data-money>{rupees(results[0].result.final, { compact: true })}</div>
            <div className="text-xs text-[var(--muted)]">Invested {rupees(results[0].result.invested, { compact: true })}</div>
          </div>
          <div className="rounded-xl bg-[var(--surface-2)] p-3">
            <Badge tone="growth">Lump sum (same total)</Badge>
            <div className="mt-2 text-xl font-bold" data-money>{rupees(results[0].result.lumpFinal, { compact: true })}</div>
            <div className="text-xs text-[var(--muted)]">Profit {rupees(results[0].result.lumpProfit, { compact: true })}</div>
          </div>
        </div>
      </Card>

      {rolling.length > 0 && (
        <Card>
          <CardTitle>Rolling 1 / 3 / 5-year returns · {results[0].scheme.name.slice(0, 40)}</CardTitle>
          <div className="mt-3 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rolling} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={40} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v)}%`} width={50} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => pct(v)} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {[['w1', '1y', '#94a3b8'], ['w3', '3y', '#7c3aed'], ['w5', '5y', '#059669']].map(([key, label, color]) => (
                  <Line key={key} type="monotone" dataKey={key} name={`${label} rolling`} stroke={color} dot={false} strokeWidth={1.8} connectNulls />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  )
}
