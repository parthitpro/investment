import React, { useMemo } from 'react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, AreaChart, Area, XAxis, YAxis, CartesianGrid, LineChart, Line } from 'recharts'
import { Card, CardTitle, Input, Field, AmountWords, Badge, ChartTooltip, Button } from './ui/index.jsx'
import { project } from '../lib/calculator.js'
import { rupees, pct } from '../lib/format.js'
import { MARKET_VALUE, blendedPastRate, totalMonthly } from '../lib/portfolio.js'

const COLORS = ['#ff6b4a', '#7c3aed', '#f59e0b', '#00806c']

export default function PortfolioPlan({ portfolio, setPortfolio, plan, update, extra, name }) {
  const monthly = totalMonthly(portfolio)
  const pastRate = blendedPastRate(portfolio)
  const rate = Number(plan.annualReturn) || 12

  const plannedMonthly = monthly + (Number(extra?.monthly) || 0)
  const startingValue = MARKET_VALUE + (Number(extra?.oneTime) || 0)

  // Your portfolio can seed the plan, but only when you explicitly ask for it —
  // never silently overwrite a plan the user typed.
  const applyPortfolioToPlan = () => update({ monthly: plannedMonthly, oneTime: startingValue })

  const setMonthly = (id, value) => {
    setPortfolio((prev) => prev.map((f) => (f.id === id ? { ...f, monthly: Number(value) || 0 } : f)))
  }

  const base = {
    years: plan.years,
    stepUpPct: plan.stepUpPct,
    stepUpAmount: 0,
    inflation: plan.inflation,
    overrides: {},
    returnOverrides: {},
  }
  const combined = useMemo(
    () => project({ ...base, monthly: plannedMonthly, oneTime: startingValue, annualReturn: rate }),
    [portfolio, plan.years, plan.stepUpPct, plan.inflation, rate, plannedMonthly, startingValue],
  )

  const perFund = useMemo(() => portfolio.map((f) => ({
    ...f,
    effectiveMonthly: f.monthly + plannedMonthly * (f.monthly / (monthly || 1)),
    effectiveStart: f.value + startingValue * (f.value / (MARKET_VALUE || 1)),
    projection: project({
      ...base,
      monthly: f.monthly + (Number(extra?.monthly) || 0) * (f.monthly / (monthly || 1)),
      oneTime: f.value + (Number(extra?.oneTime) || 0) * (f.value / (MARKET_VALUE || 1)),
      annualReturn: rate,
    }),
  })), [portfolio, plan.years, plan.stepUpPct, plan.inflation, rate, monthly, plannedMonthly, startingValue])

  const scenarios = useMemo(() => [10, 12, Number(pastRate.toFixed(1))].map((r) => ({
    rate: r,
    label: r === 10 ? 'Conservative' : r === 12 ? 'Base' : 'Past-data',
    result: project({ ...base, monthly: plannedMonthly, oneTime: startingValue, annualReturn: r }),
  })), [portfolio, plan.years, plan.stepUpPct, plan.inflation, plannedMonthly, startingValue])

  const scenarioData = useMemo(() => {
    const max = Math.max(...scenarios.map((s) => s.result.series.length), 0)
    return Array.from({ length: max }, (_, i) => {
      const row = { month: i + 1 }
      scenarios.forEach((s, j) => { row[`s${j}`] = Math.round(s.result.series[i]?.value || 0) })
      return row
    })
  }, [scenarios])

  const comparisonData = useMemo(() => {
    const max = Math.max(...perFund.map((f) => f.projection.series.length), 0)
    return Array.from({ length: max }, (_, i) => {
      const row = { month: i + 1 }
      perFund.forEach((f, j) => { row[`f${j}`] = Math.round(f.projection.series[i]?.value || 0) })
      return row
    })
  }, [perFund])

  const monthTicks = Array.from({ length: Math.floor(plan.years) + 1 }, (_, i) => i * 12)
  const allocation = portfolio.map((f, i) => ({ name: f.short, value: f.monthly, color: COLORS[i % COLORS.length] }))

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 pt-2">
        <span className="text-[10px] font-bold tracking-[.2em] text-[var(--accent)]">{name ? `${name.toUpperCase()}'S PORTFOLIO` : 'YOUR PORTFOLIO'} · {rupees(plannedMonthly)} / MONTH</span>
        <div className="h-px flex-1 bg-[var(--border)]" />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Your fund-wise SIP allocation</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">Your current ~₹9,500/mo, with ₹500 more in SBI Healthcare = ₹10,000/mo. Edit any line — everything below recalculates.</p>
          </div>
          <Badge tone="growth">Your market value {rupees(MARKET_VALUE, { compact: true })}</Badge>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          {portfolio.map((f, i) => (
            <div key={f.id} className="rounded-xl border border-[var(--border)] p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="truncate text-sm font-semibold">{f.short}</span>
                  </div>
                  <div className="mt-1 text-xs text-[var(--muted)]">{f.category} · 5y past CAGR {pct(f.cagr5y)} · code {f.code}</div>
                </div>
                <Badge>{pct(f.monthly / monthly * 100, 0)}</Badge>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Field label="Your monthly SIP (₹)">
                  <Input type="number" min={0} step={100} value={f.monthly} onChange={(e) => setMonthly(f.id, e.target.value)} />
                  <AmountWords value={f.monthly} />
                </Field>
                <div className="text-xs text-[var(--muted)]">
                  <div>Current value <strong className="text-[var(--text)]" data-money>{rupees(f.value, { compact: true })}</strong></div>
                  <div className="mt-1">You invested <strong className="text-[var(--text)]" data-money>{rupees(f.invested, { compact: true })}</strong></div>
                  <div className="mt-1">{f.id === 'sbi' ? 'Includes your extra ₹500' : 'From your Dhan order history'}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[var(--surface-2)] p-3 text-sm">
          <span>Your monthly SIP <strong className="text-base" data-money>{rupees(plannedMonthly)}</strong></span>
          <span className="text-[var(--muted)]">·</span>
          <span>Your starting value <strong className="text-base" data-money>{rupees(startingValue, { compact: true })}</strong></span>
          <span className="text-[var(--muted)]">·</span>
          <span>Your horizon <strong>{plan.years} years</strong> ({plan.years * 12} months)</span>
          <span className="text-[var(--muted)]">·</span>
          <span>Your step-up <strong>{plan.stepUpPct}%</strong></span>
          <Button className="ml-auto" onClick={applyPortfolioToPlan}>Use this as my plan</Button>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardTitle>Your monthly SIP split</CardTitle>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={allocation} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3} stroke="none">
                  {allocation.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Your return assumption</CardTitle>
              <div className="mt-1 text-xs text-[var(--muted)]">Horizon: {plan.years} years · {plan.years * 12} months</div>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              {[{ label: '10%', value: 10 }, { label: '12%', value: 12 }, { label: `Past ${pct(pastRate, 1)}`, value: Number(pastRate.toFixed(1)) }].map((r) => (
                <button key={r.label} onClick={() => update({ annualReturn: r.value })} className={`rounded-lg border px-2 py-1 text-xs font-semibold ${rate === r.value ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] text-[var(--muted)]'}`}>{r.label}</button>
              ))}
              <input className="h-8 w-20 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 text-xs text-[var(--text)]" type="number" step={0.5} value={rate} onChange={(e) => update({ annualReturn: Number(e.target.value) })} aria-label="Custom annual return" />
              <label className="flex items-center gap-1 text-xs text-[var(--muted)]">Years
                <input className="h-8 w-16 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 text-xs" type="number" min={1} max={40} value={plan.years} onChange={(e) => update({ years: Math.max(1, Math.min(40, Number(e.target.value) || 1)) })} />
              </label>
            </div>
          </div>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={scenarioData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="month" ticks={monthTicks} tickFormatter={(m) => `${m / 12}y`} tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
                <Tooltip content={<ChartTooltip labelFormatter={(m) => `Month ${m} · Year ${(m / 12).toFixed(1)}`} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {scenarios.map((s, i) => <Line key={s.label} type="monotone" dataKey={`s${i}`} name={`${s.label} ${s.rate}%`} stroke={COLORS[i]} dot={false} strokeWidth={2} />)}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">Each line now shows the full {plan.years}-year timeline — select a rate above and the projection below moves with it.</p>
        </Card>
      </div>

      <Card>
        <CardTitle>Your four funds, projected side by side</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Same return assumption for every fund, so you can see which SIP is doing the heavy lifting.</p>
        <div className="mt-3 h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={comparisonData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="month" ticks={monthTicks} tickFormatter={(m) => `${m / 12}y`} tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
              <Tooltip content={<ChartTooltip labelFormatter={(m) => `Month ${m}`} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {perFund.map((f, i) => <Line key={f.id} type="monotone" dataKey={`f${i}`} name={f.short} stroke={COLORS[i % COLORS.length]} dot={false} strokeWidth={2} />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardTitle>Your projected portfolio at {pct(rate, 1)} p.a. over {plan.years} years</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          {[
            ['Your projected portfolio', combined.final],
            ['Your value today', startingValue],
            ['Future SIP added', combined.invested - startingValue],
            ['Your total profit', combined.profit],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-[var(--surface-2)] p-3">
              <div className="text-xs text-[var(--muted)]">{label}</div>
              <div className="mt-1 text-xl font-extrabold" data-money>{rupees(value, { compact: true })}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={combined.series.map((s) => ({ ...s, value: Math.round(s.value), invested: Math.round(s.invested) }))} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="month" ticks={monthTicks} tickFormatter={(m) => `${m / 12}y`} tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
              <Tooltip content={<ChartTooltip labelFormatter={(m) => `Month ${m} · Year ${(m / 12).toFixed(1)}`} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="invested" name="Invested" stroke="var(--chart-invested)" fill="var(--accent-soft)" strokeWidth={2} />
              <Area type="monotone" dataKey="value" name="Portfolio" stroke="var(--chart-portfolio)" fill="var(--growth-soft)" strokeWidth={2.5} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm tabular">
            <thead className="text-xs uppercase text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]">
                <th className="py-2 text-left">Your fund</th><th className="py-2 text-right">SIP/mo</th>
                <th className="py-2 text-right">Today</th><th className="py-2 text-right">Projected</th><th className="py-2 text-right">Profit</th>
              </tr>
            </thead>
            <tbody>
              {perFund.map((f) => (
                <tr key={f.id} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2"><div className="max-w-[220px] truncate font-semibold">{f.short}</div><div className="text-xs text-[var(--muted)]">{f.category}</div></td>
                  <td className="py-2 text-right" data-money>{rupees(f.monthly)}</td>
                  <td className="py-2 text-right" data-money>{rupees(f.value, { compact: true })}</td>
                  <td className="py-2 text-right font-bold" data-money>{rupees(f.projection.final, { compact: true })}</td>
                  <td className="py-2 text-right text-[var(--growth)]" data-money>{rupees(f.projection.profit, { compact: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">Your plan is an estimate, not a promise. Your sector funds are ~47% of the portfolio — rebalance once a year.</p>
      </Card>
    </div>
  )
}
