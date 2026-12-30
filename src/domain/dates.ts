import type { DateStr } from './types.ts'

const toUtc = (date: DateStr) => new Date(`${date}T00:00:00Z`)

export const addDays = (date: DateStr, n: number): DateStr => {
  const d = toUtc(date)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 0 = Sunday ... 6 = Saturday */
export const weekday = (date: DateStr) => toUtc(date).getUTCDay()

export const weekStart = (date: DateStr, startDay = 6): DateStr =>
  addDays(date, -((weekday(date) - startDay + 7) % 7))

/** The day a moment belongs to: wall-clock time before the rollover counts as yesterday. */
export function logicalDate(now: Date, timeZone = 'Africa/Cairo', rollover = '03:00'): DateStr {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(now).map((p) => [p.type, p.value]),
  )
  const date = `${parts.year}-${parts.month}-${parts.day}`
  return `${parts.hour}:${parts.minute}` < rollover.slice(0, 5) ? addDays(date, -1) : date
}
