import React, { useEffect, useState } from 'react'
import NumberFlow from '@number-flow/react'
import { rupees } from '../lib/format.js'

function compactParts(value) {
  const abs = Math.abs(value)
  if (abs >= 1e7) return { value: value / 1e7, suffix: ' Cr', digits: 2 }
  if (abs >= 1e5) return { value: value / 1e5, suffix: ' L', digits: 2 }
  if (abs >= 1e3) return { value: value / 1e3, suffix: 'K', digits: 1 }
  return { value, suffix: '', digits: 0 }
}

export default function AnimatedNumber({ value, prefix = '₹', compact = false, className = '' }) {
  const numeric = Math.round(Number(value) || 0)
  const [display, setDisplay] = useState(numeric)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setDisplay(numeric), 180)
    return () => clearTimeout(timer)
  }, [numeric])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onChange = (event) => setReduced(event.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  if (reduced) {
    return <span data-money className={`money ${className}`}>{prefix}{rupees(numeric, { compact }).replace('₹', '')}</span>
  }

  if (compact) {
    const parts = compactParts(display)
    return (
      <span data-money className={`money ${className}`}>
        {prefix}
        <NumberFlow value={Number(parts.value.toFixed(parts.digits))} locales="en-IN" format={{ maximumFractionDigits: parts.digits }} />
        {parts.suffix}
      </span>
    )
  }

  return (
    <span data-money className={`money ${className}`}>
      {prefix}<NumberFlow value={display} locales="en-IN" format={{ maximumFractionDigits: 0 }} />
    </span>
  )
}
