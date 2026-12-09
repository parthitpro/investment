import React, { useEffect, useMemo, useState } from 'react'
import { BrainCircuit, Sparkles } from 'lucide-react'
import { Card, CardTitle, Badge, Button, ChartTooltip } from './ui/index.jsx'
import { FUNDS } from '../lib/transactions.js'
import { BETTER_FUNDS, BENCHMARKS } from '../lib/research.js'
import { fetchNavSeries, ML_MODELS, addDaysIso } from '../lib/mlPredict.js'
import { pct } from '../lib/format.js'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts'

const PALETTE = ['#ff6b4a', '#00806c', '#7c3aed', '#f59e0b', '#2563eb', '#ec4899', '#14b8a6', '#8b5cf6']

const ALL_FUNDS = [
  { code: FUNDS.MOSL.code, name: FUNDS.MOSL.name, category: 'Your 4 Funds', score: BENCHMARKS[0].score, own: true },
  { code: FUNDS.PPF.code, name: FUNDS.PPF.name, category: 'Your 4 Funds', score: BENCHMARKS[1].score, own: true },
  { code: FUNDS.SBIH.code, name: FUNDS.SBIH.name, category: 'Your 4 Funds', score: BENCHMARKS[2].score, own: true },
  { code: FUNDS.NIP.code, name: FUNDS.NIP.name, category: 'Your 4 Funds', score: BENCHMARKS[3].score, own: true },
  ...BETTER_FUNDS.map((f) => ({
    code: f.schemeCode,
    name: f.schemeName.replace(/ - Direct Plan - Growth( Option)?/i, ''),
    category: f.category,
    score: f.score,
    own: false,
  })),
]

const SECTORS = ['All', 'Your 4 Funds', 'Large & Mid Cap', 'Flexi Cap', 'Healthcare', 'Power & Infra', 'Small Cap', 'Debt']
const HORIZONS = [
  { label: '3M', months: 3 },
  { label: '6M', months: 6 },
  { label: '1Y', months: 12 },
  { label: '2Y', months: 24 },
  { label: '3Y', months: 36 },
]

