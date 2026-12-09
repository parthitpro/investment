import React, { useState } from 'react'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import {
  StepYears, StepAmount, StepReturns, StepOneTime, StepStepUp, StepMonthEditor, StepExtraInvestment,
} from './steps/index.jsx'

export default function Wizard({ plan, update, requiredMonthly, extra, setExtra, name }) {
  const [showFine, setShowFine] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 pt-2">
        <span className="text-[10px] font-bold tracking-[.2em] text-[var(--accent)]">{name ? `STEP 01 — ${name.toUpperCase()}'S PLAN` : 'STEP 01 — YOUR PLAN'}</span>
        <div className="h-px flex-1 bg-[var(--border)]" />
      </div>

      {/* Core inputs first: assumptions are set before results are shown. */}
      <StepYears plan={plan} update={update} />
      <StepAmount plan={plan} update={update} requiredMonthly={requiredMonthly} />
      <StepExtraInvestment extra={extra} setExtra={setExtra} name={name} monthly={plan.monthly} />
      <StepReturns plan={plan} update={update} />
      <StepOneTime plan={plan} update={update} />
      <StepStepUp plan={plan} update={update} />

      <div className="flex items-center gap-3 pt-4">
        <span className="text-[10px] font-bold tracking-[.2em] text-[var(--accent)]">OPTIONAL — FINE-TUNING</span>
        <div className="h-px flex-1 bg-[var(--border)]" />
      </div>
      <button
        onClick={() => setShowFine(!showFine)}
        className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-sm font-semibold"
      >
        <span className="flex items-center gap-2"><SlidersHorizontal size={16} /> Edit specific months, add one-time top-ups or override a year's return</span>
        <ChevronDown size={16} className={`transition-transform ${showFine ? 'rotate-180' : ''}`} />
      </button>
      {showFine && <StepMonthEditor plan={plan} update={update} />}
    </div>
  )
}
