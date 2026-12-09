import React, { useState } from 'react'
import { ChevronDown, RotateCcw, Plus } from 'lucide-react'
import { Button, Card, CardTitle, Field, Input, Slider, Badge, Switch, AmountWords } from '../ui/index.jsx'
import { monthlyContribution } from '../../lib/calculator.js'
import { rupees, ageAt } from '../../lib/format.js'

const presets = [
  { years: 35, label: 'to age 35' },
  { years: 40, label: 'to age 40' },
  { years: 60, label: 'to age 60' },
]

export function StepYears({ plan, update }) {
  const startAge = ageAt(plan.dob, 0)
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <CardTitle>1 · How many years are you planning for?</CardTitle>
        <Badge>Age {startAge} → {ageAt(plan.dob, plan.years)}</Badge>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <div className="mb-2 text-3xl font-extrabold gradient-text" data-money>{plan.years} years</div>
          <Slider min={1} max={40} value={plan.years} onValueChange={(years) => update({ years })} />
          <div className="no-print mt-3 flex flex-wrap gap-2">
            {presets.map(({ years, label }) => (
              <Button key={label} onClick={() => update({ years: Math.max(1, years - startAge) })}>{label}</Button>
            ))}
          </div>
        </div>
        <Field label="Your date of birth" hint="Used for age milestones">
          <Input type="date" value={plan.dob} onChange={(e) => update({ dob: e.target.value })} />
        </Field>
      </div>
    </Card>
  )
}

export function StepAmount({ plan, update, requiredMonthly }) {
  const isGoal = plan.mode === 'goal'
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <CardTitle>2 · {isGoal ? 'What corpus do you want?' : 'How much will you invest each month?'}</CardTitle>
        {isGoal && <Badge tone="growth">Needed ≈ {rupees(requiredMonthly, { compact: true })}/mo</Badge>}
      </div>
      {isGoal ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Target corpus">
              <Input type="number" min={0} step={100000} value={plan.goalTarget} onChange={(e) => update({ goalTarget: Number(e.target.value) })} />
              <AmountWords value={plan.goalTarget} />
            </Field>
            <div className="flex items-end">
              <p className="text-sm text-[var(--muted)]">
                Solved for you: <strong className="text-[var(--text)]" data-money>{rupees(requiredMonthly)}/month</strong> at {plan.annualReturn}% with your step-up. You can edit every other input below.
              </p>
            </div>
          </div>
          {requiredMonthly > (Number(plan.monthly) || 0) && (
            <div className="afford-panel">
              That is <strong data-money>{rupees(requiredMonthly - (Number(plan.monthly) || 0))}/month more</strong> than your ₹{(Number(plan.monthly) || 0).toLocaleString('en-IN')} starting point. You don't have to force it — try giving yourself more time or a stronger step-up:
              <div className="afford-actions">
                <Button onClick={() => update({ years: Math.min(40, plan.years + 3) })}>Extend by 3 years</Button>
                <Button onClick={() => update({ stepUpPct: Math.min(30, plan.stepUpPct + 5) })}>Raise step-up by 5%</Button>
                <Button onClick={() => update({ annualReturn: Math.min(25, plan.annualReturn + 1) })}>Try +1% return</Button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div>
          <div className="mb-2 text-3xl font-extrabold gradient-text" data-money>{rupees(plan.monthly)}/mo</div>
          <AmountWords value={plan.monthly} />
          <Slider min={0} max={100000} step={500} value={plan.monthly} onValueChange={(monthly) => update({ monthly })} />
          <div className="no-print mt-2 flex gap-2">
            {[5000, 10000, 25000, 50000].map((v) => <Button key={v} onClick={() => update({ monthly: v })}>{rupees(v, { compact: true })}</Button>)}
          </div>
        </div>
      )}
    </Card>
  )
}

