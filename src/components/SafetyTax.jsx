import React, { useMemo, useState } from 'react'
import { Card, CardTitle, Badge, Input, Field } from './ui/index.jsx'
import { postTax } from '../lib/tax.js'
import { project } from '../lib/calculator.js'
import { rupees, pct } from '../lib/format.js'

export default function SafetyTax({ result, plan }) {
  const [expenses, setExpenses] = useState(40000)
  const [months, setMonths] = useState(6)
  const tax = useMemo(() => postTax({ final: result.final, invested: result.invested }), [result])
  const emergency = expenses * months
  const debtNeed = Math.max(0, emergency)
  const debtSIP = useMemo(() => debtNeed > 0
    ? project({ ...plan, years: 3, monthly: 0, oneTime: debtNeed, annualReturn: 7, overrides: {}, returnOverrides: {} }).invested / 36
    : 0, [debtNeed, plan])
  const gap = Math.max(0, debtNeed)

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardTitle>Post-tax picture</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Equity LTCG 12.5% above ₹1.25 L gain (simplified single-year view).</p>
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-[var(--muted)]">Profit</span><strong data-money>{rupees(tax.gain, { compact: true })}</strong></div>
          <div className="flex justify-between"><span className="text-[var(--muted)]">Taxable above exemption</span><strong data-money>{rupees(tax.taxable, { compact: true })}</strong></div>
          <div className="flex justify-between"><span className="text-[var(--muted)]">Estimated tax</span><strong className="text-red-500" data-money>{rupees(tax.tax, { compact: true })}</strong></div>
          <div className="flex justify-between border-t border-[var(--border)] pt-2"><span>Post-tax corpus</span><strong className="text-lg text-[var(--growth)]" data-money>{rupees(tax.postTax, { compact: true })}</strong></div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between"><CardTitle>Your safety sleeve</CardTitle><Badge tone={gap > 0 ? 'accent' : 'growth'}>{gap > 0 ? 'Needs building' : 'Funded'}</Badge></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Monthly expenses (₹)" moneyValue={expenses}><Input type="number" value={expenses} onChange={(e) => setExpenses(e.target.value)} /></Field>
          <Field label="Months of buffer"><Input type="number" min={1} max={24} value={months} onChange={(e) => setMonths(Number(e.target.value))} /></Field>
        </div>
        <p className="mt-3 text-sm">Emergency fund target: <strong data-money>{rupees(emergency, { compact: true })}</strong></p>
        <p className="mt-1 text-xs text-[var(--muted)]">To build this in 3 years at 7%, set aside about <strong data-money>{rupees(debtNeed / 36)}</strong>/month in an ultra-short debt fund (we found HDFC and Mirae options in the research).</p>
        <p className="mt-3 text-xs text-[var(--muted)]">This sits outside your equity SIP — it is the buffer that lets you stay invested when markets fall.</p>
      </Card>
    </div>
  )
}
