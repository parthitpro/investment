const KEY = 'wealthpath:v1'

export function defaultPlan() {
  return {
    id: 'main',
    name: 'My plan',
    mode: 'forward',
    years: 15,
    monthly: 10000,
    oneTime: 0,
    stepUpPct: 10,
    stepUpAmount: 0,
    overrides: {},
    annualReturn: 12,
    returnOverrides: {},
    inflation: 6,
    goalTarget: 10000000,
    scenarios: [8, 12, 15],
    dob: '2000-04-17',
  }
}

export function defaultState() {
  return { plan: defaultPlan(), savedPlans: [], theme: 'light', zen: false, absolute: false, onboarded: false }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultState()
    const parsed = JSON.parse(raw)
    return {
      ...defaultState(),
      ...parsed,
      plan: { ...defaultPlan(), ...(parsed.plan || {}) },
      savedPlans: Array.isArray(parsed.savedPlans)
        ? parsed.savedPlans.map((p) => ({ ...defaultPlan(), ...p }))
        : [],
    }
  } catch {
    return defaultState()
  }
}

export function saveState(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage unavailable */ }
}
