import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { Toaster, toast } from 'sonner'
import { Tabs, TabsList, TabsTrigger, TabsContent, Button, Input } from './components/ui/index.jsx'
import Header from './components/Header.jsx'
import ModeToggle from './components/ModeToggle.jsx'
import Welcome from './components/Welcome.jsx'
import Wizard from './components/Wizard.jsx'
import Dashboard from './components/Dashboard.jsx'
import BacktestTab from './components/BacktestTab.jsx'
import PortfolioPlan from './components/PortfolioPlan.jsx'
import FuturePicks from './components/FuturePicks.jsx'
import PlanningHub from './components/PlanningHub.jsx'
import LICEvaluator from './components/LICEvaluator.jsx'
import ScenarioPlanner from './components/ScenarioPlanner.jsx'
import Transactions from './components/Transactions.jsx'
const MonthlyPnl = lazy(() => import('./components/MonthlyPnl.jsx'))
const LotInsights = lazy(() => import('./components/LotInsights.jsx'))
import MLPredictor from './components/MLPredictor.jsx'
import FundForecast from './components/FundForecast.jsx'
const Research = lazy(() => import('./components/Research.jsx'))
import { DEFAULT_PORTFOLIO } from './lib/portfolio.js'
import { loadState, saveState, defaultPlan } from './lib/storage.js'
import { project } from './lib/calculator.js'
import { solveRequiredMonthly } from './lib/goalSolver.js'
import { buildInsights } from './lib/insights.js'
import { uid } from './lib/utils.js'

