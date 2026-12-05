const LAKH = 100_000
const CRORE = 10_000_000

// One decimal place, dropping a trailing ".0" (e.g. 50 not 50.0, but 2.5 stays).
function round1(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

// Indian Lakh/Crore compact notation — matches SPEC.md's own "₹50k-1cr"
// phrasing and the en-IN digit grouping already used for full amounts.
// Crore always shows 2 decimals (e.g. "₹1.00 Cr") since round numbers are
// common at that scale and a bare "₹1 Cr" reads ambiguously with the others.
export function formatCompactINR(amount: number): string {
  if (amount >= CRORE) return `₹${(amount / CRORE).toFixed(2)} Cr`
  if (amount >= LAKH) return `₹${round1(amount / LAKH)} L`
  if (amount >= 1000) return `₹${round1(amount / 1000)} K`
  return `₹${amount}`
}
