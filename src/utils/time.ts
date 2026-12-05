const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

function startOfDay(ms: number): number {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

// "3h ago", "2d ago", etc. — used for the Last Activity column.
export function relativeTime(iso: string, now: number = Date.now()): string {
  const diffMs = Math.max(0, now - new Date(iso).getTime())

  if (diffMs < MINUTE) return 'just now'
  if (diffMs < HOUR) return `${Math.floor(diffMs / MINUTE)}m ago`
  if (diffMs < DAY) return `${Math.floor(diffMs / HOUR)}h ago`
  if (diffMs < 30 * DAY) return `${Math.floor(diffMs / DAY)}d ago`
  if (diffMs < 365 * DAY) return `${Math.floor(diffMs / (30 * DAY))} mo ago`
  return `${Math.floor(diffMs / (365 * DAY))} y ago`
}

// "Today" / "Yesterday" / "Nov 12, 2026" — used to group a feed by day.
export function dayLabel(iso: string, now: number = Date.now()): string {
  const dayStart = startOfDay(new Date(iso).getTime())
  const todayStart = startOfDay(now)
  if (dayStart === todayStart) return 'Today'
  if (dayStart === todayStart - DAY) return 'Yesterday'
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

// "3 Jan 2026" — day-first so it's never ambiguous with a slash format.
export function formatDate(iso: string): string {
  return DATE_FORMAT.format(new Date(iso))
}
