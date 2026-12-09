const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

export function rupees(n, { compact = false } = {}) {
  const v = Number.isFinite(n) ? Math.round(n) : 0
  if (compact) {
    const abs = Math.abs(v)
    if (abs >= 1e7) { const n = v / 1e7; return `₹${Number.isInteger(n) ? n : n.toFixed(2)} Cr` }
    if (abs >= 1e5) { const n = v / 1e5; return `₹${Number.isInteger(n) ? n : n.toFixed(2)} L` }
    if (abs >= 1e3) return `₹${(v / 1e3).toFixed(1)}K`
  }
  return `₹${nf.format(v)}`
}

export function number(n) {
  return nf.format(Number.isFinite(n) ? Math.round(n) : 0)
}

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

export function numberToWords(value) {
  let n = Math.max(0, Math.floor(Number(value) || 0))
  if (n === 0) return 'zero'
  let out = ''
  const crore = Math.floor(n / 1e7); n %= 1e7
  const lakh = Math.floor(n / 1e5); n %= 1e5
  const thousand = Math.floor(n / 1e3); n %= 1e3
  const hundred = Math.floor(n / 100); n %= 100
  if (crore) out += `${numberToWords(crore)} crore `
  if (lakh) out += `${numberToWords(lakh)} lakh `
  if (thousand) out += `${numberToWords(thousand)} thousand `
  if (hundred) out += `${ONES[hundred]} hundred `
  if (n) out += n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? '-' + ONES[n % 10] : ''}`
  return out.trim().replace(/\s+/g, ' ')
}

export function pct(n, digits = 1) {
  return `${Number.isFinite(n) ? n.toFixed(digits) : '0'}%`
}

export function signed(n, digits = 1) {
  return `${n >= 0 ? '+' : ''}${pct(n, digits)}`
}

export function parseDDMMYYYY(s) {
  if (!s || typeof s !== 'string') return null
  const parts = s.split('-').map(Number)
  if (parts.length !== 3) return null
  const [d, m, y] = parts
  if (!d || !m || !y) return null
  return new Date(y, m - 1, d)
}

export function toISO(date) {
  if (!date) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function fromISO(iso) {
  if (!iso) return null
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

export function addMonthsISO(iso, count) {
  const date = fromISO(iso)
  if (!date) return ''
  const targetMonth = date.getMonth() + count
  const lastDay = new Date(date.getFullYear(), targetMonth + 1, 0).getDate()
  return toISO(new Date(date.getFullYear(), targetMonth, Math.min(date.getDate(), lastDay)))
}

export function toDDMMYYYY(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}-${m}-${y}`
}

export function diffMonths(startISO, endISO) {
  const a = fromISO(startISO)
  const b = fromISO(endISO)
  if (!a || !b) return 0
  return Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()))
}

export function ageParts(dobISO, now = new Date()) {
  const dob = fromISO(dobISO)
  if (!dob) return { years: 0, months: 0 }
  let years = now.getFullYear() - dob.getFullYear()
  let months = now.getMonth() - dob.getMonth()
  if (now.getDate() < dob.getDate()) months -= 1
  if (months < 0) { years -= 1; months += 12 }
  return { years: Math.max(0, years), months: Math.max(0, months) }
}

export function ageText(dobISO, now = new Date()) {
  const { years, months } = ageParts(dobISO, now)
  return `${years}y ${months}m`
}

export function ageAt(dobISO, yearsFromNow, now = new Date()) {
  return ageParts(dobISO, new Date(now.getFullYear() + yearsFromNow, now.getMonth(), now.getDate())).years
}
