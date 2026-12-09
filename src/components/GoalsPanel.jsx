import React, { useMemo, useState, useEffect } from 'react'
import { Plus, Trash2, ShieldAlert } from 'lucide-react'
import { Card, CardTitle, Button, Input, Field, Badge } from './ui/index.jsx'
import { project } from '../lib/calculator.js'
import { solveRequiredMonthly } from '../lib/goalSolver.js'
import { rupees, pct, ageAt } from '../lib/format.js'

const KEY = 'wealthpath:goals'
const seed = [{ id: 'g1', name: 'Retirement', target: 30000000, years: 34 }, { id: 'g2', name: 'House', target: 10000000, years: 12 }]

export default function GoalsPanel({ plan, monthly }) {
  const [goals, setGoals] = useState(() => {
    try { const raw = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(raw) ? raw : seed } catch { return seed }
  })
  const [form, setForm] = useState({ name: '', target: '', years: '' })

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(goals)) }, [goals])

  const add = () => {
    if (!form.name || !form.target || !form.years) return
    setGoals([...goals, { id: String(Date.now()), name: form.name, target: Number(form.target), years: Number(form.years) }])
    setForm({ name: '', target: '', years: '' })
  }

  const rows = useMemo(() => goals.map((g) => {
    const gp = { ...plan, years: g.years, goalTarget: g.target, mode: 'goal' }
    const required = solveRequiredMonthly(gp)
    const normal = project({ ...gp, monthly: Math.min(monthly, required) })
    const calm = project({ ...gp, monthly: Math.min(monthly, required), returnOverrides: { 0: 0, 1: 0 } })
    const crash = project({ ...gp, monthly: Math.min(monthly, required), returnOverrides: { 5: -30 } })
    return { ...g, required, normal, calm, crash, onTrack: monthly >= required }
  }), [goals, plan, monthly])

  const totalRequired = rows.reduce((s, r) => s + r.required, 0)

  return (
    <Card>
      <div className="flex items-start gap-2 rounded-xl bg-[var(--accent-soft)] p-3 text-sm">
        <ShieldAlert size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
        <p>Your goals, checked against your {rupees(monthly)}/month SIP — including a <strong>0% return for the first 2 years</strong> and a <strong>−30% crash year</strong>.</p>
      </div>

      <div className="mt-4 space-y-2">
        {rows.map((g) => (
          <div key={g.id} className="rounded-xl border border-[var(--border)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">{g.name} <span className="text-xs text-[var(--muted)]">· age {ageAt(plan.dob, g.years)}</span></div>
                <div className="text-xs text-[var(--muted)]">Target {rupees(g.target, { compact: true })} in {g.years} years</div>
              </div>
              <Badge tone={g.onTrack ? 'growth' : 'accent'}>{g.onTrack ? 'On track' : `Need ${rupees(g.required, { compact: true })}/mo`}</Badge>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--border)]">
              <div className="h-full rounded-full bg-[var(--growth)]" style={{ width: `${Math.min(100, monthly / g.required * 100)}%` }} />
            </div>
            <div className="mt-2 grid gap-2 text-xs sm:grid-cols-3">
              <div className="rounded-lg bg-[var(--surface-2)] p-2">Normal <strong className="block" data-money>{rupees(g.normal.final, { compact: true })}</strong></div>
              <div className="rounded-lg bg-[var(--surface-2)] p-2">2 yrs at 0% <strong className="block" data-money>{rupees(g.calm.final, { compact: true })}</strong></div>
              <div className="rounded-lg bg-[var(--surface-2)] p-2">One −30% year <strong className="block" data-money>{rupees(g.crash.final, { compact: true })}</strong></div>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">Even in the bad cases, you still reach {pct(Math.min(100, g.calm.final / g.target * 100), 0)} / {pct(Math.min(100, g.crash.final / g.target * 100), 0)} of the target.</p>
            <button className="mt-2 text-xs text-red-500" onClick={() => setGoals(goals.filter((x) => x.id !== g.id))}><Trash2 size={12} className="inline" /> remove</button>
          </div>
        ))}
      </div>

      <div className="no-print mt-4 grid gap-2 sm:grid-cols-4">
        <Input placeholder="Goal name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Field label="Target ₹" moneyValue={form.target}><Input type="number" placeholder="Target ₹" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} /></Field>
        <Input type="number" placeholder="Years" value={form.years} onChange={(e) => setForm({ ...form, years: e.target.value })} />
        <Button onClick={add}><Plus size={14} /> Add goal</Button>
      </div>
      <p className="mt-2 text-xs text-[var(--muted)]">Total required across all goals: <strong data-money>{rupees(totalRequired, { compact: true })}/month</strong> vs your {rupees(monthly, { compact: true })}.</p>
    </Card>
  )
}
