import { describe, expect, it } from 'vitest'
import { toneFor } from './avatarColor'

describe('toneFor', () => {
  const VALID_TONES = ['primary', 'secondary', 'success', 'warning', 'info']

  it('is deterministic for the same id', () => {
    expect(toneFor('rep-7')).toBe(toneFor('rep-7'))
  })

  it('returns one of the five MUI palette tones', () => {
    expect(VALID_TONES).toContain(toneFor('rep-1'))
  })

  it('varies across different ids', () => {
    const ids = Array.from({ length: 20 }, (_, i) => `rep-${i + 1}`)
    const tones = new Set(ids.map(toneFor))
    expect(tones.size).toBeGreaterThan(1)
  })
})
