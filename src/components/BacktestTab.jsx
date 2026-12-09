import React, { useMemo, useState } from 'react'
import { Trash2, Info } from 'lucide-react'
import { Button, Card, CardTitle, Input, Field, Skeleton, Badge } from './ui/index.jsx'
import FundSearch from './FundSearch.jsx'
import ComparisonChart from './ComparisonChart.jsx'
import BacktestAnalytics from './BacktestAnalytics.jsx'
import { fetchScheme } from '../lib/mfApi.js'
import { backtest } from '../lib/backtest.js'
import { toISO, toDDMMYYYY } from '../lib/format.js'
import { BETTER_FUNDS } from '../lib/research.js'

const MY_FUNDS = [
  { schemeCode: 147704, schemeName: 'Motilal Oswal Large and Midcap Fund - Direct Plan - Growth' },
  { schemeCode: 118763, schemeName: 'Nippon India Power & Infra Fund - Direct Plan - Growth Option' },
  { schemeCode: 122639, schemeName: 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth' },
  { schemeCode: 119783, schemeName: 'SBI Healthcare Opportunities Fund - Direct Plan - Growth' },
]

function tenYearsAgo() {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 10)
  return toISO(d)
}

export default function BacktestTab() {
  const [funds, setFunds] = useState([])
  const [startDate, setStartDate] = useState(tenYearsAgo)
  const [monthly, setMonthly] = useState('')
  const [oneTime, setOneTime] = useState('')
  const [stepUpPct, setStepUpPct] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const addFund = async (fund) => {
    setLoading(true)
    setError('')
    try {
      const scheme = await fetchScheme(fund.schemeCode)
      if (!scheme.data.length) throw new Error('No NAV history found for this fund.')
      setFunds((prev) => (prev.some((f) => f.code === scheme.code) ? prev : [...prev, scheme]))
    } catch (err) {
      setError(err.message || 'Could not load this fund.')
    } finally {
      setLoading(false)
    }
  }

  const addAll = async () => {
    setLoading(true)
    setError('')
    const loaded = []
    for (const fund of MY_FUNDS) {
      try {
        const scheme = await fetchScheme(fund.schemeCode)
        if (scheme.data.length) loaded.push(scheme)
      } catch { /* keep going with the other funds */ }
    }
    setFunds((prev) => {
      const codes = new Set(prev.map((f) => f.code))
      return [...prev, ...loaded.filter((f) => !codes.has(f.code))]
    })
    setLoading(false)
  }

  const addAllBetter = async () => {
    setLoading(true)
    setError('')
    const loaded = []
    for (const fund of BETTER_FUNDS) {
      try {
        const scheme = await fetchScheme(fund.schemeCode)
        if (scheme.data.length) loaded.push(scheme)
      } catch { /* keep going */ }
    }
    setFunds((prev) => {
      const codes = new Set(prev.map((f) => f.code))
      return [...prev, ...loaded.filter((f) => !codes.has(f.code))]
    })
    setLoading(false)
  }

  const results = useMemo(() => funds.map((scheme) => ({
    scheme,
    result: backtest({
      data: scheme.data,
      startDate,
      monthly,
      oneTime,
      stepUpPct,
      stepUpAmount: 0,
    }),
  })).filter((r) => r.result), [funds, startDate, monthly, oneTime, stepUpPct])

  const categories = [...new Set(funds.map((f) => f.category))]

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
        <div className="flex items-start gap-3">
          <Info size={18} className="mt-1 shrink-0 text-[var(--accent)]" />
          <div>
            <h2 className="text-lg font-bold">Past records — what if you had invested?</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Pick mutual funds and a past start date. We buy units at the actual historical NAV every month and show what you would have earned — then compare funds side by side.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <CardTitle>0 · My funds (one click)</CardTitle>
          <Button variant="primary" onClick={addAll} disabled={loading}>Add all 4</Button>
        </div>
        <div className="space-y-1">
          {MY_FUNDS.map((fund) => {
            const added = funds.some((f) => f.code === fund.schemeCode)
            return (
              <div key={fund.schemeCode} className="flex items-center justify-between gap-3 rounded-lg bg-[var(--surface-2)] px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-sm">{fund.schemeName}</div>
                  <div className="text-[10px] text-[var(--muted)]">{fund.schemeCode} · Direct Growth</div>
                </div>
                <Button disabled={added || loading} onClick={() => addFund(fund)}>{added ? 'Added' : 'Add'}</Button>
              </div>
            )
          })}
        </div>
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Better Direct funds to compare (6 sectors)</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">Ranked on 5-year NAV CAGR − drawdown − volatility. Past data only; no expense ratio or AUM available.</p>
          </div>
          <Button variant="primary" onClick={addAllBetter} disabled={loading}>Add all 12</Button>
        </div>
        <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
          {BETTER_FUNDS.map((fund) => {
            const added = funds.some((f) => f.code === fund.schemeCode)
            return (
              <div key={fund.schemeCode} className="rounded-lg border border-[var(--border)] p-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Badge>{fund.category}</Badge>
                    <div className="mt-1 truncate text-xs font-semibold" title={fund.schemeName}>{fund.schemeName}</div>
                    <div className="text-[10px] text-[var(--muted)]">{fund.why}</div>
                  </div>
                  <Button disabled={added || loading} onClick={() => addFund(fund)}>{added ? 'Added' : 'Add'}</Button>
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      <Card>
        <CardTitle>1 · Search any other mutual fund</CardTitle>
        <div className="mt-3"><FundSearch onAdd={addFund} disabled={loading} /></div>
        {loading && <div className="mt-3 space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>}
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
        {funds.length > 0 && (
          <div className="mt-4 space-y-2">
            {funds.map((fund) => (
              <div key={fund.code} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-2)] p-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{fund.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <Badge tone={/direct/i.test(fund.name) ? 'growth' : 'accent'}>{/direct/i.test(fund.name) ? 'Direct' : 'Regular'}</Badge>
                    <span className="text-xs text-[var(--muted)]">{fund.category} · NAV as of {toDDMMYYYY(fund.data[fund.data.length - 1]?.dateISO)}</span>
                  </div>
                </div>
                <Button onClick={() => setFunds((prev) => prev.filter((f) => f.code !== fund.code))} aria-label="Remove fund"><Trash2 size={14} /></Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>2 · Your past SIP settings</CardTitle>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Start date"><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></Field>
          <Field label="Monthly SIP (₹)" moneyValue={monthly}><Input type="number" min={0} step={500} value={monthly} onChange={(e) => setMonthly(e.target.value)} /></Field>
          <Field label="One-time at start (₹)" moneyValue={oneTime}><Input type="number" min={0} step={1000} value={oneTime} onChange={(e) => setOneTime(e.target.value)} /></Field>
          <Field label="Annual step-up (%)"><Input type="number" min={0} max={50} value={stepUpPct} onChange={(e) => setStepUpPct(Number(e.target.value))} /></Field>
        </div>
      </Card>

      {results.length > 0 && (
        <>
          {categories.length > 1 && (
            <div className="rounded-xl border border-[var(--warn)]/40 bg-[var(--warn)]/10 p-3 text-sm text-[var(--warn)]">
              You are comparing different fund categories ({categories.join(', ')}). Returns may not be directly comparable.
            </div>
          )}
          <ComparisonChart results={results} />
          <BacktestAnalytics results={results} />
        </>
      )}
      {!loading && funds.length > 0 && results.length === 0 && (
        <p className="text-sm text-[var(--muted)]">Not enough history for this start date. Try an earlier start date.</p>
      )}
    </div>
  )
}
