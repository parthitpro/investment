// Indian equity LTCG: 12.5% on gains above ₹1,25,000 in a financial year (simplified single-year view).
export function postTax({ final, invested, exemption = 125000, rate = 12.5 }) {
  const gain = Math.max(0, final - invested)
  const taxable = Math.max(0, gain - exemption)
  const tax = taxable * rate / 100
  return { gain, taxable, tax, postTax: final - tax }
}
