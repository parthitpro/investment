import React, { useMemo, useState } from 'react'
import { Card, CardTitle, Input, Field, Badge, Button, ChartTooltip } from './ui/index.jsx'
import { project } from '../lib/calculator.js'
import { rupees, pct } from '../lib/format.js'
import { DEFAULT_PORTFOLIO, blendedPastRate, totalMonthly } from '../lib/portfolio.js'
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine } from 'recharts'
import DateCompare from './DateCompare.jsx'

// Illustrative shapes only — actual premiums, bonuses and benefits vary by age, sum assured and policy document.
const PRESETS = [
  { name: 'Jeevan Anand (endowment)', premium: 55000, term: 20, premiumTerm: 20, sumAssured: 1000000, maturity: 1100000, bonus: 0, surrender: 180000 },
  { name: 'Jeevan Labh (limited pay)', premium: 42000, term: 25, premiumTerm: 16, sumAssured: 1000000, maturity: 1000000, bonus: 0, surrender: 150000 },
  { name: 'Jeevan Umang (whole life)', premium: 60000, term: 40, premiumTerm: 20, sumAssured: 800000, maturity: 800000, bonus: 0, surrender: 200000 },
  { name: 'Jeevan Lakshya', premium: 45000, term: 25, premiumTerm: 15, sumAssured: 1000000, maturity: 1000000, bonus: 0, surrender: 140000 },
  { name: 'Money Back (illustrative)', premium: 30000, term: 20, premiumTerm: 20, sumAssured: 500000, maturity: 250000, bonus: 0, surrender: 90000 },
]

function irr(flows) {
  const npv = (r) => flows.reduce((s, f) => s + f.amount / Math.pow(1 + r, f.year), 0)
  let lo = -0.999, hi = 10
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (npv(mid) > 0) lo = mid; else hi = mid
  }
  return ((lo + hi) / 2) * 100
}