export default function App() {
  const [state, setState] = useState(loadState)
  const [portfolio, setPortfolio] = useState(() => {
    try {
      const raw = localStorage.getItem('wealthpath:portfolio')
      const parsed = raw ? JSON.parse(raw) : null
      if (!Array.isArray(parsed) || !parsed.length) return DEFAULT_PORTFOLIO
      // Holdings (units / invested / value / NAV) are derived from the Dhan
      // orders, so always re-sync them from the latest data. Only the user's
      // own monthly SIP amounts are carried over from the saved copy.
      return DEFAULT_PORTFOLIO.map((fresh) => {
        const saved = parsed.find((f) => f && f.id === fresh.id)
        const monthly = Number(saved?.monthly)
        return { ...fresh, monthly: Number.isFinite(monthly) && monthly >= 0 ? monthly : fresh.monthly }
      })
    } catch { return DEFAULT_PORTFOLIO }
  })
  const { plan, savedPlans, theme, absolute, onboarded } = state
  const [tab, setTab] = useState(() => {
    try {
      const value = new URLSearchParams(window.location.search).get('tab')
      return ['portfolio', 'inputs', 'dashboard', 'past', 'next', 'planning', 'lic', 'transactions', 'monthly', 'insights', 'ml', 'forecast', 'research'].includes(value) ? value : 'portfolio'
    } catch { return 'portfolio' }
  })

  const readExtra = () => {
    try {
      const raw = localStorage.getItem('wealthpath:extra')
      const parsed = raw ? JSON.parse(raw) : null
      return { monthly: parsed?.monthly || 0, oneTime: parsed?.oneTime || 0 }
    } catch { return { monthly: 0, oneTime: 0 } }
  }
  const [extra, setExtra] = useState(readExtra)
  const [name, setName] = useState(() => {
    try { return localStorage.getItem('wealthpath:name') || '' } catch { return '' }
  })

  useEffect(() => {
    try { localStorage.setItem('wealthpath:portfolio', JSON.stringify(portfolio)) } catch { /* ignore */ }
  }, [portfolio])
  useEffect(() => {
    try { localStorage.setItem('wealthpath:extra', JSON.stringify(extra)) } catch { /* ignore */ }
  }, [extra])
  useEffect(() => {
    try { localStorage.setItem('wealthpath:name', name) } catch { /* ignore */ }
  }, [name])
  const overlayIds = state.overlayIds || []

  useEffect(() => saveState(state), [state])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const update = (patch) => setState((s) => ({ ...s, plan: { ...s.plan, ...patch } }))
  const patch = (changes) => setState((s) => ({ ...s, ...changes }))

  const requiredMonthly = useMemo(
    () => (plan.mode === 'goal' ? solveRequiredMonthly(plan) : plan.monthly),
    [plan],
  )
  const effectivePlan = useMemo(
    () => (plan.mode === 'goal' ? { ...plan, monthly: requiredMonthly } : plan),
    [plan, requiredMonthly],
  )
  const result = useMemo(() => project(effectivePlan), [effectivePlan])
  const insights = useMemo(() => buildInsights(effectivePlan, result), [effectivePlan, result])

  const handleSave = (name) => {
    if (savedPlans.length >= 3) {
      toast.error('You can keep up to 3 saved plans. Delete one first.')
      return
    }
    const saved = { ...effectivePlan, id: uid(), name, savedAt: new Date().toISOString() }
    patch({ savedPlans: [...savedPlans, saved] })
    toast.success(`Saved "${name}"`)
  }

  const skipWelcome = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('onboarded') === '1'

  if (!onboarded && !skipWelcome) {
    return (
      <div className="min-h-screen">
        <Welcome plan={plan} update={update} name={name} setName={setName} onContinue={() => patch({ onboarded: true })} />
        <Toaster position="top-center" richColors />
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <Header
        plan={plan}
        name={name}
        theme={theme}
        onToggleTheme={() => patch({ theme: theme === 'dark' ? 'light' : 'dark' })}
        onNewPlan={() => {
          setState((s) => ({ ...s, plan: { ...defaultPlan(), dob: s.plan.dob }, overlayIds: [] }))
          toast.success('Fresh plan ready')
        }}
      />

      <main className="mx-auto max-w-7xl px-4 py-6">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex flex-wrap items-center gap-3 bg-transparent p-0">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[var(--surface-2)] p-1">
              <span className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">Section 1</span>
              <TabsTrigger value="portfolio">📌 My portfolio</TabsTrigger>
              <TabsTrigger value="inputs">✏️ Plan inputs</TabsTrigger>
              <TabsTrigger value="dashboard">📊 Dashboard</TabsTrigger>
              <TabsTrigger value="planning">🎯 Planning</TabsTrigger>
              <TabsTrigger value="lic">🧾 LIC check</TabsTrigger>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[var(--surface-2)] p-1">
              <span className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">Section 2</span>
              <TabsTrigger value="past">🕰️ MF past records</TabsTrigger>
              <TabsTrigger value="next">🔍 Next investment</TabsTrigger>
              <TabsTrigger value="transactions">🧾 AGY MF Analysis</TabsTrigger>
              <TabsTrigger value="monthly">📅 Monthly P&L</TabsTrigger>
              <TabsTrigger value="insights">📈 P&L Insights</TabsTrigger>
              <TabsTrigger value="ml">🤖 ML Predictor</TabsTrigger>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[var(--surface-2)] p-1">
              <span className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">Section 3</span>
              <TabsTrigger value="forecast">📈 Fund forecast</TabsTrigger>
              <TabsTrigger value="research">🔬 Research</TabsTrigger>
            </div>
          </TabsList>

          <TabsContent value="portfolio">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{name ? `${name}, this is your portfolio` : 'Your portfolio'}</h1>
                <p className="text-sm text-[var(--muted)]">Your four funds, your ₹10,000/month and how they grow together.</p>
                <div className="no-print mt-2 flex items-center gap-2">
                  <span className="text-xs text-[var(--muted)]">Call me</span>
                  <Input className="h-8 w-40" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => setTab('inputs')}>Plan inputs →</Button>
                <Button variant="primary" onClick={() => setTab('dashboard')}>See dashboard →</Button>
              </div>
            </div>
            <PortfolioPlan portfolio={portfolio} setPortfolio={setPortfolio} plan={plan} update={update} extra={extra} setExtra={setExtra} name={name} />
          </TabsContent>

          <TabsContent value="inputs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Your plan inputs</h1>
                <p className="text-sm text-[var(--muted)]">Set your years, monthly SIP, step-up, extra investing and return assumptions.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ModeToggle mode={plan.mode} onChange={(mode) => update({ mode })} />
                <Button variant="primary" onClick={() => setTab('dashboard')}>See results →</Button>
              </div>
            </div>
            <Wizard plan={effectivePlan} update={update} requiredMonthly={requiredMonthly} extra={extra} setExtra={setExtra} name={name} />
            <ScenarioPlanner plan={effectivePlan} update={update} />
          </TabsContent>

          <TabsContent value="dashboard">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{name ? `${name}'s dashboard` : 'Your dashboard'}</h1>
                <p className="text-sm text-[var(--muted)]">Your money, your funds, your progress — all in one calm view.</p>
              </div>
              <Button variant="primary" onClick={() => setTab('inputs')}>Edit plan inputs →</Button>
            </div>
            <Dashboard
              plan={effectivePlan}
              result={result}
              insights={insights}
              absolute={absolute}
              onAbsolute={(v) => patch({ absolute: v })}
              savedPlans={savedPlans}
              overlayIds={overlayIds}
              onSave={handleSave}
              onDelete={(id) => patch({ savedPlans: savedPlans.filter((p) => p.id !== id), overlayIds: overlayIds.filter((x) => x !== id) })}
              onLoad={(p) => { setState((s) => ({ ...s, plan: { ...p, id: 'main' } })); toast.success(`Loaded "${p.name}"`) }}
              onToggleOverlay={(id) => {
                const next = overlayIds.includes(id) ? overlayIds.filter((x) => x !== id) : [...overlayIds, id]
                patch({ overlayIds: next.slice(-3) })
              }}
              update={update}
            />
          </TabsContent>

          <TabsContent value="past"><BacktestTab /></TabsContent>

          <TabsContent value="next"><FuturePicks /></TabsContent>

          <TabsContent value="planning"><PlanningHub plan={effectivePlan} result={result} monthly={effectivePlan.monthly} /></TabsContent>

          <TabsContent value="lic"><LICEvaluator annualReturn={effectivePlan.annualReturn} /></TabsContent>

          <TabsContent value="transactions"><Transactions /></TabsContent>
          <TabsContent value="monthly">
            <Suspense fallback={<div className="p-8 text-center text-sm text-[var(--muted)]">Loading monthly view…</div>}>
              <MonthlyPnl />
            </Suspense>
          </TabsContent>
          <TabsContent value="insights">
            <Suspense fallback={<div className="p-8 text-center text-sm text-[var(--muted)]">Loading insights…</div>}>
              <LotInsights />
            </Suspense>
          </TabsContent>
          <TabsContent value="ml"><MLPredictor /></TabsContent>

          <TabsContent value="forecast"><FundForecast /></TabsContent>
          <TabsContent value="research">
            <Suspense fallback={<div className="p-8 text-center text-sm text-[var(--muted)]">Loading research…</div>}>
              <Research />
            </Suspense>
          </TabsContent>
        </Tabs>
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 text-center text-xs text-[var(--muted)]">
        WealthPath · Educational estimates only · Not financial advice · Data from mfapi.in
      </footer>
      <Toaster position="top-center" richColors />
    </div>
  )
}
