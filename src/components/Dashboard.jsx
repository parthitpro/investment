import React from 'react'
import { Switch } from './ui/index.jsx'
import SummaryCards from './SummaryCards.jsx'
import { GrowthChart, SplitChart } from './Charts.jsx'
import YearTable from './YearTable.jsx'
import ScenarioChart from './ScenarioChart.jsx'
import SavedPlans from './SavedPlans.jsx'
import InsightPanel from './InsightPanel.jsx'
import { rupees, ageAt } from '../lib/format.js'
import { monthlyContribution } from '../lib/calculator.js'

export default function Dashboard({ plan, result, insights, absolute, onAbsolute, savedPlans, overlayIds, onSave, onDelete, onLoad, onToggleOverlay, update }) {
  const overrideEntries = Object.entries(plan.overrides || {})
  const overrideCount = overrideEntries.length
  const overrideExtra = overrideEntries.reduce((sum, [m, o]) => {
    const base = monthlyContribution(plan, Number(m))
    return sum + (o.type === 'add' ? (Number(o.amount) || 0) : (Number(o.amount) || 0) - base)
  }, 0)

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-end gap-2 text-xs text-[var(--muted)]">
        <Switch checked={absolute} onCheckedChange={onAbsolute} /> Show absolute ₹ instead of %
      </div>
      <div className="sticky-summary -mx-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)]/90 px-3 py-2 text-xs shadow-sm backdrop-blur">
        <span className="text-[var(--muted)]">Live portfolio <strong className="ml-1 text-sm text-[var(--text)]" data-money>{rupees(result.final, { compact: true })}</strong></span>
        <span className="text-[var(--muted)]">Invested <strong className="ml-1 text-[var(--text)]" data-money>{rupees(result.invested, { compact: true })}</strong></span>
        <span className="text-[var(--muted)]">Age <strong className="ml-1 text-[var(--text)]">{ageAt(plan.dob, 0)} → {ageAt(plan.dob, plan.years)}</strong></span>
      </div>
      {overrideCount > 0 && (
        <div className="no-print flex flex-wrap items-center gap-2 rounded-lg border border-[var(--warn)]/40 bg-[var(--warn)]/10 px-3 py-2 text-xs">
          <span className="badge badge-accent">Fine-tuning active</span>
          <span>{overrideCount} month(s) overridden · {overrideExtra >= 0 ? '+' : ''}{rupees(overrideExtra, { compact: true })} vs computed SIP</span>
        </div>
      )}
      <SummaryCards result={result} plan={plan} absolute={absolute} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2"><GrowthChart result={result} plan={plan} showReal /></div>
        <SplitChart result={result} />
      </div>
      <InsightPanel insights={insights} />
      <ScenarioChart plan={plan} update={update} />
      <YearTable result={result} plan={plan} />
      <SavedPlans
        plan={plan}
        savedPlans={savedPlans}
        onSave={onSave}
        onDelete={onDelete}
        onLoad={onLoad}
        overlayIds={overlayIds}
        onToggleOverlay={onToggleOverlay}
      />
    </div>
  )
}
