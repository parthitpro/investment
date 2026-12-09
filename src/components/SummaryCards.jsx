import React from 'react'
import { Wallet, TrendingUp, Gem, Activity, Coins } from 'lucide-react'
import { Card, CardTitle, Badge } from './ui/index.jsx'
import AnimatedNumber from './AnimatedNumber.jsx'
import { rupees, pct } from '../lib/format.js'

function Stat({ icon: Icon, title, children, footer }) {
  return (
    <Card className="relative overflow-hidden">
      <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-[var(--accent-soft)] opacity-60" />
      <div className="relative flex items-start justify-between">
        <CardTitle>{title}</CardTitle>
        <Icon size={18} className="text-[var(--accent)]" />
      </div>
      <div className="relative mt-3 text-2xl font-extrabold sm:text-3xl">{children}</div>
      {footer && <div className="relative mt-2 text-xs text-[var(--muted)]">{footer}</div>}
    </Card>
  )
}

export default function SummaryCards({ result, plan, absolute }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <Stat icon={Wallet} title="Total invested" footer={`≈ ${rupees(result.invested, { compact: true })} · ${plan.years} years`}>
        <AnimatedNumber value={result.invested} />
      </Stat>
      <Stat icon={Gem} title="Final portfolio" footer={`≈ ${rupees(result.final, { compact: true })} · at your chosen return`}>
        <AnimatedNumber value={result.final} />
      </Stat>
      <Stat icon={TrendingUp} title="Profit" footer={`≈ ${rupees(result.profit, { compact: true })} · ${absolute ? 'absolute gain' : pct(result.absoluteReturn)}`}>
        {absolute ? <AnimatedNumber value={result.profit} /> : <span className="text-[var(--growth)]">{pct(result.absoluteReturn)}</span>}
      </Stat>
      <Stat icon={Activity} title="XIRR / CAGR" footer="Money-weighted annual return">
        <span className="text-[var(--growth)]">{pct(result.xirr)}</span>
      </Stat>
      <Stat icon={Coins} title="Today's ₹ value" footer={`≈ ${rupees(result.realValue, { compact: true })} · after ${plan.inflation}% inflation`}>
        <AnimatedNumber value={result.realValue} />
      </Stat>
    </div>
  )
}