export function StepOneTime({ plan, update }) {
  return (
    <Card>
      <CardTitle>5 · Any one-time amount to start? (optional)</CardTitle>
      <div className="mt-4 max-w-sm">
        <Input type="number" min={0} step={1000} value={plan.oneTime} onChange={(e) => update({ oneTime: Number(e.target.value) })} />
        <AmountWords value={plan.oneTime} />
        <p className="mt-2 text-xs text-[var(--muted)]">Invested at month zero, before your first monthly SIP.</p>
      </div>
    </Card>
  )
}

export function StepStepUp({ plan, update }) {
  const year15 = (Number(plan.monthly) + (plan.years - 1) * (Number(plan.stepUpAmount) || 0)) *
    Math.pow(1 + (Number(plan.stepUpPct) || 0) / 100, Math.max(0, plan.years - 1))
  return (
    <Card>
      <CardTitle>6 · Step-up your SIP every year</CardTitle>
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <div>
          <Field label="Annual increase (%)">
            <Slider min={0} max={30} value={plan.stepUpPct} onValueChange={(stepUpPct) => update({ stepUpPct })} />
          </Field>
          <div className="mt-1 text-sm font-bold text-[var(--accent)]">{plan.stepUpPct}% per year</div>
        </div>
        <Field label="Or add a fixed ₹ increase each year" hint="both can apply">
          <Input type="number" min={0} step={500} value={plan.stepUpAmount} onChange={(e) => update({ stepUpAmount: Number(e.target.value) })} />
          <AmountWords value={plan.stepUpAmount} />
        </Field>
      </div>
      <p className="mt-4 rounded-lg bg-[var(--surface-2)] p-3 text-sm text-[var(--muted)]">
        {(Number(plan.stepUpPct) || 0) > 0 || (Number(plan.stepUpAmount) || 0) > 0 ? (
          <>Your contribution starts at <strong className="text-[var(--text)]" data-money>{rupees(plan.monthly)}</strong> and reaches about{' '}
            <strong className="text-[var(--text)]" data-money>{rupees(year15)}</strong> by year {plan.years}.</>
        ) : (
          <>Your monthly SIP stays fixed at <strong className="text-[var(--text)]" data-money>{rupees(plan.monthly)}</strong> across the entire plan.</>
        )}
      </p>
    </Card>
  )
}

