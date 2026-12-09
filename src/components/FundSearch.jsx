import React, { useEffect, useState } from 'react'
import { Search, Plus, Loader2 } from 'lucide-react'
import { Input, Button, Badge } from './ui/index.jsx'
import { searchFunds } from '../lib/mfApi.js'

export default function FundSearch({ onAdd, disabled }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); setError(''); return }
    let cancelled = false
    setLoading(true)
    const timer = setTimeout(async () => {
      try {
        const list = await searchFunds(query)
        if (!cancelled) { setResults(list.slice(0, 12)); setError('') }
      } catch (err) {
        if (!cancelled) { setError(err.message || 'Search failed'); setResults([]) }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 300)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [query])

  return (
    <div>
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
        <Input className="pl-9" placeholder="Search mutual funds (e.g. SBI, HDFC, Axis)" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {loading && <div className="mt-2 flex items-center gap-2 text-xs text-[var(--muted)]"><Loader2 size={14} className="animate-spin" /> Searching…</div>}
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
      {results.length > 0 && (
        <div className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-xl border border-[var(--border)] p-1">
          {results.map((fund) => {
            const direct = /direct/i.test(fund.schemeName)
            return (
              <div key={fund.schemeCode} className="flex items-center justify-between gap-2 rounded-lg p-2 hover:bg-[var(--surface-2)]">
                <div className="min-w-0">
                  <div className="truncate text-sm">{fund.schemeName}</div>
                  <div className="mt-1 flex gap-1">
                    <Badge tone={direct ? 'growth' : 'accent'}>{direct ? 'Direct' : 'Regular'}</Badge>
                    <Badge>{fund.schemeCode}</Badge>
                  </div>
                </div>
                <Button disabled={disabled} onClick={() => { onAdd(fund); setQuery(''); setResults([]) }}><Plus size={14} /> Add</Button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
