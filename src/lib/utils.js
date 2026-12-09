import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n))
}

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}
