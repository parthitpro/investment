import React from 'react'
import { Sparkles } from 'lucide-react'
import { Card, CardTitle } from './ui/index.jsx'

export default function InsightPanel({ insights }) {
  return (
    <Card className="bg-gradient-to-br from-[var(--surface)] to-[var(--accent-soft)]">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles size={16} className="text-[var(--accent)]" />
        <CardTitle>What this plan is telling you</CardTitle>
      </div>
      <ul className="space-y-2 text-sm">
        {insights.map((line, i) => (
          <li key={i} className="flex gap-2"><span className="text-[var(--accent)]">•</span><span>{line}</span></li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-[var(--muted)]">Educational estimates only — not financial advice.</p>
    </Card>
  )
}
