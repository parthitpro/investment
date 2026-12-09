import React, { useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import { Slider } from './ui/index.jsx'
import { project } from '../lib/calculator.js'
import { ageAt, rupees } from '../lib/format.js'

export default function Welcome({ plan, update, onContinue, name, setName }) {
  const startAge = ageAt(plan.dob, 0)
  const endAge = ageAt(plan.dob, plan.years)
  const preview = useMemo(() => project(plan), [plan])

  return (
    <div className="welcome-shell">
      <div className="welcome-grid">
        <section className="welcome-editorial">
          <div className="editorial-label">WEALTHPATH&nbsp; / &nbsp;01 — YOUR HORIZON</div>
          <h1 className="editorial-title">Time is the only leverage you <em>can't buy back.</em></h1>
          <p className="editorial-copy">
            Most investing advice starts with products. This starts with you — your years, your money, your goal. Every number you see is calculated, never guessed.
          </p>

          <div className="age-ribbon">
            <div className="ribbon-end"><span>TODAY</span><strong>{startAge}</strong></div>
            <div className="ribbon-track"><div className="ribbon-fill" style={{ width: `${Math.min(100, (plan.years / 40) * 100)}%` }} /></div>
            <div className="ribbon-end right"><span>AT THE END</span><strong>{endAge}</strong></div>
          </div>

          <div className="live-preview">
            <span className="preview-label">YOUR PROJECTED PORTFOLIO · LIVE</span>
            <div className="preview-value" data-money>{rupees(preview.final, { compact: true })}</div>
            <div className="preview-meta">
              <span>{rupees(plan.monthly, { compact: true })}/mo</span>
              <span className="preview-dot" />
              <span>{plan.stepUpPct}% yearly step-up</span>
              <span className="preview-dot" />
              <span>{plan.annualReturn}% p.a.</span>
            </div>
          </div>

          <div className="editorial-stamp">PRIVATE BY DESIGN</div>
        </section>

        <section className="welcome-control">
          <div className="control-step">01 / 07</div>
          <label className="mt-3 block text-xs font-semibold text-[var(--muted)]">What should I call you? (optional)</label>
          <input
            className="input mt-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            aria-label="Your name"
          />
          <h2 className="control-title mt-6">How many years are you planning for?</h2>
          <p className="control-sub">{name ? `Hi ${name}, this is your plan. ` : ''}There's no perfect answer. You can change this — and everything else — later.</p>

          <div className="big-year">
            <span className="big-year-number">{plan.years}</span>
            <span className="big-year-unit">years</span>
          </div>

          <div className="year-slider">
            <Slider min={1} max={40} value={plan.years} onValueChange={(years) => update({ years })} />
            <div className="slider-ticks"><span>1</span><span>10</span><span>20</span><span>30</span><span>40</span></div>
          </div>

          <div className="preset-label">OR JUMP TO AN AGE</div>
          <div className="preset-row">
            {[35, 40, 60].map((age) => (
              <button key={age} className="preset-chip" onClick={() => update({ years: Math.max(1, age - startAge) })}>
                age {age}<span>{Math.max(1, age - startAge)}y</span>
              </button>
            ))}
          </div>

          <button className="cta-button" onClick={onContinue}>
            See my plan <ArrowRight size={18} />
          </button>
          <p className="control-footnote">Saved only in this browser · Educational estimates, not financial advice</p>
        </section>
      </div>
    </div>
  )
}