export default function MLPredictor() {
  const [sector, setSector] = useState('Your 4 Funds')
  const [selectedCodes, setSelectedCodes] = useState([FUNDS.MOSL.code, FUNDS.PPF.code])
  const [modelKey, setModelKey] = useState('linear')
  const [horizonMonths, setHorizonMonths] = useState(12)
  const [seriesMap, setSeriesMap] = useState({})
  const [loadingCodes, setLoadingCodes] = useState({})
  const [failedCodes, setFailedCodes] = useState({})
  const [error, setError] = useState('')

  const visibleFunds = useMemo(
    () => (sector === 'All' ? ALL_FUNDS : ALL_FUNDS.filter((f) => f.category === sector)),
    [sector]
  )

  useEffect(() => {
    let alive = true
    const missing = selectedCodes.filter((c) => !seriesMap[c] && !loadingCodes[c] && !failedCodes[c])
    if (missing.length === 0) return
    setError('')
    missing.forEach((code) => {
      setLoadingCodes((prev) => ({ ...prev, [code]: true }))
      fetchNavSeries(code)
        .then((data) => {
          if (!alive) return
          setSeriesMap((prev) => ({ ...prev, [code]: data }))
          setLoadingCodes((prev) => ({ ...prev, [code]: false }))
        })
        .catch((e) => {
          if (!alive) return
          setFailedCodes((prev) => ({ ...prev, [code]: true }))
          setError(e.message || 'Failed to load NAV history')
          setLoadingCodes((prev) => ({ ...prev, [code]: false }))
        })
    })
    return () => { alive = false }
  }, [selectedCodes, seriesMap, loadingCodes, failedCodes])

  const toggleFund = (code) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? (prev.length > 1 ? prev.filter((c) => c !== code) : prev) : [...prev, code]
    )
  }

  const selectAllInSector = () => {
    setSelectedCodes(visibleFunds.map((f) => f.code))
  }

  const horizonDays = horizonMonths * 21
  const model = ML_MODELS[modelKey]

  const { chartData, todayIso, summaries } = useMemo(() => {
    const active = selectedCodes
      .map((code, idx) => {
        const meta = ALL_FUNDS.find((f) => f.code === code)
        const pts = seriesMap[code]
        if (!meta || !pts || pts.length < 30) return null
        const res = model.fn(pts, horizonDays)
        const currentNav = pts[pts.length - 1].nav
        const predictedNav = res.future[res.future.length - 1]
        const expectedPct = ((predictedNav - currentNav) / currentNav) * 100
        return {
          code,
          name: meta.name,
          category: meta.category,
          score: meta.score,
          color: PALETTE[idx % PALETTE.length],
          pts,
          fitted: res.fitted,
          future: res.future,
          r2: res.r2,
          currentNav,
          predictedNav,
          expectedPct,
        }
      })
      .filter(Boolean)

    if (active.length === 0) return { chartData: [], todayIso: '', summaries: [] }

    const singleMode = active.length === 1
    // Sample ~45 historical points + ~20 future points for a clean chart
    const refPts = active[0].pts
    const lastIso = refPts[refPts.length - 1].iso
    const histStep = Math.max(1, Math.floor(refPts.length / 45))
    const rows = []

    for (let i = 0; i < refPts.length; i += histStep) {
      const row = { date: refPts[i].iso }
      active.forEach((f) => {
        const idx = Math.min(f.pts.length - 1, Math.round((i / (refPts.length - 1)) * (f.pts.length - 1)))
        const base = singleMode ? 1 : f.pts[0].nav / 100
        row[`hist_${f.code}`] = Number((f.pts[idx].nav / base).toFixed(2))
      })
      rows.push(row)
    }

    // Ensure exact "Today" point is included
    const todayRow = { date: lastIso }
    active.forEach((f) => {
      const base = singleMode ? 1 : f.pts[0].nav / 100
      const val = Number((f.currentNav / base).toFixed(2))
      todayRow[`hist_${f.code}`] = val
      todayRow[`pred_${f.code}`] = val
    })
    rows.push(todayRow)

    const futStep = Math.max(1, Math.floor(horizonDays / 20))
    for (let d = futStep; d <= horizonDays; d += futStep) {
      const row = { date: addDaysIso(lastIso, Math.round(d * 1.45)) }
      active.forEach((f) => {
        const base = singleMode ? 1 : f.pts[0].nav / 100
        const fIdx = Math.min(f.future.length - 1, d - 1)
        row[`pred_${f.code}`] = Number((f.future[fIdx] / base).toFixed(2))
      })
      rows.push(row)
    }

    return { chartData: rows, todayIso: lastIso, summaries: active }
  }, [selectedCodes, seriesMap, model, horizonDays])

  const isLoadingAny = Object.values(loadingCodes).some(Boolean)

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <BrainCircuit size={20} className="text-[var(--accent)]" />
              ML NAV Predictor — Sector &amp; Exit Forecast
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Trains client-side ML models on each fund&apos;s real daily NAV history (up to 750 trading days) to project exit value.
            </p>
          </div>
          <Badge tone="growth">Live daily NAVs · mfapi.in</Badge>
        </div>
      </Card>

      <Card>
        <div className="grid gap-4 lg:grid-cols-3">
          <div>
            <div className="text-xs font-semibold uppercase text-[var(--muted)]">1. Choose Sector</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SECTORS.map((s) => (
                <Button key={s} variant={sector === s ? 'primary' : 'default'} onClick={() => setSector(s)}>
                  {s}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase text-[var(--muted)]">2. ML Algorithm</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(ML_MODELS).map(([key, m]) => (
                <Button key={key} variant={modelKey === key ? 'primary' : 'default'} onClick={() => setModelKey(key)}>
                  {m.name}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase text-[var(--muted)]">3. Exit Horizon</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {HORIZONS.map((h) => (
                <Button key={h.label} variant={horizonMonths === h.months ? 'primary' : 'default'} onClick={() => setHorizonMonths(h.months)}>
                  {h.label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase text-[var(--muted)]">
              Select funds to plot ({selectedCodes.length} selected)
            </span>
            <Button onClick={selectAllInSector}>
              <Sparkles size={13} /> Select all in {sector}
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {visibleFunds.map((f) => {
              const active = selectedCodes.includes(f.code)
              return (
                <Button key={f.code} variant={active ? 'primary' : 'default'} onClick={() => toggleFund(f.code)}>
                  {f.own ? '★ ' : ''}{f.name}
                </Button>
              )
            })}
          </div>
        </div>
      </Card>

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
          <span>{error}</span>
          <Button onClick={() => { setFailedCodes({}); setError('') }}>Retry</Button>
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>
              {summaries.length === 1 ? `${summaries[0].name} — NAV & ML Forecast` : 'Normalized Growth (Base = 100) & ML Exit Forecast'}
            </CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Solid lines = actual daily NAV · Dashed lines = {model.name} projection ({horizonMonths}M ahead).
            </p>
          </div>
          {isLoadingAny && <Badge tone="warn">Fetching daily NAVs…</Badge>}
        </div>

        <div className="mt-3 h-[360px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ stroke: 'var(--muted)', fontSize: 10 }} minTickGap={35} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} width={55} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {todayIso && <ReferenceLine x={todayIso} stroke="var(--muted)" strokeDasharray="4 4" label={{ value: 'Today', position: 'top', fontSize: 10 }} />}
              {summaries.map((f) => (
                <React.Fragment key={f.code}>
                  <Line type="monotone" dataKey={`hist_${f.code}`} name={`${f.name} (Actual)`} stroke={f.color} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey={`pred_${f.code}`} name={`${f.name} (ML)`} stroke={f.color} strokeWidth={2} strokeDasharray="5 5" dot={false} />
                </React.Fragment>
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {summaries.length > 0 && (
        <Card>
          <CardTitle>ML Exit Prediction Summary ({horizonMonths}M Horizon)</CardTitle>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm tabular">
              <thead className="text-xs uppercase text-[var(--muted)]">
                <tr className="border-b border-[var(--border)]">
                  <th className="py-2 text-left">Fund</th>
                  <th className="py-2 text-left">Category</th>
                  <th className="py-2 text-right">Current NAV</th>
                  <th className="py-2 text-right">Predicted Exit NAV</th>
                  <th className="py-2 text-right">Expected Return</th>
                  <th className="py-2 text-right">Model Fit (R²)</th>
                  <th className="py-2 text-right">Research Score</th>
                </tr>
              </thead>
              <tbody>
                {[...summaries].sort((a, b) => b.expectedPct - a.expectedPct).map((f) => (
                  <tr key={f.code} className="border-b border-[var(--border)] last:border-0">
                    <td className="py-2 font-medium">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.color }} />
                        {f.name}
                      </span>
                    </td>
                    <td className="py-2 text-xs text-[var(--muted)]">{f.category}</td>
                    <td className="py-2 text-right">₹{f.currentNav.toFixed(2)}</td>
                    <td className="py-2 text-right font-semibold">₹{f.predictedNav.toFixed(2)}</td>
                    <td className={`py-2 text-right font-semibold ${f.expectedPct >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`}>
                      {f.expectedPct >= 0 ? '↑' : '↓'} {pct(f.expectedPct, 1)}
                    </td>
                    <td className="py-2 text-right">{(f.r2 * 100).toFixed(1)}%</td>
                    <td className="py-2 text-right">{f.score != null ? f.score.toFixed(2) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Educational projection based on historical daily NAVs — not financial advice.
          </p>
        </Card>
      )}
    </div>
  )
}
