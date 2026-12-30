import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan'
import type { DateStr } from './types.ts'

const CAIRO = new Coordinates(30.0444, 31.2357)

/** Fajr and sunrise in Cairo as 'HH:MM'; daylight saving comes from the time zone database. */
export function morningTimes(date: DateStr, timeZone = 'Africa/Cairo') {
  const [y, m, d] = date.split('-').map(Number)
  const times = new PrayerTimes(CAIRO, new Date(y, m - 1, d, 12), CalculationMethod.Egyptian())
  const format = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return { fajr: format.format(times.fajr), sunrise: format.format(times.sunrise) }
}
