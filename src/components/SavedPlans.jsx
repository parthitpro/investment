import React, { useState } from 'react'
import { Save, Trash2, Layers, Upload } from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { Button, Card, CardTitle, Input, ChartTooltip } from './ui/index.jsx'
import { project } from '../lib/calculator.js'
import { rupees } from '../lib/format.js'

const overlayColors = ['#f59e0b', '#06b6d4', '#ec4899']

export default function SavedPlans({ plan, savedPlans, onSave, onDelete, onLoad, overlayIds, onToggleOverlay }) {
  const [name, setName] = useState('')

  const overlays = savedPlans.filter((p) => overlayIds.includes(p.id)).slice(0, 3)
  const projections = overlays.map((p) => ({ plan: p, result: project(p) }))
  const maxMonths = Math.max(0, ...projections.map((p) => p.result.series.length))
  const data = Array.from({ length: maxMonths }, (_, i) => {
    const row = { month: i + 1 }
    projections.forEach((p, idx) => { row[`p${idx}`] = Math.round(p.result.series[i]?.value || 0) })
    return row
  })

  return (
    <Card>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Saved plans · compare side by side</CardTitle>
        <div className="flex gap-2">
          <Input className="h-9 w-40" placeholder="Plan name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button onClick={() => { onSave(name || `Plan ${savedPlans.length + 1}`); setName('') }}><Save size={15} /> Save</Button>
        </div>
      </div>

      {savedPlans.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No saved plans yet. Save this one, change some inputs, then save another to compare.</p>
      ) : (
        <>
          <div className="space-y-2">
            {savedPlans.map((p) => {
              const result = project(p)
              const selected = overlayIds.includes(p.id)
              return (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-2)] p-3">
                  <div>
                    <div className="font-semibold">{p.name}</div>
                    <div className="text-xs text-[var(--muted)]" data-money>
                      {p.years}y · {rupees(p.monthly, { compact: true })}/mo · {rupees(result.final, { compact: true })} final
                      {p.savedAt && <span className="ml-2">· saved {new Date(p.savedAt).toLocaleDateString('en-IN')}</span>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => onToggleOverlay(p.id)}><Layers size={14} /> {selected ? 'Remove' : 'Overlay'}</Button>
                    <Button onClick={() => onLoad(p)}><Upload size={14} /> Load</Button>
                    <Button onClick={() => onDelete(p.id)} aria-label="Delete plan"><Trash2 size={14} /></Button>
                  </div>
                </div>
              )
            })}
          </div>

          {overlays.length > 0 && (
            <div className="mt-5 h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis tick={{ stroke: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => rupees(v, { compact: true })} width={70} />
                  <Tooltip content={<ChartTooltip labelFormatter={(l) => `Month ${l}`} />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {projections.map((p, i) => (
                    <Line key={p.plan.id} type="monotone" dataKey={`p${i}`} name={p.plan.name} stroke={overlayColors[i]} dot={false} strokeWidth={2} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </Card>
  )
}
