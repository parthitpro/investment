import React from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import * as SeparatorPrimitive from '@radix-ui/react-separator'
import { cn } from '../../lib/utils.js'
import { rupees, numberToWords } from '../../lib/format.js'

export function AmountWords({ value, className }) {
  const amount = Math.round(Number(value) || 0)
  if (!amount) return null
  return (
    <span className={cn('mt-1 block text-[10px] text-[var(--muted)]', className)} data-money>
      {rupees(amount)} — {numberToWords(amount)}
    </span>
  )
}

export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter }) {
  if (!active || !payload?.length) return null
  return (
    <div className="card min-w-[180px] px-3 py-2 text-xs shadow-lg">
      {label !== undefined && label !== null && (
        <div className="mb-1 font-semibold text-[var(--muted)]">{labelFormatter ? labelFormatter(label) : String(label)}</div>
      )}
      {payload.map((item) => (
        <div key={item.dataKey || item.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-[var(--muted)]">
            <span className="h-2 w-2 rounded-full" style={{ background: item.color || item.stroke || 'var(--accent)' }} />
            {item.name}
          </span>
          <span className="tabular font-semibold text-[var(--text)]" data-money>
            {valueFormatter ? valueFormatter(item.value) : rupees(item.value)}
          </span>
        </div>
      ))}
    </div>
  )
}

export function Button({ className, variant = 'default', ...props }) {
  return <button className={cn('btn', variant === 'primary' && 'btn-primary', className)} {...props} />
}

export function Card({ className, children, ...props }) {
  return <div className={cn('card p-4 sm:p-5', className)} {...props}>{children}</div>
}

export function CardTitle({ children, className }) {
  return <h3 className={cn('text-sm font-semibold text-[var(--muted)]', className)}>{children}</h3>
}

export function Input({ className, ...props }) {
  return <input className={cn('input', className)} {...props} />
}

export function Slider({ value, onValueChange, min = 0, max = 100, step = 1, className }) {
  return (
    <SliderPrimitive.Root
      className={cn('relative flex w-full touch-none select-none items-center py-2', className)}
      value={[value ?? min]}
      onValueChange={(v) => onValueChange?.(v[0])}
      min={min} max={max} step={step}
    >
      <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-[var(--border)]">
        <SliderPrimitive.Range className="absolute h-full bg-[var(--accent)]" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb className="block h-5 w-5 rounded-full border-2 border-white bg-[var(--accent)] shadow outline-none focus:ring-4 focus:ring-[var(--accent-soft)]" />
    </SliderPrimitive.Root>
  )
}

export function Switch({ checked, onCheckedChange, id }) {
  return (
    <SwitchPrimitive.Root
      id={id}
      checked={!!checked}
      onCheckedChange={onCheckedChange}
      className="relative h-6 w-11 rounded-full bg-[var(--border)] transition-colors data-[state=checked]:bg-[var(--accent)]"
    >
      <SwitchPrimitive.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[22px]" />
    </SwitchPrimitive.Root>
  )
}

export const Tabs = TabsPrimitive.Root
export const TabsList = ({ className, ...props }) => (
  <TabsPrimitive.List className={cn('inline-flex gap-1 rounded-xl bg-[var(--surface-2)] p-1', className)} {...props} />
)
export const TabsTrigger = ({ className, ...props }) => (
  <TabsPrimitive.Trigger className={cn('rounded-lg px-3 py-1.5 text-sm font-semibold text-[var(--muted)] data-[state=active]:bg-[var(--surface)] data-[state=active]:text-[var(--text)] data-[state=active]:shadow', className)} {...props} />
)
export const TabsContent = ({ className, ...props }) => (
  <TabsPrimitive.Content className={cn('mt-4', className)} {...props} />
)

export function Tooltip({ content, children }) {
  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content sideOffset={6} className="card z-50 max-w-xs px-3 py-2 text-xs shadow-lg">
            {content}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}

export function Badge({ children, tone = 'accent', className }) {
  return <span className={cn('badge', tone === 'growth' ? 'badge-growth' : 'badge-accent', className)}>{children}</span>
}

export function Separator({ className }) {
  return <SeparatorPrimitive.Root className={cn('h-px w-full bg-[var(--border)]', className)} />
}

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-lg bg-[var(--surface-2)]', className)} />
}

export function Field({ label, hint, children, className, moneyValue }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 flex items-center justify-between gap-2 text-sm font-semibold">
        <span>{label}</span>
        {hint && <span className="text-xs font-normal text-[var(--muted)]">{hint}</span>}
      </span>
      {children}
      {moneyValue !== undefined && <AmountWords value={moneyValue} />}
    </label>
  )
}
