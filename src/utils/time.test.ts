import { describe, expect, it } from 'vitest'
import { dayLabel, formatDate, relativeTime } from './time'

const NOW = new Date('2026-12-04T12:00:00.000Z').getTime()

function minutesAgo(n: number): string {
  return new Date(NOW - n * 60 * 1000).toISOString()
}

describe('relativeTime', () => {
  it('shows "just now" for under a minute', () => {
    expect(relativeTime(minutesAgo(0), NOW)).toBe('just now')
  })

  it('shows minutes under an hour', () => {
    expect(relativeTime(minutesAgo(5), NOW)).toBe('5m ago')
  })

  it('shows hours under a day', () => {
    expect(relativeTime(minutesAgo(3 * 60), NOW)).toBe('3h ago')
  })

  it('shows days under a month', () => {
    expect(relativeTime(minutesAgo(5 * 24 * 60), NOW)).toBe('5d ago')
  })

  it('shows months under a year, with a space before the unit', () => {
    expect(relativeTime(minutesAgo(90 * 24 * 60), NOW)).toBe('3 mo ago')
  })

  it('shows years beyond a year, with a space before the unit', () => {
    expect(relativeTime(minutesAgo(400 * 24 * 60), NOW)).toBe('1 y ago')
  })

  it('clamps future timestamps to "just now" instead of going negative', () => {
    const future = new Date(NOW + 60 * 60 * 1000).toISOString()
    expect(relativeTime(future, NOW)).toBe('just now')
  })
})

describe('dayLabel', () => {
  it('labels same calendar day as "Today"', () => {
    expect(dayLabel(minutesAgo(5), NOW)).toBe('Today')
  })

  it('labels the previous calendar day as "Yesterday"', () => {
    expect(dayLabel(minutesAgo(20 * 60), NOW)).toBe('Yesterday')
  })

  it('falls back to a formatted date for anything older', () => {
    expect(dayLabel(minutesAgo(10 * 24 * 60), NOW)).toBe('Nov 24, 2026')
  })
})

describe('formatDate', () => {
  it('formats day-first so it is never ambiguous with a slash format', () => {
    expect(formatDate('2026-01-03T00:00:00.000Z')).toBe('3 Jan 2026')
  })
})
