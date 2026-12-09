import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Filter, RefreshCw } from 'lucide-react'
import { Card, CardTitle, Badge, ChartTooltip, Button } from './ui/index.jsx'
import { FUNDS, fetchLatestNavs, fetchFundHistory, computeLots, computeLotsXirr } from '../lib/transactions.js'
import { BETTER_FUNDS } from '../lib/research.js'
import { BENCHMARKS } from '../lib/research.js'
import { rupees, pct } from '../lib/format.js'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, AreaChart, Area, ComposedChart, LineChart, Line, PieChart, Pie, Cell, LabelList, ReferenceLine } from 'recharts'

const RESEARCH_SCORE = {
  MOSL: BENCHMARKS[0]?.score,
  PPF: BENCHMARKS[1]?.score,
  SBIH: BENCHMARKS[2]?.score,
  NIP: BENCHMARKS[3]?.score,
}

export default function Transactions() {
  const [lots, setLots] = useState([])
  const [navSource, setNavSource] = useState('cache')
  const [refreshing, setRefreshing] = useState(false)
  const [filter, setFilter] = useState('ALL')
  const [sort, setSort] = useState('date')
  const [groupByFund, setGroupByFund] = useState(true)
  const [bigViewMode, setBigViewMode] = useState('rupees')
  const [selectedMonth, setSelectedMonth] = useState('ALL')
  const [cycleFund, setCycleFund] = useState('NIP')
  const [cycleNonce, setCycleNonce] = useState(0)
  const [cycleData, setCycleData] = useState([])
  const [cycleDataJun, setCycleDataJun] = useState([])
  const [cycleMoMByMonth, setCycleMoMByMonth] = useState([])
  const [cycleLaunchDate, setCycleLaunchDate] = useState('')
  const [forecastMonths, setForecastMonths] = useState(6)
  const [cycleLoading, setCycleLoading] = useState(false)
  const [cycleError, setCycleError] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadNavs = useCallback((force = false) => {
    if (force) setRefreshing(true)
    fetchLatestNavs(force)
      .then(({ navs, source }) => {
        setLots(computeLots(navs))
        setNavSource(source)
        setLoading(false)
        setRefreshing(false)
      })
      .catch((e) => {
        setError(e.message || 'Could not load NAVs')
        setLoading(false)
        setRefreshing(false)
      })
  }, [])

  useEffect(() => {
    loadNavs(false)
  }, [loadNavs])

  useEffect(() => {
    const better = BETTER_FUNDS.find((f) => String(f.schemeCode) === cycleFund)
    const code = FUNDS[cycleFund]?.code || better?.schemeCode
    const label = FUNDS[cycleFund]?.name || better?.schemeName || cycleFund
    if (!code) return
    let cancelled = false
    setCycleLoading(true)
    setCycleError('')
    fetchFundHistory(code)
      .then((hist) => {
        if (cancelled) return
        if (!hist.length) {
          setCycleError(`No NAV history returned for ${label}.`)
          setCycleData([])
          setCycleLaunchDate('')
          return
        }
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        const first = hist[0]
        const [, mm, dd] = first.iso.split('-')
        setCycleLaunchDate(`${dd} ${months[Number(mm) - 1]} ${first.year}`)
        const byYearMonth = {}
        const firstNav = {}
        hist.forEach((d) => {
          if (!firstNav[d.year]) firstNav[d.year] = d.nav
          byYearMonth[`${d.year}-${d.month}`] = d.nav
        })
        const buildRows = () =>
          months.map((m, idx) => {
            const row = { month: m }
            ;[2020, 2021, 2022, 2023, 2024, 2025, 2026].forEach((y) => {
              const nav = byYearMonth[`${y}-${idx}`]
              const base = firstNav[y]
              if (nav && base) row[`y${y}`] = Number((((nav - base) / base) * 100).toFixed(2))
            })
            return row
          })
        const buildSinceLaunchMoM = () => {
          const seen = new Map()
          hist.forEach((d) => {
            const key = `${d.year}-${String(d.month + 1).padStart(2, '0')}`
            seen.set(key, { key, label: `${months[d.month]} ${String(d.year).slice(2)}`, nav: d.nav })
          })
          const arr = Array.from(seen.values())
          const monthly = []
          for (let i = 1; i < arr.length; i++) {
            const prev = arr[i - 1].nav
            const curr = arr[i].nav
            monthly.push({
              label: arr[i].label,
              pct: Number((((curr - prev) / prev) * 100).toFixed(2)),
            })
          }
          const years = []
          for (let i = 0; i < monthly.length; i += 12) {
            const slice = monthly.slice(i, i + 12)
            const yearNum = Math.floor(i / 12) + 1
            years.push({
              title: `Year ${yearNum} (${slice[0].label} – ${slice[slice.length - 1].label})`,
              data: slice,
            })
          }
          return years
        }
        const buildMoMByMonth = () =>
          months.map((m, idx) => {
            const row = { month: m }
            ;[2023, 2024, 2025, 2026].forEach((y) => {
              const nav = byYearMonth[`${y}-${idx}`]
              const prevNav = idx === 0 ? byYearMonth[`${y - 1}-11`] : byYearMonth[`${y}-${idx - 1}`]
              if (nav && prevNav) row[`y${y}`] = Number((((nav - prevNav) / prevNav) * 100).toFixed(2))
            })
            return row
          })
        setCycleData(buildRows())
        setCycleDataJun(buildSinceLaunchMoM())
        setCycleMoMByMonth(buildMoMByMonth())
      })
      .catch((err) => {
        if (!cancelled) {
          setCycleError(err?.message || 'Could not load NAV history')
          setCycleData([])
          setCycleDataJun([])
        }
      })
      .finally(() => {
        if (!cancelled) setCycleLoading(false)
      })
    return () => { cancelled = true }
  }, [cycleFund, cycleNonce])

  const navDate = lots[0]?.navDate || ''
  const activeLots = useMemo(
    () => (filter === 'ALL' ? lots : lots.filter((l) => l.fund === filter)),
    [lots, filter]
  )

  const totals = useMemo(() => {
    const invested = activeLots.reduce((s, l) => s + l.amount, 0)
    const value = activeLots.reduce((s, l) => s + l.value, 0)
    const overallXirr = computeLotsXirr(activeLots, navDate)
    const totalPortfolioValue = lots.reduce((s, l) => s + l.value, 0)
    const byFund = Object.keys(FUNDS).map((key) => {
      const list = lots.filter((l) => l.fund === key)
      const inv = list.reduce((s, l) => s + l.amount, 0)
      const val = list.reduce((s, l) => s + l.value, 0)
      return {
        key,
        name: FUNDS[key].name,
        color: FUNDS[key].color,
        buys: list.length,
        invested: inv,
        value: val,
        gain: val - inv,
        pct: inv ? (val - inv) / inv * 100 : 0,
        weight: totalPortfolioValue ? (val / totalPortfolioValue) * 100 : 0,
        xirr: computeLotsXirr(list, navDate),
        score: RESEARCH_SCORE[key],
      }
    })
    const best = activeLots.reduce((a, b) => (!a || b.gainPct > a.gainPct ? b : a), null)
    const worst = activeLots.reduce((a, b) => (!a || b.gainPct < a.gainPct ? b : a), null)
    return { invested, value, gain: value - invested, pct: invested ? (value - invested) / invested * 100 : 0, xirr: overallXirr, byFund, best, worst }
  }, [activeLots, lots, navDate])

  const visible = useMemo(() => {
    const key = sort === 'date' ? (a, b) => b.isoDate.localeCompare(a.isoDate)
      : sort === 'gain' ? (a, b) => b.gain - a.gain
        : sort === 'pct' ? (a, b) => b.gainPct - a.gainPct
          : (a, b) => b.amount - a.amount
    return [...activeLots].sort(key)
  }, [activeLots, sort])

  const lotBars = useMemo(() => {
    const sorted = [...activeLots].sort((a, b) =>
      groupByFund
        ? a.fund.localeCompare(b.fund) || a.isoDate.localeCompare(b.isoDate)
        : a.isoDate.localeCompare(b.isoDate)
    )
    return sorted.map((l) => ({
      label: groupByFund ? `${l.fund} · ${l.date}` : `${l.date} · ${l.fund}`,
      gain: Math.round(l.gain),
      pct: Number(l.gainPct.toFixed(1)),
      color: l.gain >= 0 ? 'var(--chart-portfolio)' : '#ef4444',
    }))
  }, [activeLots, groupByFund])

  const timeline = useMemo(() => {
    const asc = [...activeLots].sort((a, b) => a.isoDate.localeCompare(b.isoDate))
    const byDate = []
    let invested = 0
    let value = 0
    asc.forEach((l) => {
      invested += l.amount
      value += l.value
      const diff = Math.round(value - invested)
      const diffPct = invested > 0 ? Number((((value - invested) / invested) * 100).toFixed(2)) : 0
      const last = byDate[byDate.length - 1]
      if (last && last.isoDate === l.isoDate) {
        last.invested = Math.round(invested)
        last.value = Math.round(value)
        last.diff = diff
        last.diffPct = diffPct
      } else {
        byDate.push({ isoDate: l.isoDate, label: l.date, invested: Math.round(invested), value: Math.round(value), diff, diffPct })
      }
    })
    return byDate
  }, [activeLots])

  const timelineWithForecast = useMemo(() => {
    if (timeline.length < 2) return timeline
    const n = timeline.length
    const last = timeline[n - 1]
    const monthsElapsed = Math.max(1, new Set(activeLots.map((l) => l.date.slice(3))).size)
    const avgMonthlySip = last.invested / monthsElapsed
    const annualRate = Math.max(0.06, Math.min(0.35, (totals.xirr || 12) / 100))
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1
    const seenPastMonths = new Set()
    const base = timeline.map((pt, i) => {
      const mKey = pt.label.slice(3)
      const isNewMonth = !seenPastMonths.has(mKey)
      if (isNewMonth) seenPastMonths.add(mKey)
      const isPastQuarter = (isNewMonth && seenPastMonths.size % 3 === 1) || i === n - 1
      return {
        ...pt,
        predInvested: i === n - 1 ? pt.invested : undefined,
        predValue: i === n - 1 ? pt.value : undefined,
        predPct: pt.diffPct,
        isQuarter: isPastQuarter,
      }
    })
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    let projInv = last.invested
    let projVal = last.value
    for (let m = 1; m <= forecastMonths; m++) {
      projInv += avgMonthlySip
      projVal = (projVal + avgMonthlySip) * (1 + monthlyRate)
      const totalMonths = 11 + m
      const yr = 26 + Math.floor(totalMonths / 12)
      const mo = monthNames[totalMonths % 12]
      base.push({
        label: `${mo} ${yr}`,
        predInvested: Math.round(projInv),
        predValue: Math.round(projVal),
        predPct: projInv > 0 ? Number((((projVal - projInv) / projInv) * 100).toFixed(1)) : 0,
        isQuarter: m % 3 === 0,
      })
    }
    return base
  }, [timeline, activeLots, totals.xirr, forecastMonths])

  const monthBars = useMemo(() => {
    const map = {}
    const asc = [...activeLots].sort((a, b) => a.isoDate.localeCompare(b.isoDate))
    asc.forEach((l) => {
      const m = l.date.slice(3)
      const row = map[m] || (map[m] = { month: m, gain: 0, invested: 0, value: 0, count: 0, unitsByFund: {}, navByFund: {} })
      row.gain += l.gain
      row.invested += l.amount
      row.value += l.value
      row[l.fund] = Math.round((row[l.fund] || 0) + l.value)
      row.unitsByFund[l.fund] = (row.unitsByFund[l.fund] || 0) + l.units
      row.navByFund[l.fund] = l.buyNav
      row.count++
    })
    let cumInvested = 0
    let cumValue = 0
    const cumByFund = {}
    const cumUnits = {}
    const lastKnownNav = {}
    return Object.values(map).map((r) => {
      cumInvested += r.invested
      cumValue += r.value
      Object.keys(FUNDS).forEach((k) => {
        cumUnits[k] = (cumUnits[k] || 0) + (r.unitsByFund[k] || 0)
        if (r.navByFund[k]) lastKnownNav[k] = r.navByFund[k]
      })
      let atTimeValue = 0
      const atTimeFunds = {}
      Object.keys(FUNDS).forEach((k) => {
        const v = (cumUnits[k] || 0) * (lastKnownNav[k] || 0)
        atTimeValue += v
        atTimeFunds[`atTime_${k}`] = Math.round(v)
      })
      const atTimeGrowthPct = cumInvested > 0 ? Number((((atTimeValue - cumInvested) / cumInvested) * 100).toFixed(2)) : 0
      const atTimePctFunds = {}
      Object.keys(FUNDS).forEach((k) => {
        atTimePctFunds[`atTimePct_${k}`] = atTimeValue > 0 ? Number(((atTimeFunds[`atTime_${k}`] / atTimeValue) * atTimeGrowthPct).toFixed(2)) : 0
      })
      const cumFunds = {}
      Object.keys(FUNDS).forEach((k) => {
        cumByFund[k] = (cumByFund[k] || 0) + (r[k] || 0)
        cumFunds[`cum_${k}`] = Math.round(cumByFund[k])
      })
      const cumGrowthPct = cumInvested > 0 ? Number((((cumValue - cumInvested) / cumInvested) * 100).toFixed(2)) : 0
      const pctFunds = {}
      Object.keys(FUNDS).forEach((k) => {
        pctFunds[`pct_${k}`] = cumValue > 0 ? Number((((cumByFund[k] || 0) / cumValue) * cumGrowthPct).toFixed(2)) : 0
      })
      return {
        ...r,
        ...cumFunds,
        ...pctFunds,
        ...atTimeFunds,
        ...atTimePctFunds,
        gain: Math.round(r.gain),
        cumInvested: Math.round(cumInvested),
        cumValue: Math.round(cumValue),
        cumGain: Math.round(cumValue - cumInvested),
        cumGrowthPct,
        atTimeValue: Math.round(atTimeValue),
        atTimeGrowthPct,
      }
    })
  }, [activeLots])

  const visibleMonths = useMemo(() => {
    if (selectedMonth === 'ALL') return monthBars
    const startIdx = monthBars.findIndex((m) => m.month === selectedMonth)
    if (startIdx < 0) return monthBars
    const cohortLots = activeLots.filter((l) => l.date.slice(3) === selectedMonth)
    const cohortInvested = cohortLots.reduce((s, l) => s + l.amount, 0)
    const cohortUnits = {}
    cohortLots.forEach((l) => {
      cohortUnits[l.fund] = (cohortUnits[l.fund] || 0) + l.units
    })
    const lastIdx = monthBars.length - 1
    return monthBars.slice(startIdx).map((m, i) => {
      const isLast = startIdx + i === lastIdx
      let val = 0
      const cumFunds = {}
      Object.keys(FUNDS).forEach((k) => {
        const nav = isLast
          ? (cohortLots.find((l) => l.fund === k)?.currentNav || m.navByFund[k] || 0)
          : (m.navByFund[k] || cohortLots.find((l) => l.fund === k)?.buyNav || 0)
        const v = (cohortUnits[k] || 0) * nav
        val += v
        cumFunds[`cum_${k}`] = Math.round(v)
      })
      const growthPct = cohortInvested > 0 ? Number((((val - cohortInvested) / cohortInvested) * 100).toFixed(2)) : 0
      const pctFunds = {}
      Object.keys(FUNDS).forEach((k) => {
        pctFunds[`pct_${k}`] = val > 0 ? Number(((cumFunds[`cum_${k}`] / val) * growthPct).toFixed(2)) : 0
      })
      return {
        ...m,
        ...cumFunds,
        ...pctFunds,
        cumInvested: Math.round(cohortInvested),
        cumValue: Math.round(val),
        cumGrowthPct: growthPct,
      }
    })
  }, [monthBars, selectedMonth, activeLots])

  if (loading) return <div className="p-8 text-center text-sm text-[var(--muted)]">Loading your real transactions and live NAVs…</div>
  if (error) return <div className="p-8 text-center text-sm text-red-500">{error}</div>

  const sourceLabel = navSource === 'live' ? 'Live NAV' : navSource === 'cache' ? 'Cached NAV' : 'Fallback NAV'
  const sourceTone = navSource === 'fallback' ? 'warn' : 'growth'

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">AGY MF Analysis — every buy, valued today</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Your 30 real Dhan purchases from 06 Apr 2026 to 06 Nov 2026. NAV as of <strong>{navDate}</strong>.</p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <Badge tone={sourceTone}>{sourceLabel}</Badge>
            <Button onClick={() => loadNavs(true)} disabled={refreshing}>
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              {refreshing ? 'Refreshing…' : 'Refresh NAVs'}
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ['Total invested', totals.invested],
          ['Value today', totals.value],
          ['Total gain', totals.gain],
          ['Gain %', null],
          ['XIRR (annualized)', null],
        ].map(([label, value]) => (
          <div key={label} className="card p-4">
            <div className="text-xs text-[var(--muted)]">{label}</div>
            <div className={`mt-1 text-xl font-extrabold ${label === 'Total gain' ? (value >= 0 ? 'text-[var(--growth)]' : 'text-red-500') : ''}`} data-money>
              {label === 'Gain %' ? pct(totals.pct) : label === 'XIRR (annualized)' ? pct(totals.xirr, 1) : rupees(value, { compact: true })}
            </div>
          </div>
        ))}
      </div>

      <Card>
        <CardTitle>Fund-by-fund breakdown</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Performance, portfolio weight, annualized XIRR, and your saved research score per fund.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm tabular">
            <thead className="text-xs uppercase text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]">
                <th className="py-2 text-left">Fund</th>
                <th className="py-2 text-right">Buys</th>
                <th className="py-2 text-right">Invested</th>
                <th className="py-2 text-right">Value today</th>
                <th className="py-2 text-right">Gain</th>
                <th className="py-2 text-right">Weight</th>
                <th className="py-2 text-right">XIRR</th>
                <th className="py-2 text-right">Research score</th>
              </tr>
            </thead>
            <tbody>
              {totals.byFund.map((f) => (
                <tr key={f.key} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2 font-medium">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.color }} />
                      {f.name}
                    </span>
                  </td>
                  <td className="py-2 text-right">{f.buys}</td>
                  <td className="py-2 text-right" data-money>{rupees(f.invested)}</td>
                  <td className="py-2 text-right font-semibold" data-money>{rupees(f.value)}</td>
                  <td className={`py-2 text-right font-semibold ${f.gain >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`} data-money>
                    {f.gain >= 0 ? '↑' : '↓'} {rupees(f.gain)} ({pct(f.pct, 1)})
                  </td>
                  <td className="py-2 text-right">{f.weight.toFixed(1)}%</td>
                  <td className="py-2 text-right font-semibold">{pct(f.xirr, 1)}</td>
                  <td className="py-2 text-right">{f.score != null ? f.score.toFixed(2) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Gain on every lot</CardTitle>
              <p className="mt-1 text-xs text-[var(--muted)]">One bar per purchase — green means up, red means down.</p>
            </div>
            <Button variant={groupByFund ? 'primary' : 'default'} onClick={() => setGroupByFund((g) => !g)}>
              {groupByFund ? 'Grouped by fund' : 'By date'}
            </Button>
          </div>
          <div className="mt-3 h-[640px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lotBars} layout="vertical" margin={{ top: 4, right: 20, left: 4, bottom: 4 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis type="number" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickFormatter={(v) => rupees(v, { compact: true })} />
                <YAxis type="category" dataKey="label" width={130} tick={{ stroke: 'var(--muted)', fontSize: 9 }} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => rupees(v)} />} />
                <Bar dataKey="gain" name="Gain" fill="var(--chart-portfolio)" radius={[0, 3, 3, 0]}>
                  {lotBars.map((entry, i) => <Cell key={i} fill={entry.gain >= 0 ? 'var(--chart-portfolio)' : '#ef4444'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardTitle>Your money over time</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">Cumulative money you put in vs what those units are worth at today's NAV.</p>
            <div className="mt-3 h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeline} margin={{ top: 8, right: 8, left: 4, bottom: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={30} />
                  <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={65} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="invested" name="Invested" stroke="var(--chart-invested)" fill="var(--accent-soft)" strokeWidth={2} />
                  <Area type="monotone" dataKey="value" name="Value today" stroke="var(--chart-portfolio)" fill="var(--growth-soft)" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <CardTitle>Where your money sits now</CardTitle>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={totals.byFund} dataKey="value" nameKey="name" innerRadius={50} outerRadius={82} paddingAngle={3} stroke="none">
                    {totals.byFund.map((f) => <Cell key={f.key} fill={f.color} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <CardTitle>Gain by purchase month</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">April and June buys are doing the heavy lifting.</p>
        <div className="mt-3 h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthBars} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={65} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="gain" name="Gain" fill="var(--chart-portfolio)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Portfolio Growth Trajectory (Big View)</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {bigViewMode === 'pct'
                ? 'Percentage growth (%) of your portfolio month by month.'
                : bigViewMode === 'stacked'
                  ? 'Each month stacked by fund, showing how each fund contributes to that month\'s value.'
                  : 'Full-width view of your cumulative Invested vs Value today, with % growth labels at every step.'}
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-1.5">
            {[
              ['rupees', '₹ + %'],
              ['pct', '% Only'],
              ['stacked', 'By Fund (Stacked)'],
            ].map(([mode, label]) => (
              <Button
                key={mode}
                variant={bigViewMode === mode ? 'primary' : 'default'}
                onClick={() => setBigViewMode(mode)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <div className="no-print mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-[var(--muted)]">Purchase month:</span>
          <Button
            className="h-7 px-2.5 text-xs"
            variant={selectedMonth === 'ALL' ? 'primary' : 'default'}
            onClick={() => setSelectedMonth('ALL')}
          >
            All
          </Button>
          {monthBars.map((m) => (
            <Button
              key={m.month}
              className="h-7 px-2.5 text-xs"
              variant={selectedMonth === m.month ? 'primary' : 'default'}
              onClick={() => setSelectedMonth(m.month)}
            >
              {m.month}
            </Button>
          ))}
        </div>
        <div className="mt-3 h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {bigViewMode === 'pct' ? (
              <ComposedChart data={[...visibleMonths].reverse()} margin={{ top: 24, right: 24, left: 8, bottom: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => `${v}%`} width={55} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v}%`} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {totals.byFund.map((f) => (
                  <Bar key={f.key} dataKey={`pct_${f.key}`} name={f.name} stackId="pctFunds" fill={f.color} barSize={28} fillOpacity={0.75} />
                ))}
                <Area type="monotone" dataKey="cumGrowthPct" name="Portfolio Growth %" stroke="var(--chart-portfolio)" fill="transparent" strokeWidth={2.5} dot={{ r: 4, fill: 'var(--chart-portfolio)' }}>
                  <LabelList dataKey="cumGrowthPct" position="top" formatter={(v) => `+${v}%`} fill="#10b981" fontSize={12} fontWeight={700} offset={10} />
                </Area>
              </ComposedChart>
            ) : bigViewMode === 'stacked' ? (
              <ComposedChart data={visibleMonths} margin={{ top: 24, right: 24, left: 8, bottom: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={65} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {totals.byFund.map((f) => (
                  <Bar key={f.key} dataKey={`cum_${f.key}`} name={f.name} stackId="funds" fill={f.color} barSize={28} fillOpacity={0.75} />
                ))}
                <Area type="monotone" dataKey="cumInvested" name="Invested" stroke="var(--chart-invested)" fill="transparent" strokeWidth={2} />
                <Area type="monotone" dataKey="cumValue" name="Value today" stroke="var(--chart-portfolio)" fill="transparent" strokeWidth={2.5} dot={{ r: 4, fill: 'var(--chart-portfolio)' }}>
                  <LabelList dataKey="cumGrowthPct" position="top" formatter={(v) => `+${v}%`} fill="#10b981" fontSize={12} fontWeight={700} offset={10} />
                </Area>
              </ComposedChart>
            ) : (
              <AreaChart data={visibleMonths} margin={{ top: 24, right: 24, left: 8, bottom: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={65} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="cumInvested" name="Invested" stroke="var(--chart-invested)" fill="var(--accent-soft)" strokeWidth={2} />
                <Area type="monotone" dataKey="cumValue" name="Value today" stroke="var(--chart-portfolio)" fill="var(--growth-soft)" strokeWidth={2.5} dot={{ r: 4, fill: 'var(--chart-portfolio)' }}>
                  <LabelList dataKey="cumGrowthPct" position="top" formatter={(v) => `+${v}%`} fill="#10b981" fontSize={12} fontWeight={700} offset={10} />
                </Area>
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardTitle>Fund Profit % Comparison</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Each fund in one bar, ranked from lowest to highest % profit.</p>
        <div className="mt-3 h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[...totals.byFund].sort((a, b) => a.pct - b.pct)} margin={{ top: 20, right: 20, left: 8, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => `${v.toFixed(0)}%`} width={48} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => `${Number(v).toFixed(2)}%`} />} />
              <Bar dataKey="pct" name="Profit %" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="pct" position="top" formatter={(v) => `${v >= 0 ? '+' : ''}${Number(v).toFixed(1)}%`} fill="var(--text)" fontSize={12} fontWeight={700} />
                {[...totals.byFund].sort((a, b) => a.pct - b.pct).map((f) => (
                  <Cell key={f.key} fill={f.pct >= 0 ? f.color : '#ef4444'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardTitle>Monthly Value by Fund (Stacked)</CardTitle>
        <p className="mt-1 text-xs text-[var(--muted)]">Each month stacked by fund, showing how each fund contributes to that month's value.</p>
        <div className="mt-3 h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthBars} margin={{ top: 12, right: 16, left: 8, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={65} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {totals.byFund.map((f) => (
                <Bar key={f.key} dataKey={f.key} name={f.name} stackId="funds" fill={f.color} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Fund Cycle Tracker (2020 – 2026)</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Jan → Dec % return from each year's start — compare how {FUNDS[cycleFund]?.name || BETTER_FUNDS.find((f) => String(f.schemeCode) === cycleFund)?.schemeName || cycleFund} cycles across years.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-1.5">
            {Object.keys(FUNDS).map((k) => (
              <Button
                key={k}
                className="h-7 px-2.5 text-xs"
                variant={cycleFund === k ? 'primary' : 'default'}
                onClick={() => setCycleFund(k)}
              >
                {k}
              </Button>
            ))}
            <select
              className="h-7 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 text-xs text-[var(--text)]"
              value={FUNDS[cycleFund] ? '' : cycleFund}
              onChange={(e) => e.target.value && setCycleFund(e.target.value)}
            >
              <option value="">Compare 12 Better Funds…</option>
              {BETTER_FUNDS.map((f) => (
                <option key={f.schemeCode} value={String(f.schemeCode)}>
                  {f.category} · {f.schemeName}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-3 h-[300px] w-full">
          {cycleLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--muted)]">Loading 2020–2026 NAV history…</div>
          ) : cycleError ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-red-400">
              <span>{cycleError}</span>
              <Button className="h-7 px-3 text-xs" onClick={() => setCycleNonce((n) => n + 1)}>Retry</Button>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cycleData} margin={{ top: 16, right: 20, left: 8, bottom: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => `${v}%`} width={50} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v}%`} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="y2020" name="2020" stroke="#ec4899" strokeWidth={1.5} dot={false} connectNulls />
                <Line type="monotone" dataKey="y2021" name="2021" stroke="#8b5cf6" strokeWidth={1.5} dot={false} connectNulls />
                <Line type="monotone" dataKey="y2022" name="2022" stroke="#06b6d4" strokeWidth={1.5} dot={false} connectNulls />
                <Line type="monotone" dataKey="y2023" name="2023" stroke="#64748b" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="monotone" dataKey="y2024" name="2024" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="monotone" dataKey="y2025" name="2025" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="monotone" dataKey="y2026" name="2026" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Fund Monthly Growth % (Continuous Timeline)</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Every month's % gain or drop from {cycleLaunchDate || 'launch'} through today — no artificial 0% baseline.
            </p>
          </div>
          {cycleLaunchDate && (
            <Button variant="primary" className="h-7 cursor-default px-3 text-xs font-bold">
              Launched: {cycleLaunchDate}
            </Button>
          )}
        </div>
        <div className="mt-4 space-y-5">
          {cycleLoading ? (
            <div className="flex h-[220px] items-center justify-center text-xs text-[var(--muted)]">Loading NAV history…</div>
          ) : cycleError ? (
            <div className="flex h-[220px] items-center justify-center text-xs text-red-400">{cycleError}</div>
          ) : (
            cycleDataJun.map((yr) => (
              <div key={yr.title} className="rounded-lg border border-[var(--border)] p-3">
                <div className="mb-2 text-xs font-semibold text-[var(--muted)]">{yr.title}</div>
                <div className="h-[160px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={yr.data} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                      <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickFormatter={(v) => `${v}%`} width={45} />
                      <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v}%`} />} />
                      <Bar dataKey="pct" name="Monthly Growth %" radius={[3, 3, 0, 0]} maxBarSize={32}>
                        {yr.data.map((entry, i) => (
                          <Cell key={i} fill={entry.pct >= 0 ? '#10b981' : '#ef4444'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <Card>
        <div>
          <CardTitle>Monthly Comparison by Year (2023 – 2026)</CardTitle>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Each month grouped by year (2023, 2024, 2025, 2026) — compare how the same month performed across years.
          </p>
        </div>
        <div className="mt-3 h-[300px] w-full">
          {cycleLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--muted)]">Loading NAV history…</div>
          ) : cycleError ? (
            <div className="flex h-full items-center justify-center text-xs text-red-400">{cycleError}</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cycleMoMByMonth} margin={{ top: 16, right: 20, left: 8, bottom: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => `${v}%`} width={50} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v}%`} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {['y2023', 'y2024', 'y2025', 'y2026'].map((key) => (
                  <Bar key={key} dataKey={key} name={key.slice(1)} radius={[3, 3, 0, 0]}>
                    {cycleMoMByMonth.map((entry, i) => {
                      const v = entry[key] ?? 0
                      const fill = v >= 10 ? '#3b82f6' : v >= 0 ? '#10b981' : v >= -5 ? '#f87171' : v >= -10 ? '#ef4444' : '#991b1b'
                      return <Cell key={i} fill={fill} />
                    })}
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>ML Portfolio Forecast (Next {forecastMonths === 6 ? '6 Months' : `${forecastMonths / 12} Year${forecastMonths > 12 ? 's' : ''}`})</CardTitle>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Compounded projection using your actual monthly SIP pace and {totals.xirr ? `${totals.xirr.toFixed(1)}%` : '12%'} annualized XIRR.
            </p>
          </div>
          <div className="no-print flex items-center gap-1.5">
            {[[6, '6M'], [12, '1Y'], [24, '2Y'], [36, '3Y']].map(([m, label]) => (
              <Button
                key={m}
                className="h-7 px-2.5 text-xs"
                variant={forecastMonths === m ? 'primary' : 'default'}
                onClick={() => setForecastMonths(m)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <div className="mt-3 h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timelineWithForecast} margin={{ top: 24, right: 16, left: 8, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ stroke: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => rupees(v, { compact: true })} width={65} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {timelineWithForecast.filter((pt) => pt.isQuarter).map((pt) => {
                const topY = pt.value ?? pt.predValue ?? 0
                return (
                  <ReferenceLine
                    key={pt.label}
                    segment={[{ x: pt.label, y: 0 }, { x: pt.label, y: topY }]}
                    stroke="#3b82f6"
                    strokeDasharray="4 4"
                    label={{ value: `+${pt.predPct}%`, position: 'top', fill: '#3b82f6', fontSize: 11, fontWeight: 700 }}
                  />
                )
              })}
              <Area type="monotone" dataKey="invested" name="Invested" stroke="var(--chart-invested)" fill="var(--accent-soft)" strokeWidth={2} />
              <Area type="monotone" dataKey="value" name="Value today" stroke="var(--chart-portfolio)" fill="var(--growth-soft)" strokeWidth={2.5} />
              <Area type="monotone" dataKey="predInvested" name="ML Predicted Invested" stroke="var(--chart-invested)" fill="transparent" strokeWidth={2} strokeDasharray="5 5" />
              <Area type="monotone" dataKey="predValue" name="ML Predicted Value" stroke="var(--chart-portfolio)" fill="transparent" strokeWidth={2.5} strokeDasharray="5 5" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>All 30 buys</CardTitle>
          <div className="no-print flex flex-wrap items-center gap-2">
            <Filter size={14} className="text-[var(--muted)]" />
            {[['ALL', 'All'], ...Object.keys(FUNDS).map((k) => [k, FUNDS[k].name.split(' ')[0]])].map(([key, label]) => (
              <Button key={key} variant={filter === key ? 'primary' : 'default'} onClick={() => setFilter(key)}>{label}</Button>
            ))}

            <select className="input h-8 w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="date">Newest first</option>
              <option value="gain">Biggest gain ₹</option>
              <option value="pct">Best gain %</option>
              <option value="amount">Most invested</option>
            </select>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm tabular">
            <thead className="text-xs uppercase text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]">
                <th className="py-2 text-left">Date</th><th className="py-2 text-left">Fund</th>
                <th className="py-2 text-right">Paid</th><th className="py-2 text-right">Buy NAV</th>
                <th className="py-2 text-right">Units</th><th className="py-2 text-right">Now NAV</th>
                <th className="py-2 text-right">Value today</th><th className="py-2 text-right">Gain</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((l) => (
                <tr key={l.id} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2 whitespace-nowrap">{l.date}</td>
                  <td className="py-2"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: l.color }} />{l.fundName}</span></td>
                  <td className="py-2 text-right" data-money>{rupees(l.amount)}</td>
                  <td className="py-2 text-right">{l.buyNav.toFixed(2)}</td>
                  <td className="py-2 text-right">{l.units.toFixed(2)}</td>
                  <td className="py-2 text-right">{l.currentNav.toFixed(2)}</td>
                  <td className="py-2 text-right font-semibold" data-money>{rupees(l.value)}</td>
                  <td className={`py-2 text-right font-semibold ${l.gain >= 0 ? 'text-[var(--growth)]' : 'text-red-500'}`} data-money>
                    {l.gain >= 0 ? '↑' : '↓'} {rupees(l.gain)} ({pct(l.gainPct, 1)})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          Best lot: <strong>{totals.best?.date} · {totals.best?.fundName} · {pct(totals.best?.gainPct || 0)}</strong> &nbsp;|&nbsp;
          Worst lot: <strong>{totals.worst?.date} · {totals.worst?.fundName} · {pct(totals.worst?.gainPct || 0)}</strong>
        </p>
      </Card>
    </div>
  )
}
