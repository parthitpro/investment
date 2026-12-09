import React from 'react'
import { Moon, Sun, Plus, Sparkles } from 'lucide-react'
import { Button, Tooltip } from './ui/index.jsx'
import { ageText } from '../lib/format.js'

export default function Header({ plan, name, theme, onToggleTheme, onNewPlan }) {
  return (
    <header className="sticky-summary border-b border-[var(--border)] bg-[var(--surface)]/85 px-4 py-3 backdrop-blur-lg">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent)] to-[var(--growth)] text-white shadow">
            <Sparkles size={18} />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight">WealthPath</div>
            <div className="text-xs text-[var(--muted)]">{name ? `Hi ${name} — your money, made clear` : 'Your money, made clear'}</div>
          </div>
          <span className="badge badge-accent ml-2">Age {ageText(plan.dob)}</span>
        </div>
        <div className="no-print flex items-center gap-2">
          <Tooltip content={theme === 'dark' ? 'Switch to light' : 'Switch to dark'}>
            <Button onClick={onToggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </Button>
          </Tooltip>
          <Button onClick={onNewPlan}><Plus size={16} /><span className="hidden sm:inline">New plan</span></Button>
        </div>
      </div>
    </header>
  )
}