export function StepMonthEditor({ plan, update }) {
  const [openYear, setOpenYear] = useState(null)
  const [bulk, setBulk] = useState({})
  const [globalBulk, setGlobalBulk] = useState('')
  const years = Math.min(40, Math.max(0, Math.round(plan.years)))

  const applyGlobal = () => {
    const amount = Number(globalBulk) || 0
    if (!amount) return
    const next = { ...(plan.overrides || {}) }
    for (let m = 0; m < years * 12; m++) next[m] = { type: 'add', amount }
    update({ overrides: next })
  }

  const setOverride = (m, patch) => {
    const next = { ...(plan.overrides || {}) }
    next[m] = { ...(next[m] || { type: 'set', amount: monthlyContribution(plan, m) }), ...patch }
    update({ overrides: next })
  }
  const clearOverride = (m) => {
    const next = { ...(plan.overrides || {}) }
    delete next[m]
    update({ overrides: next })
  }
  const applyBulk = (y) => {
    const amount = Number(bulk[y]) || 0
    if (!amount) return
    const next = { ...(plan.overrides || {}) }
    for (let i = 0; i < 12; i++) {
      const m = y * 12 + i
      if (m >= years * 12) break
      next[m] = { type: 'add', amount }
    }
    update({ overrides: next })
  }

  return (
    <Card>
      <CardTitle>7 · Edit any month (fine-tuning)</CardTitle>
      <p className="mt-1 text-xs text-[var(--muted)]">
        Each month has a <strong>SET</strong> / <strong>+ EXTRA</strong> toggle — SET replaces that month's SIP, + EXTRA adds to the computed SIP. Reset returns it to the computed value.
      </p>
      <div className="mt-4 text-[10px] font-bold tracking-[.18em] text-[var(--accent)]">A · BULK TOP-UPS</div>
      <div className="no-print mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface-2)] p-3">
        <Input className="h-9 w-44" type="number" placeholder="₹ extra every month" value={globalBulk} onChange={(e) => setGlobalBulk(e.target.value)} />
        <Button onClick={applyGlobal}><Plus size={14} /> Add to all months</Button>
        <span className="text-xs text-[var(--muted)]">Useful for a permanent top-up to your SIP.</span>
      </div>
      <AmountWords value={globalBulk} />
      <div className="mt-5 text-[10px] font-bold tracking-[.18em] text-[var(--accent)]">B · INDIVIDUAL MONTHS</div>
      <div className="mt-2 space-y-2">
        {Array.from({ length: years }, (_, y) => {
          const open = openYear === y
          return (
            <div key={y} className="rounded-xl border border-[var(--border)]">
              <button className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold" onClick={() => setOpenYear(open ? null : y)}>
                <span>Year {y + 1} <span className="font-normal text-[var(--muted)]">· age {ageAt(plan.dob, y)} → {ageAt(plan.dob, y + 1)}</span></span>
                <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>
              {open && (
                <div className="border-t border-[var(--border)] p-3">
                  <div className="no-print mb-3 flex flex-wrap items-center gap-2">
                    <Input className="max-w-[160px]" type="number" placeholder="₹ extra to all 12" value={bulk[y] ?? ''} onChange={(e) => setBulk({ ...bulk, [y]: e.target.value })} />
                    <Button onClick={() => applyBulk(y)}><Plus size={14} /> Apply to year</Button>
                  </div>
                  <AmountWords value={bulk[y]} />
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 12 }, (_, i) => {
                      const m = y * 12 + i
                      if (m >= years * 12) return null
                      const override = plan.overrides?.[m]
                      const mode = override?.type === 'add' ? 'add' : 'set'
                      const base = monthlyContribution(plan, m)
                      const effective = override
                        ? (mode === 'set' ? override.amount : base + override.amount)
                        : base
                      const setAbsolute = () => setOverride(m, { type: 'set', amount: Math.round(effective) })
                      const setAddMode = () => setOverride(m, { type: 'add', amount: override?.type === 'add' ? override.amount : 0 })
                      const typedAmount = mode === 'add' ? (override?.amount || 0) : effective
                      const activeChip = 'rounded border border-[var(--growth)] bg-[var(--growth-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--growth)]'
                      const idleChip = 'rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)] hover:border-[var(--accent)]'
                      return (
                        <div key={m} className="rounded-lg bg-[var(--surface-2)] p-2">
                          <div className="mb-1 flex items-center gap-1">
                            <span className="mr-auto text-xs font-semibold text-[var(--muted)]">M{m + 1}</span>
                            <button onClick={setAbsolute} className={mode === 'set' ? activeChip : idleChip} title="Replace this month's SIP with an exact amount">SET</button>
                            <button onClick={setAddMode} className={mode === 'add' ? activeChip : idleChip} title="Add extra rupees on top of this month's computed SIP">+ EXTRA</button>
                            {override && <Button className="h-6 w-6 p-0" onClick={() => clearOverride(m)} aria-label="Reset month"><RotateCcw size={12} /></Button>}
                          </div>
                          <div className="mb-1 text-[10px] text-[var(--muted)]" data-money>base {rupees(base)}</div>
                          <div className="flex items-center gap-1">
                            <span className="w-10 shrink-0 text-[10px] text-[var(--muted)]">{mode === 'add' ? 'Add ₹' : 'Set ₹'}</span>
                            <Input
                              className="h-8 px-2 text-xs"
                              type="number"
                              value={Math.round(typedAmount)}
                              onChange={(e) => setOverride(m, { type: mode, amount: Number(e.target.value) })}
                            />
                          </div>
                          <AmountWords value={typedAmount} />
                          {mode === 'add' && <div className="mt-1 text-[10px] font-semibold text-[var(--growth)]" data-money>That month: {rupees(effective)}</div>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}

export function StepExtraInvestment({ extra, setExtra, name, monthly }) {
  const sip = Number(monthly) || 0
  return (
    <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
      <CardTitle>3 · How much more do you want to invest?</CardTitle>
      <p className="mt-1 text-xs text-[var(--muted)]">
        {name ? `${name}, your` : 'Your'} {sip > 0 ? `${rupees(sip)}/month is` : 'monthly SIP is'} already working. If you have extra cash — a bonus, a saving, or spare month — add it here and see what it does to your plan.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Extra every month (₹)" hint="on top of your SIP">
          <Input type="number" min={0} step={500} value={extra.monthly} onChange={(e) => setExtra({ ...extra, monthly: Number(e.target.value) || 0 })} />
          <AmountWords value={extra.monthly} />
        </Field>
        <Field label="Extra one-time (₹)" hint="added to your starting value">
          <Input type="number" min={0} step={1000} value={extra.oneTime} onChange={(e) => setExtra({ ...extra, oneTime: Number(e.target.value) || 0 })} />
          <AmountWords value={extra.oneTime} />
        </Field>
      </div>
      {(extra.monthly > 0 || extra.oneTime > 0) && (
        <p className="mt-3 rounded-lg bg-[var(--surface-2)] p-3 text-sm" data-money>
          Nice — you're adding {extra.monthly > 0 ? `${rupees(extra.monthly)}/month` : ''}{extra.monthly > 0 && extra.oneTime > 0 ? ' and ' : ''}{extra.oneTime > 0 ? `${rupees(extra.oneTime, { compact: true })} once` : ''} to your plan.
        </p>
      )}
    </Card>
  )
}

export function StepReturns({ plan, update }) {
  const [advanced, setAdvanced] = useState(false)
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <CardTitle>4 · Expected market return &amp; inflation</CardTitle>
        <div className="flex items-center gap-2 text-xs"><Switch checked={advanced} onCheckedChange={setAdvanced} /> Advanced</div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <Field label="Annual return (%)" hint="an assumption, not a promise">
            <Slider min={0} max={25} step={0.5} value={plan.annualReturn} onValueChange={(annualReturn) => update({ annualReturn })} />
          </Field>
          <div className="mt-1 text-lg font-bold text-[var(--growth)]">{plan.annualReturn}% p.a.</div>
          <div className="no-print mt-2 flex gap-2">
            {[8, 12, 15].map((r) => <Button key={r} onClick={() => update({ annualReturn: r })}>{r}%</Button>)}
          </div>
        </div>
        <Field label="Inflation (%)" hint="for today's ₹ value">
          <Slider min={0} max={12} step={0.5} value={plan.inflation} onValueChange={(inflation) => update({ inflation })} />
          <span className="mt-1 block text-sm font-bold">{plan.inflation}%</span>
        </Field>
      </div>
      {advanced && (
        <div className="mt-5 rounded-xl bg-[var(--surface-2)] p-3">
          <p className="mb-2 text-xs font-semibold text-[var(--muted)]">Override return for a specific year (%)</p>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: Math.round(plan.years) }, (_, y) => (
              <label key={y} className="flex items-center gap-1 text-xs">
                Y{y + 1}
                <input
                  className="input h-7 w-16 px-1 text-xs"
                  type="number"
                  placeholder={String(plan.annualReturn)}
                  value={plan.returnOverrides?.[y] ?? ''}
                  onChange={(e) => {
                    const next = { ...(plan.returnOverrides || {}) }
                    if (e.target.value === '') delete next[y]
                    else next[y] = Number(e.target.value)
                    update({ returnOverrides: next })
                  }}
                />
              </label>
            ))}
          </div>
        </div>
      )}
      <p className="mt-4 text-xs text-[var(--muted)]">Markets are uncertain — use the scenario chart below to see a range, not a single prediction.</p>
    </Card>
  )
}
