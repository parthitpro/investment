import React, { useMemo, useState } from 'react'
import { Card, CardTitle, Badge, Input, Field, ChartTooltip } from './ui/index.jsx'
import { project } from '../lib/calculator.js'
import { rupees, pct, toISO } from '../lib/format.js'
import { xirr } from '../lib/xirr.js'
import { TRANSACTIONS, LAST_KNOWN_NAVS, parseBoughtDate } from '../lib/transactions.js'
import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine } from 'recharts'

// Derived from the same Dhan order data the Transactions tab uses, so this
// "actual record" can never go stale when new buys or NAVs are added.
const dmyToIso = (dmy) => {
  const m = String(dmy || '').match(/^(\d{2})-(\d{2})-(\d{4})$/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : ''
}
const ACTUAL_START = TRANSACTIONS.map((t) => parseBoughtDate(t[0])).filter(Boolean).sort()[0] || '2026-04-06'
const ACTUAL_LATEST = dmyToIso(Object.values(LAST_KNOWN_NAVS).find((n) => n?.date)?.date) || '2026-12-10'
const ACTUAL_INVESTED = TRANSACTIONS.reduce((sum, t) => sum + t[4], 0)
const ACTUAL_VALUE = TRANSACTIONS.reduce(
  (sum, t) => sum + t[2] * (LAST_KNOWN_NAVS[t[1]]?.nav || t[3]),
  0,
)
const ACTUAL_LOTS = TRANSACTIONS.length

function addMonths(iso, n) {
  const d = new Date(iso + 'T00:00:00')
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toISO(d)
}
function addYears(iso, n) {
  const d = new Date(iso + 'T00:00:00')
  d.setFullYear(d.getFullYear() + n)
  return toISO(d)
}
function yearsBetween(a, b) { return (new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000 / 365.25 }

export default function DateCompare({ policy }) {
  const [start, setStart] = useState(ACTUAL_START)
  const [rate, setRate] = useState(12)
  const [sipManual, setSipManual] = useState(null)
  const sip = sipManual !== null ? sipManual : (Number(policy.premium) / 12 || 0)

  const out = useMemo(() => {
    const term = Math.max(1, Number(policy.term) || 20)
    const premium = Number(policy.premium) || 0
    const premiumTerm = Math.max(1, Number(policy.premiumTerm) || term)
    const benefit = (Number(policy.maturity) + Number(policy.bonus) * term) || Number(policy.surrender) || 0
    const end = addYears(start, term)
    const months = Math.round(yearsBetween(start, end) * 12)

    const policyFlows = []
    for (let y = 0; y < Math.min(premiumTerm, term); y++) policyFlows.push({ date: addYears(start, y), amount: -premium, type: 'Premium paid' })
    policyFlows.push({ date: end, amount: benefit, type: 'Maturity benefit' })

    const sipProjected = project({ years: term, monthly: sip, oneTime: 0, stepUpPct: 0, annualReturn: rate, inflation: 6, overrides: {}, returnOverrides: {} })
    const mfFlows = []
    for (let m = 0; m < months; m++) mfFlows.push({ date: addMonths(start, m), amount: -sip, type: 'SIP' })

    const policyIRR = xirr(policyFlows.map((f) => ({ amount: f.amount, year: yearsBetween(start, f.date) })))
    const mfIRR = xirr([...mfFlows.map((f) => ({ amount: f.amount, year: yearsBetween(start, f.date) })), { amount: sipProjected.final, year: yearsBetween(start, end) }])
    const policyPaid = premium * Math.min(premiumTerm, term)
    const mfPaid = sip * months

    const chart = Array.from({ length: months + 1 }, (_, m) => {
      const date = addMonths(start, m)
      const year = m / 12
      const premiumsPaid = premium * Math.min(Math.floor(year) + 1, premiumTerm)
      const mfPaidToDate = sip * m
      const mfCorpus = project({ years: year, monthly: sip, oneTime: 0, stepUpPct: 0, annualReturn: rate, inflation: 6, overrides: {}, returnOverrides: {} }).final
      return {
        month: m,
        date,
        policyIn: premiumsPaid,
        mfIn: mfPaidToDate,
        mfCorpus,
        policyValue: year >= term - 0.01 ? benefit : premiumsPaid,
      }
    })

    return { term, end, policyFlows, mfFlows, policyIRR, mfIRR, policyPaid, mfPaid, benefit, mfFinal: sipProjected.final, chart }
  }, [policy, start, rate, sip])

  const score = [
    ['Total you pay', out.policyPaid, out.mfPaid],
    ['Value at the end', out.benefit, out.mfFinal],
    ['Net gain', out.benefit - out.policyPaid, out.mfFinal - out.mfPaid],
  ]

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>Real dates, side by side</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Your first MF buy was <strong>{ACTUAL_START}</strong>; latest NAV <strong>{ACTUAL_LATEST}</strong>. Set the policy start date to the same day so both timelines are identical. Policy numbers must come from your quote — nothing here is invented.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <Field label="Same start date (DD-MM-YYYY)"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Policy end date"><Input value={out.end} readOnly /></Field>
          <Field label="Your SIP (₹/mo) · auto = policy premium ÷ 12" moneyValue={sip}>
            <Input type="number" value={sip} onChange={(e) => setSipManual(Number(e.target.value))} />
            {sipManual !== null && <button className="text-[10px] text-[var(--accent)]" onClick={() => setSipManual(null)}>reset to equal premium</button>}
          </Field>
          <Field label="Fund return assumption (%)"><Input type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} /></Field>
        </div>
      </Card>

      <Card>
        <CardTitle>Money in — exact dates</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Purple = policy premium on each anniversary. Green = your SIP on the same day of each month.</p>
        <div className="mt-3 h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={out.chart} margin={{ top: 10, right: 10, left: 4, bottom: 16 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={60} tickFormatter={(d) => d.slice(0, 7)} />
              <YAxis yAxisId="left" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={72} />
              <YAxis yAxisId="right" orientation="right" hide />
              <Tooltip content={<ChartTooltip labelFormatter={(d) => `Date ${d}`} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area yAxisId="left" type="stepAfter" dataKey="mfCorpus" name="Your MF corpus" stroke="var(--chart-portfolio)" fill="var(--chart-portfolio)" fillOpacity={0.12} dot={false} />
              <Line yAxisId="right" type="stepAfter" dataKey="policyIn" name="Policy premiums paid" stroke="var(--chart-invested)" dot={false} strokeWidth={2} />
              <Line yAxisId="right" type="stepAfter" dataKey="mfIn" name="Your SIP paid" stroke="var(--growth)" dot={false} strokeWidth={2} strokeDasharray="5 3" />
              <ReferenceLine yAxisId="left" y={out.benefit} stroke="var(--warn)" strokeDasharray="5 4" label="Policy benefit" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardTitle>Final scorecard — {out.end}</CardTitle>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm tabular">
            <thead className="text-xs uppercase text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]"><th className="py-2 text-left">Measure</th><th className="py-2 text-right">LIC policy</th><th className="py-2 text-right">Your MF SIP</th><th className="py-2 text-right">Winner</th></tr>
            </thead>
            <tbody>
              {score.map(([label, a, b]) => (
                <tr key={label} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2">{label}</td>
                  <td className="py-2 text-right" data-money>{rupees(a, { compact: true })}</td>
                  <td className="py-2 text-right" data-money>{rupees(b, { compact: true })}</td>
                  <td className="py-2 text-right"><Badge tone={b >= a ? 'growth' : 'accent'}>{b >= a ? 'MF' : 'Policy'}</Badge></td>
                </tr>
              ))}
              <tr className="border-b border-[var(--border)] last:border-0">
                <td className="py-2">Annual return (XIRR)</td>
                <td className={`py-2 text-right ${out.policyIRR >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>{pct(out.policyIRR)}</td>
                <td className="py-2 text-right text-[var(--growth)]">{pct(out.mfIRR)}</td>
                <td className="py-2 text-right"><Badge tone={out.mfIRR >= out.policyIRR ? 'growth' : 'accent'}>{out.mfIRR >= out.policyIRR ? 'MF' : 'Policy'}</Badge></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">Both sides now pay the <strong>same total amount</strong> (policy premium ÷ 12 = your monthly SIP). A zero policy gain means the maturity benefit only returns your premiums — enter the real bonus/benefit from your quote if it pays more.</p>
        <p className="mt-1 text-xs text-[var(--muted)]">MF future values use your chosen rate — a projection after the last actual NAV on <strong>{ACTUAL_LATEST}</strong>, clearly separated from your real {ACTUAL_LOTS}-buy record.</p>
      </Card>

      <Card>
        <CardTitle>Your actual buying record (no assumptions)</CardTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="text-xs text-[var(--muted)]">First buy</div><div className="mt-1 font-bold">{ACTUAL_START}</div></div>
          <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="text-xs text-[var(--muted)]">Last NAV</div><div className="mt-1 font-bold">{ACTUAL_LATEST}</div></div>
          <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="text-xs text-[var(--muted)]">You invested</div><div className="mt-1 font-bold" data-money>{rupees(ACTUAL_INVESTED, { compact: true })}</div></div>
          <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="text-xs text-[var(--muted)]">Market value</div><div className="mt-1 font-bold" data-money>{rupees(ACTUAL_VALUE, { compact: true })}</div></div>
        </div>
      </Card>
    </div>
  )
}
