import React, { useMemo, useState, useEffect } from 'react'
import { Save, Trash2 } from 'lucide-react'
import { Card, CardTitle, Button, Input, Field, Badge, ChartTooltip, Tabs, TabsList, TabsTrigger, TabsContent } from './ui/index.jsx'
import { projectWithPhases, projectWithSWP, projectWithCycles, continuousBaseline, lumpSumVsSip } from '../lib/phases.js'
import { project } from '../lib/calculator.js'
import { rupees, pct } from '../lib/format.js'
import { ResponsiveContainer, ComposedChart, Area, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceArea, ReferenceLine } from 'recharts'

const SKEY = 'wealthpath:scenarios'
const baseOpts = { investYears: 10, delayYears: 0, resumeAfter: null, resumeMonthly: null, withdrawalYear: null, withdrawalAmount: 0, windfallYear: null, windfallAmount: 0, switchYear: null, switchToReturn: null, stepUpHolidayFrom: null, stepUpHolidayTo: null }

function MiniChart({ data, lines, bars = [], areas = [], refs = [], rightDomain, height = 300 }) {
  return (
    <div className="mt-4 w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 12, left: 4, bottom: 18 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="month"
            tick={{ stroke: 'var(--muted)', fontSize: 11 }}
            tickLine={false} axisLine={false} minTickGap={36}
            tickFormatter={(m) => `${Math.round(m / 12)}y`}
            label={{ value: 'Years →', position: 'insideBottom', offset: -12, fill: 'var(--muted)', fontSize: 11 }}
          />
          <YAxis
            yAxisId="left"
            tick={{ stroke: 'var(--muted)', fontSize: 11 }}
            tickFormatter={(v) => rupees(v, { compact: true })} width={72}
            label={{ value: 'Corpus', angle: -90, position: 'insideLeft', fill: 'var(--muted)', fontSize: 11 }}
          />
          <YAxis yAxisId="right" orientation="right" hide domain={rightDomain || [0, 'auto']} />
          <Tooltip content={<ChartTooltip labelFormatter={(m) => `Month ${m} · Year ${(m / 12).toFixed(1)}`} />} />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
          {areas.map((a, i) => <ReferenceArea key={i} x1={a.from} x2={a.to} fill={a.color || 'var(--accent)'} fillOpacity={0.1} label={{ value: a.label, position: 'insideTop', fill: 'var(--muted)', fontSize: 10 }} />)}
          {refs.map((r, i) => <ReferenceLine key={i} y={r.value} yAxisId="left" stroke="var(--warn)" strokeDasharray="5 4" label={r.label} />)}
          {bars.map((b) => <Bar key={b.key} yAxisId={b.axis || 'right'} dataKey={b.key} name={b.name} fill={b.color} barSize={5} opacity={0.75} />)}
          {lines.map((l) => l.area
            ? <Area key={l.key} yAxisId="left" type="monotone" dataKey={l.key} name={l.name} stroke={l.color} fill={l.color} fillOpacity={0.12} dot={false} strokeWidth={l.width || 2.5} activeDot={{ r: 4 }} />
            : <Line key={l.key} yAxisId="left" type="monotone" dataKey={l.key} name={l.name} stroke={l.color} dot={false} strokeWidth={l.width || 2.5} activeDot={{ r: 4 }} />)}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function CyclesView({ plan, cycles }) {
  const hasAmount = cycles.some((c) => Number(c.monthly) > 0)
  const result = useMemo(() => projectWithCycles(plan, cycles), [plan, cycles])
  const continuous = useMemo(() => project(plan), [plan])
  if (!hasAmount) {
    return (
      <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-5 text-center text-sm text-[var(--muted)]">
        Enter a monthly amount in an <strong>INVEST</strong> phase to see the projection. <br />
        Your existing market value ({rupees(73500, { compact: true })}) is already in the plan — it will grow on its own even with no new SIP.
      </div>
    )
  }
  const data = result.series.map((s, i) => ({
    ...s,
    value: Math.round(s.value),
    continuous: Math.round(continuous.series[i]?.value || 0),
  }))
  const maxContribution = Math.max(1, ...cycles.map((c) => Number(c.monthly) || 0))
  const areas = cycles.map((c, i) => ({
    from: c.from * 12,
    to: c.to * 12,
    label: `${c.type === 'invest' ? 'INVEST' : 'PAUSE'} ${i + 1}`,
    color: c.type === 'invest' ? 'var(--growth)' : 'var(--accent)',
  }))
  return (
    <div className="mt-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Final corpus" value={result.final} />
        <Stat label="Total invested" value={result.invested} />
        <Stat label="Profit" value={result.profit} />
      </div>
      <MiniChart
        data={data}
        lines={[
          { key: 'value', name: 'Your cycles', color: 'var(--chart-portfolio)', area: true },
          { key: 'continuous', name: 'Continuous SIP', color: 'var(--chart-invested)', width: 1.8 },
        ]}
        bars={[{ key: 'contribution', name: 'Monthly amount (scaled)', color: 'var(--chart-invested)' }]}
        rightDomain={[0, maxContribution * 5]}
        areas={areas}
        height={320}
      />
      <p className="mt-2 text-xs text-[var(--muted)]">Bars show the manual monthly amount in each phase. Shaded bands show invest vs pause. Your money keeps compounding while bars are zero. The two lines match only while your cycle invests the same amount as the continuous SIP — they separate during pauses.</p>
    </div>
  )
}

function EmptyNote({ text }) {
  return <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-5 text-center text-sm text-[var(--muted)]">{text}</div>
}

function Stat({ label, value }) {
  return <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="text-xs text-[var(--muted)]">{label}</div><div className="mt-1 text-lg font-extrabold" data-money>{rupees(value, { compact: true })}</div></div>
}

export default function ScenarioPlanner({ plan, update }) {
  const baseline = useMemo(() => continuousBaseline(plan), [plan])

  const [stop, setStop] = useState({ investYears: 10, resumeAfter: '', resumeMonthly: '', withdrawalYear: '', withdrawalAmount: '' })
  const [delay, setDelay] = useState(5)
  const [swp, setSwp] = useState({ startYear: 24, monthlyWithdrawal: '' })
  const [wind, setWind] = useState({ year: '', amount: '' })
  const [switchCfg, setSwitchCfg] = useState({ year: '', rate: '' })
  const [milestone, setMilestone] = useState({ year: '', amount: '' })
  const [holiday, setHoliday] = useState({ from: '', to: '' })
  const [cycles, setCycles] = useState([
    { id: 1, type: 'invest', from: 0, to: '', monthly: '' },
    { id: 2, type: 'pause', from: '', to: '', monthly: 0 },
  ])
  const [lump, setLump] = useState('')
  const [saved, setSaved] = useState(() => { try { return JSON.parse(localStorage.getItem(SKEY) || '[]') } catch { return [] } })
  const [name, setName] = useState('')
  useEffect(() => { localStorage.setItem(SKEY, JSON.stringify(saved)) }, [saved])

  const stopResult = useMemo(() => projectWithPhases(plan, { ...baseOpts, ...stop }), [plan, stop])
  const delayResult = useMemo(() => projectWithPhases(plan, { ...baseOpts, investYears: Math.max(1, plan.years - delay), delayYears: delay }), [plan, delay])
  const swpResult = useMemo(() => projectWithSWP(plan, swp), [plan, swp])
  const windResult = useMemo(() => projectWithPhases(plan, { ...baseOpts, investYears: plan.years, windfallYear: wind.year, windfallAmount: wind.amount }), [plan, wind])
  const switchResult = useMemo(() => (switchCfg.year === '' || switchCfg.rate === '')
    ? baseline
    : projectWithPhases(plan, { ...baseOpts, investYears: plan.years, switchYear: switchCfg.year, switchToReturn: switchCfg.rate }), [plan, switchCfg, baseline])
  const milestoneResult = useMemo(() => projectWithPhases(plan, { ...baseOpts, investYears: plan.years, withdrawalYear: milestone.year, withdrawalAmount: milestone.amount }), [plan, milestone])
  const holidayResult = useMemo(() => projectWithPhases(plan, { ...baseOpts, investYears: plan.years, stepUpHolidayFrom: holiday.from, stepUpHolidayTo: holiday.to }), [plan, holiday])
  const lumpCmp = useMemo(() => lumpSumVsSip(plan, lump), [plan, lump])

  const pairData = (a, b, ka = 'a', kb = 'b') => {
    const max = Math.max(a.series.length, b.series.length)
    return Array.from({ length: max }, (_, i) => ({ month: i + 1, [ka]: Math.round(a.series[i]?.value || 0), [kb]: Math.round(b.series[i]?.value || 0) }))
  }
  const ownData = (r) => r.series.map((s) => ({ month: s.month, value: Math.round(s.value) }))

  const savedData = useMemo(() => {
    const all = saved.map((s) => projectWithPhases(plan, s.opts).series)
    const max = Math.max(0, ...all.map((s) => s.length))
    return Array.from({ length: max }, (_, i) => {
      const row = { month: i + 1 }
      all.forEach((s, j) => { row[`s${j}`] = Math.round(s[i]?.value || 0) })
      return row
    })
  }, [saved, plan])

  return (
    <Card>
      <div className="mb-4 flex items-center gap-3">
        <span className="text-[10px] font-bold tracking-[.2em] text-[var(--accent)]">WHAT-IF SCENARIOS</span>
        <div className="h-px flex-1 bg-[var(--border)]" />
      </div>
      <p className="mb-4 text-xs text-[var(--muted)]">Every scenario below uses your exact plan and the same monthly compounding — only the timing changes. Use the tabs to see one idea at a time.</p>

      <Tabs defaultValue="stop">
        <TabsList className="no-print flex-wrap">
          <TabsTrigger value="stop">Stop & grow</TabsTrigger>
          <TabsTrigger value="delay">Delayed start</TabsTrigger>
          <TabsTrigger value="swp">SWP</TabsTrigger>
          <TabsTrigger value="wind">Windfall</TabsTrigger>
          <TabsTrigger value="switch">Fund switch</TabsTrigger>
          <TabsTrigger value="milestone">House money</TabsTrigger>
          <TabsTrigger value="holiday">Step-up holiday</TabsTrigger>
          <TabsTrigger value="lump">Lump vs SIP</TabsTrigger>
          <TabsTrigger value="cycles">Start–Pause–Restart</TabsTrigger>
          <TabsTrigger value="compare">Compare</TabsTrigger>
        </TabsList>

        <TabsContent value="stop">
          <CardTitle>1 · Invest for 10 years, then stop</CardTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Invest for (years)"><Input type="number" value={stop.investYears} onChange={(e) => setStop({ ...stop, investYears: Number(e.target.value) })} /></Field>
            <Field label="Resume SIP after (years)" hint="blank = never"><Input type="number" value={stop.resumeAfter} onChange={(e) => setStop({ ...stop, resumeAfter: e.target.value })} /></Field>
            <Field label="Resumed SIP (₹)" hint="blank = same" moneyValue={stop.resumeMonthly}><Input type="number" value={stop.resumeMonthly} onChange={(e) => setStop({ ...stop, resumeMonthly: e.target.value })} /></Field>
            <div className="flex items-end text-xs text-[var(--muted)]">No contributions during the shaded years — but returns keep compounding.</div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <Stat label="Continuous SIP" value={baseline.final} />
            <Stat label={`Stop after ${stop.investYears}y`} value={stopResult.final} />
            <Stat label="Actually invested" value={stopResult.invested} />
            <Stat label="Difference" value={stopResult.final - baseline.final} />
          </div>
          <MiniChart data={pairData(baseline, stopResult)} lines={[{ key: 'a', name: 'Continuous SIP', color: 'var(--chart-invested)' }, { key: 'b', name: 'Your plan', color: 'var(--chart-portfolio)' }]} areas={[{ from: stop.investYears * 12, to: plan.years * 12, label: 'PAUSED' }]} />
        </TabsContent>

        <TabsContent value="delay">
          <CardTitle>2 · Delayed start — cost of waiting</CardTitle>
          <div className="no-print mt-3 flex gap-2">{[0, 3, 5, 10].map((y) => <Button key={y} variant={delay === y ? 'primary' : 'default'} onClick={() => setDelay(y)}>{y === 0 ? 'Start now' : `Wait ${y}y`}</Button>)}</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Stat label="Starting now" value={baseline.final} />
            <Stat label={`Starting after ${delay}y`} value={delayResult.final} />
            <Stat label="Cost of waiting" value={baseline.final - delayResult.final} />
          </div>
          <MiniChart data={pairData(baseline, delayResult)} lines={[{ key: 'a', name: 'Start now', color: 'var(--chart-invested)' }, { key: 'b', name: `Wait ${delay}y`, color: 'var(--chart-portfolio)' }]} areas={[{ from: 0, to: delay * 12, label: 'WAITING' }]} />
        </TabsContent>

        <TabsContent value="swp">
          <CardTitle>3 · SWP — can you draw a monthly income later?</CardTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Withdrawals start at year"><Input type="number" value={swp.startYear} onChange={(e) => setSwp({ ...swp, startYear: Number(e.target.value) })} /></Field>
            <Field label="Monthly withdrawal (₹)" moneyValue={swp.monthlyWithdrawal}><Input type="number" value={swp.monthlyWithdrawal} onChange={(e) => setSwp({ ...swp, monthlyWithdrawal: e.target.value })} /></Field>
          </div>
          {Number(swp.monthlyWithdrawal) > 0 ? (
            <>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Stat label="Corpus at end" value={swpResult.final} />
                <Stat label="Total withdrawn" value={swpResult.invested > 0 ? swpResult.invested : swp.monthlyWithdrawal * Math.max(0, (plan.years - swp.startYear) * 12)} />
                <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="text-xs text-[var(--muted)]">Money lasts</div><div className="mt-1 text-lg font-extrabold">{swpResult.lastsMonths >= plan.years * 12 ? 'Full plan' : `${(swpResult.lastsMonths / 12).toFixed(1)} years`}</div></div>
              </div>
              <MiniChart data={ownData(swpResult)} lines={[{ key: 'value', name: 'Corpus', color: 'var(--chart-portfolio)' }]} areas={[{ from: swp.startYear * 12, to: plan.years * 12, label: 'DRAWING' }]} />
            </>
          ) : <EmptyNote text="Enter a monthly withdrawal amount to see how long your money lasts." />}
        </TabsContent>

        <TabsContent value="wind">
          <CardTitle>4 · Windfall — a bonus invested in year X</CardTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Year received"><Input type="number" value={wind.year} onChange={(e) => setWind({ ...wind, year: Number(e.target.value) })} /></Field>
            <Field label="Amount (₹)" moneyValue={wind.amount}><Input type="number" value={wind.amount} onChange={(e) => setWind({ ...wind, amount: e.target.value })} /></Field>
          </div>
          {Number(wind.amount) > 0 ? (
            <>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Stat label="Without windfall" value={baseline.final} />
                <Stat label="With windfall" value={windResult.final} />
                <Stat label="Extra created" value={windResult.final - baseline.final} />
              </div>
              <MiniChart data={pairData(baseline, windResult)} lines={[{ key: 'a', name: 'Normal plan', color: 'var(--chart-invested)' }, { key: 'b', name: 'With windfall', color: 'var(--chart-portfolio)' }]} refs={[{ value: wind.amount, label: `₹${(wind.amount / 1e5).toFixed(1)}L added` }]} />
            </>
          ) : <EmptyNote text="Enter a windfall amount to see what it becomes." />}
        </TabsContent>

        <TabsContent value="switch">
          <CardTitle>5 · Fund switch at year X</CardTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Switch at year"><Input type="number" value={switchCfg.year} onChange={(e) => setSwitchCfg({ ...switchCfg, year: Number(e.target.value) })} /></Field>
            <Field label="Return after switch (%)"><Input type="number" value={switchCfg.rate} onChange={(e) => setSwitchCfg({ ...switchCfg, rate: Number(e.target.value) })} /></Field>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Stat label="No switch" value={baseline.final} />
            <Stat label="After switch" value={switchResult.final} />
            <Stat label="Difference" value={switchResult.final - baseline.final} />
          </div>
          <MiniChart data={pairData(baseline, switchResult)} lines={[{ key: 'a', name: 'Original return', color: 'var(--chart-invested)' }, { key: 'b', name: `Switched to ${switchCfg.rate}%`, color: 'var(--chart-portfolio)' }]} areas={[{ from: switchCfg.year * 12, to: plan.years * 12, label: 'SWITCHED' }]} />
        </TabsContent>

        <TabsContent value="milestone">
          <CardTitle>6 · Milestone withdrawal — money for a house</CardTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Withdraw at year"><Input type="number" value={milestone.year} onChange={(e) => setMilestone({ ...milestone, year: Number(e.target.value) })} /></Field>
            <Field label="Amount (₹)" moneyValue={milestone.amount}><Input type="number" value={milestone.amount} onChange={(e) => setMilestone({ ...milestone, amount: e.target.value })} /></Field>
          </div>
          {Number(milestone.amount) > 0 ? (
            <>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Stat label="Without withdrawal" value={baseline.final} />
                <Stat label="After withdrawal" value={milestoneResult.final} />
                <Stat label="Impact at the end" value={milestoneResult.final - baseline.final} />
              </div>
              <MiniChart data={pairData(baseline, milestoneResult)} lines={[{ key: 'a', name: 'No withdrawal', color: 'var(--chart-invested)' }, { key: 'b', name: 'House money out', color: 'var(--chart-portfolio)' }]} refs={[{ value: milestone.amount, label: 'House corpus' }]} />
            </>
          ) : <EmptyNote text="Enter the amount you want to withdraw to see the impact." />}
        </TabsContent>

        <TabsContent value="holiday">
          <CardTitle>7 · Step-up holiday — pause the annual SIP increase</CardTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="From year"><Input type="number" value={holiday.from} onChange={(e) => setHoliday({ ...holiday, from: Number(e.target.value) })} /></Field>
            <Field label="To year"><Input type="number" value={holiday.to} onChange={(e) => setHoliday({ ...holiday, to: Number(e.target.value) })} /></Field>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Stat label="Normal step-up" value={baseline.final} />
            <Stat label="With holiday" value={holidayResult.final} />
            <Stat label="Savings on SIP" value={(plan.stepUpPct / 100) * plan.monthly * 12 * Math.max(0, holiday.to - holiday.from)} />
          </div>
          <MiniChart data={pairData(baseline, holidayResult)} lines={[{ key: 'a', name: 'Normal step-up', color: 'var(--chart-invested)' }, { key: 'b', name: 'Holiday', color: 'var(--chart-portfolio)' }]} areas={[{ from: holiday.from * 12, to: holiday.to * 12, label: 'NO STEP-UP' }]} />
        </TabsContent>

        <TabsContent value="lump">
          <CardTitle>8 · Lump sum vs SIP on the same timeline</CardTitle>
          <div className="mt-3 max-w-sm"><Field label="Lump sum today (₹)" moneyValue={lump}><Input type="number" value={lump} onChange={(e) => setLump(e.target.value)} /></Field></div>
          {Number(lump) > 0 ? (
            <>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Stat label="Lump sum final" value={lumpCmp.lump.final} />
                <Stat label="SIP final" value={lumpCmp.sip.final} />
                <Stat label="SIP ahead by" value={lumpCmp.sip.final - lumpCmp.lump.final} />
              </div>
              <MiniChart data={pairData(lumpCmp.lump, lumpCmp.sip, 'lump', 'sip')} lines={[{ key: 'lump', name: 'Lump sum', color: 'var(--chart-invested)' }, { key: 'sip', name: 'Your SIP', color: 'var(--chart-portfolio)' }]} />
            </>
          ) : <EmptyNote text="Enter a lump sum amount to compare it with your SIP." />}
        </TabsContent>

        <TabsContent value="cycles">
          <CardTitle>Start → Pause → Restart → Pause → Restart</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">Build your own sequence. Set the years and the manual monthly amount for each phase — returns keep compounding during every pause.</p>
          <div className="mt-3 space-y-2">
            {cycles.map((c, i) => (
              <div key={c.id} className="grid gap-2 rounded-xl bg-[var(--surface-2)] p-2 sm:grid-cols-5">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <button className={`rounded px-2 py-1 ${c.type === 'invest' ? 'bg-[var(--growth-soft)] text-[var(--growth)]' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`} onClick={() => setCycles(cycles.map((x) => (x.id === c.id ? { ...x, type: x.type === 'invest' ? 'pause' : 'invest' } : x)))}>
                    {c.type === 'invest' ? 'INVEST' : 'PAUSE'}
                  </button>
                  <span>#{i + 1}</span>
                </div>
                <Field label="From year"><Input className="h-8" type="number" value={c.from} onChange={(e) => setCycles(cycles.map((x) => (x.id === c.id ? { ...x, from: Number(e.target.value) } : x)))} /></Field>
                <Field label="To year"><Input className="h-8" type="number" value={c.to} onChange={(e) => {
                  const to = Number(e.target.value)
                  setCycles(cycles.map((x) => (x.id === c.id ? { ...x, to } : x)))
                  if (to > plan.years) update({ years: Math.min(40, to) })
                }} /></Field>
                <Field label="Monthly ₹" moneyValue={c.monthly}><Input className="h-8" type="number" value={c.monthly} onChange={(e) => setCycles(cycles.map((x) => (x.id === c.id ? { ...x, monthly: e.target.value } : x)))} /></Field>
                <div className="flex items-end justify-end"><Button onClick={() => setCycles(cycles.filter((x) => x.id !== c.id))}><Trash2 size={13} /></Button></div>
              </div>
            ))}
          </div>
          <div className="no-print mt-3 flex gap-2">
            <Button onClick={() => setCycles([...cycles, { id: Date.now(), type: 'invest', from: cycles.length ? cycles[cycles.length - 1].to : 0, to: Math.min(plan.years, (cycles.length ? cycles[cycles.length - 1].to : 0) + 5), monthly: plan.monthly }])}>+ Add phase</Button>
            <Button onClick={() => setCycles([{ id: 1, type: 'invest', from: 0, to: 10, monthly: plan.monthly }, { id: 2, type: 'pause', from: 10, to: 15, monthly: 0 }, { id: 3, type: 'invest', from: 15, to: 20, monthly: plan.monthly }, { id: 4, type: 'pause', from: 20, to: plan.years, monthly: 0 }])}>Reset to 2 cycles</Button>
            <Button variant="primary" onClick={() => setCycles([{ id: Date.now(), type: 'invest', from: 0, to: plan.years, monthly: plan.monthly }])}>Make same as continuous SIP</Button>
          </div>
          <CyclesView plan={plan} cycles={cycles} />
        </TabsContent>

        <TabsContent value="compare">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>9 · Save and overlay up to 3 scenarios</CardTitle>
            <div className="no-print flex gap-2">
              <Input className="h-9 w-40" placeholder="Scenario name" value={name} onChange={(e) => setName(e.target.value)} />
              <Button onClick={() => { if (!name) return; setSaved([...saved, { id: String(Date.now()), name, opts: { ...baseOpts, ...stop } }].slice(-3)); setName('') }}><Save size={14} /> Save</Button>
            </div>
          </div>
          {saved.length === 0 ? (
            <p className="mt-3 text-xs text-[var(--muted)]">Set up the "Stop & grow" scenario, give it a name, and save it here. Change it and save again to compare.</p>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
                {saved.map((s) => <span key={s.id} className="flex items-center gap-2 rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs">{s.name}<button onClick={() => setSaved(saved.filter((x) => x.id !== s.id))}><Trash2 size={12} /></button></span>)}
              </div>
              <MiniChart data={savedData} lines={saved.map((s, i) => ({ key: `s${i}`, name: s.name, color: ['#ff6b4a', '#7c3aed', '#00806c'][i] }))} />
            </>
          )}
        </TabsContent>
      </Tabs>
    </Card>
  )
}
