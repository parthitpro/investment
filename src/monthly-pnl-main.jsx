// Add-on entry point — opened at /monthly-pnl.html. Does not touch the main app.
import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeft, Moon, Sun } from 'lucide-react'
import MonthlyPnl from './components/MonthlyPnl.jsx'
import { loadState, saveState } from './lib/storage.js'
import './index.css'

function AddonApp() {
  const [dark, setDark] = useState(() => {
    try { return loadState().theme === 'dark' } catch { return false }
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try {
      const state = loadState()
      saveState({ ...state, theme: dark ? 'dark' : 'light' })
    } catch { /* ignore */ }
  }, [dark])

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-base font-extrabold tracking-tight">WealthPath <span className="text-[var(--muted)]">/ add-on</span></span>
            <span className="hidden text-xs text-[var(--muted)] sm:inline">MF month-by-month P&amp;L</span>
          </div>
          <div className="flex items-center gap-2">
            <a href="/?tab=transactions" className="btn h-8">
              <ArrowLeft size={13} /> Back to MF analysis
            </a>
            <button className="btn h-8" onClick={() => setDark((d) => !d)} aria-label="Toggle theme">
              {dark ? <Sun size={13} /> : <Moon size={13} />}
              <span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-4">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Your funds, month by month</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">A profit/loss table and charts built from your real buys — additive, separate from the main app.</p>
        </div>
        <MonthlyPnl />
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 text-center text-xs text-[var(--muted)]">
        Add-on page · reuses your WealthPath transactions and NAV data · Educational estimates only · Not financial advice
      </footer>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AddonApp />
  </React.StrictMode>,
)
