import { describe, expect, it } from 'vitest'
import { formatCompactINR } from './currency'

describe('formatCompactINR', () => {
  it('shows raw rupees under a thousand', () => {
    expect(formatCompactINR(0)).toBe('₹0')
    expect(formatCompactINR(999)).toBe('₹999')
  })

  it('shows thousands as K, dropping a trailing .0', () => {
    expect(formatCompactINR(1_000)).toBe('₹1 K')
    expect(formatCompactINR(50_000)).toBe('₹50 K')
    expect(formatCompactINR(99_999)).toBe('₹100 K')
  })

  it('shows lakhs as L once the amount reaches 1,00,000', () => {
    expect(formatCompactINR(100_000)).toBe('₹1 L')
    expect(formatCompactINR(250_000)).toBe('₹2.5 L')
    expect(formatCompactINR(1_250_000)).toBe('₹12.5 L')
  })

  it('shows crores as Cr with 2 decimals once the amount reaches 1,00,00,000', () => {
    expect(formatCompactINR(10_000_000)).toBe('₹1.00 Cr')
    expect(formatCompactINR(25_000_000)).toBe('₹2.50 Cr')
  })

  it('rounds to one decimal place for lakhs', () => {
    expect(formatCompactINR(1_234_567)).toBe('₹12.3 L')
  })
})
