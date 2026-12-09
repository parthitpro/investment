// Saved research — see FUND_RESEARCH.md for method and full metrics.
// Risk-adjusted screen: 5y CAGR − 0.35×|maxDD| − 0.20×volatility.
export const BETTER_FUNDS = [
  { schemeCode: 120403, schemeName: 'Invesco India Mid Cap Fund - Direct Plan - Growth', category: 'Large & Mid Cap', why: 'CAGR 20.8% vs 18.5% · lower drawdown', score: 10.15, cagr: 20.83, dd: -20.07 },
  { schemeCode: 118989, schemeName: 'HDFC Mid Cap Fund - Direct Plan - Growth Option', category: 'Large & Mid Cap', why: 'CAGR 19.5% · drawdown -16.8%', score: 9.83, cagr: 19.45, dd: -16.76 },
  { schemeCode: 151379, schemeName: 'ITI Flexi Cap Fund - Direct Plan - Growth Option', category: 'Flexi Cap', why: 'CAGR 24.0% vs 12.6% · lower drawdown', score: 12.32, cagr: 24.01, dd: -21.44 },
  { schemeCode: 118955, schemeName: 'HDFC Flexi Cap Fund - Direct Plan - Growth Option', category: 'Flexi Cap', why: 'CAGR 18.8% · drawdown -13.3%', score: 11.21, cagr: 18.81, dd: -13.32 },
  { schemeCode: 152082, schemeName: 'HDFC Pharma and Healthcare Fund - Direct Plan - Growth Option', category: 'Healthcare', why: 'CAGR 32.2% vs 20.9% · lower drawdown', score: 23.93, cagr: 32.24, dd: -14.91 },
  { schemeCode: 152214, schemeName: 'Kotak Healthcare Fund - Direct Plan - Growth Option', category: 'Healthcare', why: 'CAGR 24.4% · drawdown -18.1%', score: 15.83, cagr: 24.39, dd: -18.05 },
  { schemeCode: 120621, schemeName: 'ICICI Prudential Infrastructure Fund - Direct Plan - Growth', category: 'Power & Infra', why: 'Score 9.3 vs your 4.9 · lower drawdown', score: 9.34, cagr: 20.71, dd: -19.11 },
  { schemeCode: 119364, schemeName: 'Bank of India Manufacturing & Infrastructure Fund - Direct Plan - Growth', category: 'Power & Infra', why: 'CAGR 21.1% · score 8.3', score: 8.33, cagr: 21.10, dd: -24.19 },
  { schemeCode: 146196, schemeName: 'Edelweiss Small Cap Fund - Direct Plan - Growth', category: 'Small Cap', why: 'New category · CAGR 16.2%, drawdown -22.9%', score: 4.45, cagr: 16.15, dd: -22.86 },
  { schemeCode: 120828, schemeName: 'Quant Small Cap Fund - Direct Plan - Growth Option', category: 'Small Cap', why: 'New category · CAGR 18.0%', score: 3.98, cagr: 17.97, dd: -25.17 },
  { schemeCode: 118942, schemeName: 'HDFC Ultra Short to Short Term Fund - Direct Plan - Growth Option', category: 'Debt', why: 'Stability sleeve · CAGR 6.8%, near-zero drawdown', score: 6.42, cagr: 6.76, dd: -0.35 },
  { schemeCode: 118840, schemeName: 'Mirae Asset Ultra Short to Short Term Fund - Direct Plan - Growth', category: 'Debt', why: 'Stability sleeve · CAGR 6.7%', score: 6.35, cagr: 6.68, dd: -0.34 },
]

export const BENCHMARKS = [
  { name: 'MOSL Large & Midcap', category: 'Large & Mid Cap', score: 5.36, cagr: 18.54, dd: -26.06 },
  { name: 'Parag Parikh Flexi Cap', category: 'Flexi Cap', score: 3.38, cagr: 12.59, dd: -17.57 },
  { name: 'SBI Healthcare', category: 'Healthcare', score: 11.11, cagr: 20.93, dd: -17.42 },
  { name: 'Nippon Power & Infra', category: 'Power & Infra', score: 4.94, cagr: 19.56, dd: -25.56 },
]