export default function LICEvaluator() {
  const [p, setP] = useState({ name: '', premium: '', term: 20, premiumTerm: 20, sumAssured: '', maturity: '', bonus: '', surrender: '' })
  const [rate, setRate] = useState(12)
  const pastRate = blendedPastRate(DEFAULT_PORTFOLIO)
  const totalSip = totalMonthly(DEFAULT_PORTFOLIO)
  const set = (k, v) => setP({ ...p, [k]: Number(v) })

  const out = useMemo(() => {
    const flows = []
    for (let y = 0; y < Math.min(p.premiumTerm, p.term); y++) flows.push({ amount: -p.premium, year: y })
    const payout = (p.maturity + p.bonus * p.term) || p.surrender
    flows.push({ amount: payout, year: p.term })
    const policyIRR = irr(flows)
    const totalPremium = p.premium * Math.min(p.premiumTerm, p.term)

    const base = { oneTime: 0, stepUpPct: 0, inflation: 6, overrides: {}, returnOverrides: {} }
    const mix = DEFAULT_PORTFOLIO.map((f) => {
      const monthly = (p.premium / 12) * (f.monthly / totalSip)
      return { ...f, monthly, projection: project({ ...base, years: p.term, monthly, annualReturn: rate }) }
    })
    const mixFinal = mix.reduce((s, f) => s + f.projection.final, 0)
    const conservative = project({ ...base, years: p.term, monthly: p.premium / 12, annualReturn: 10 })
    const past = project({ ...base, years: p.term, monthly: p.premium / 12, annualReturn: pastRate })

    const cashflow = Array.from({ length: p.term + 1 }, (_, y) => ({
      year: y,
      premium: y < p.premiumTerm ? -p.premium : 0,
      benefit: y === p.term ? payout : 0,
    }))

    const growth = Array.from({ length: p.term + 1 }, (_, y) => ({
      year: y,
      paid: p.premium * Math.min(y, p.premiumTerm),
      fund: project({ ...base, years: y, monthly: p.premium / 12, annualReturn: rate }).final,
    }))

    return {
      policyIRR, totalPremium, payout, mix, mixFinal,
      conservativeFinal: conservative.final, pastFinal: past.final,
      cashflow, growth,
      gap: mixFinal - payout,
      verdict: policyIRR < rate - 3
        ? 'On money-return alone, this policy is much weaker than your mutual-fund mix.'
        : policyIRR < rate
          ? 'This policy trails your fund mix on return, but the gap is modest.'
          : 'On money-return alone, this policy keeps up with your fund mix.',
    }
  }, [p, rate, pastRate, totalSip])

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
        <div className="flex items-start gap-2">
          <Badge>How to read this page</Badge>
          <div className="text-sm text-[var(--muted)]">
            <p>1. Pick a policy preset (or type your own numbers).</p>
            <p>2. <strong>IRR</strong> = the annual return on the premiums you actually pay — not the sum assured agents quote.</p>
            <p>3. Compare it with the <strong>same premium in your four funds</strong>, at a return you choose.</p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>1 · Choose a policy</CardTitle>
          <Badge tone="growth">Illustrative presets</Badge>
        </div>
        <div className="no-print mt-3 flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <Button key={preset.name} variant={p.name === preset.name ? 'primary' : 'default'} onClick={() => setP({ ...preset })}>{preset.name}</Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">Replace with your policy document numbers. Money-back plans also pay survival benefits during the term — those are not modelled, so enter their total in "Maturity benefit".</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Policy name"><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
          <Field label="Yearly premium (₹)" moneyValue={p.premium}><Input type="number" value={p.premium} onChange={(e) => setP({ ...p, premium: e.target.value })} /></Field>
          <Field label="Policy term (years)"><Input type="number" value={p.term} onChange={(e) => set('term', e.target.value)} /></Field>
          <Field label="Premium paying years"><Input type="number" value={p.premiumTerm} onChange={(e) => set('premiumTerm', e.target.value)} /></Field>
          <Field label="Sum assured (₹)" moneyValue={p.sumAssured}><Input type="number" value={p.sumAssured} onChange={(e) => setP({ ...p, sumAssured: e.target.value })} /></Field>
          <Field label="Maturity benefit (₹)" moneyValue={p.maturity}><Input type="number" value={p.maturity} onChange={(e) => setP({ ...p, maturity: e.target.value })} /></Field>
          <Field label="Yearly bonus (₹)" moneyValue={p.bonus}><Input type="number" value={p.bonus} onChange={(e) => setP({ ...p, bonus: e.target.value })} /></Field>
          <Field label="Surrender value (₹)" moneyValue={p.surrender}><Input type="number" value={p.surrender} onChange={(e) => setP({ ...p, surrender: e.target.value })} /></Field>
        </div>
      </Card>

      <Card>
        <CardTitle>2 · What you pay vs what you get</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Bars below the line are premiums paid; the bar at year {p.term} is the benefit you receive back.</p>
        <div className="mt-3 h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={out.cashflow} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="year" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => `Y${v}`} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Bar dataKey="premium" name="Premium paid" fill="var(--chart-invested)" />
              <Bar dataKey="benefit" name="Benefit received" fill="var(--chart-portfolio)" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <DateCompare policy={p} />

      <Card className={out.policyIRR < rate - 3 ? 'border-red-500/40' : ''}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>3 · Verdict, in plain words</CardTitle>
          <Badge tone={out.policyIRR < rate - 3 ? 'accent' : 'growth'}>{out.policyIRR < rate - 3 ? 'Weaker on returns' : 'Compare carefully'}</Badge>
        </div>
        <p className="mt-2 text-sm">{out.verdict}</p>
        <p className="mt-1 text-sm">You pay <strong data-money>{rupees(out.totalPremium, { compact: true })}</strong> in total and get back <strong data-money>{rupees(out.payout, { compact: true })}</strong> at year {p.term}. That is <strong className={out.policyIRR >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}>{pct(out.policyIRR)} per year</strong>.</p>
        <p className="mt-2 text-xs text-[var(--muted)]">Money-return only. A policy also gives contractual death cover and forced discipline; funds are liquid and market-linked. Tax treatment differs. Not financial advice.</p>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>4 · Same premium in YOUR fund mix</CardTitle>
          <div className="no-print flex flex-wrap gap-2">
            {[10, 12, Number(pastRate.toFixed(1))].map((r) => (
              <Button key={r} variant={rate === r ? 'primary' : 'default'} onClick={() => setRate(r)}>{r === 10 ? 'Safe 10%' : r === 12 ? 'Base 12%' : `Past ${r}%`}</Button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-xs text-[var(--muted)]">Your ₹{p.premium.toLocaleString('en-IN')}/year is split exactly as your monthly SIP is: MOSL ₹3,500 · SBI ₹1,500 · Nippon ₹1,000 · Parag ₹4,000.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="text-xs text-[var(--muted)]">At safe 10%</div><div className="text-lg font-bold" data-money>{rupees(out.conservativeFinal, { compact: true })}</div></div>
          <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="text-xs text-[var(--muted)]">At base 12%</div><div className="text-lg font-bold" data-money>{rupees(out.mixFinal, { compact: true })}</div></div>
          <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="text-xs text-[var(--muted)]">At past {pct(pastRate, 1)}</div><div className="text-lg font-bold" data-money>{rupees(out.pastFinal, { compact: true })}</div></div>
        </div>
        <div className="mt-4 h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={out.growth} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="year" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => `Y${v}`} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="paid" name="Premiums paid" stroke="var(--chart-invested)" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="fund" name={`Your funds @ ${rate}%`} stroke="var(--chart-portfolio)" dot={false} strokeWidth={2.5} />
              <ReferenceLine y={out.payout} stroke="var(--warn)" strokeDasharray="5 4" label="Policy benefit" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardTitle>Fund-by-fund split of the same premium</CardTitle>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm tabular">
            <thead className="text-xs uppercase text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]"><th className="py-2 text-left">Your fund</th><th className="py-2 text-right">Monthly</th><th className="py-2 text-right">Projected at {rate}%</th></tr>
            </thead>
            <tbody>
              {out.mix.map((f) => (
                <tr key={f.id} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2">{f.short}</td>
                  <td className="py-2 text-right" data-money>{rupees(f.monthly)}</td>
                  <td className="py-2 text-right font-semibold" data-money>{rupees(f.projection.final, { compact: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
