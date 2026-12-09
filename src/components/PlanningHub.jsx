import React from 'react'
import GoalsPanel from './GoalsPanel.jsx'
import RebalancingTracker from './RebalancingTracker.jsx'
import SafetyTax from './SafetyTax.jsx'
import FundWatch from './FundWatch.jsx'

export default function PlanningHub({ plan, result, monthly }) {
  return (
    <div className="space-y-4">
      <GoalsPanel plan={plan} monthly={monthly} />
      <RebalancingTracker />
      <SafetyTax result={result} plan={plan} />
      <FundWatch />
    </div>
  )
}
