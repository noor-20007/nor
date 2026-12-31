import { addDays, weekday } from './dates.ts'
import type { HabitResult } from './scoring.ts'
import type { DateStr, HabitLog } from './types.ts'

export interface ProgressDay { date: DateStr; score: number | null; excused: boolean; habits: HabitResult[]; logged: boolean }

export function yearDates(year: number): DateStr[] {
  const dates: DateStr[] = []
  for (let d = `${year}-01-01`; d.startsWith(`${year}-`); d = addDays(d, 1)) dates.push(d)
  return dates
}

/** Days left in the year, counting today; the whole year before it starts. */
export function daysLeft(year: number, today: DateStr) {
  const all = yearDates(year)
  return all.filter((d) => d >= today).length
}

/** Week columns (Saturday first) padded with nulls so every column has seven cells. */
export function weekColumns(dates: DateStr[], startDay = 6): (DateStr | null)[][] {
  const lead = (weekday(dates[0]) - startDay + 7) % 7
  const cells: (DateStr | null)[] = [...Array(lead).fill(null), ...dates]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

/** 0 = nothing, 1-4 = darker for more. `steps` are the lower bounds of levels 2, 3 and 4. */
export function heatLevel(value: number | null | undefined, steps: [number, number, number]) {
  if (value === null || value === undefined) return 0
  return 1 + steps.filter((s) => value >= s).length
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

/** Average daily score of each month; days that were not logged are left out. */
export function monthlyAverages(days: ProgressDay[]) {
  return Array.from({ length: 12 }, (_, m) =>
    mean(days.filter((d) => Number(d.date.slice(5, 7)) === m + 1 && d.score !== null).map((d) => d.score!)))
}

/**
 * Per habit, over logged days: the average score where the habit counts,
 * or for tracked-only habits the share of days with something logged.
 */
export function habitRates(days: ProgressDay[]) {
  const rates = new Map<string, { name: string; order: number; values: number[] }>()
  for (const day of days.filter((d) => d.logged)) {
    for (const { habit, version, applies, score } of day.habits) {
      if (habit.key === 'gym' || (version.weight > 0 && !applies)) continue
      if (habit.kind === 'study' && score === null) continue
      const entry = rates.get(habit.id) ?? { name: habit.name, order: habit.sortOrder, values: [] }
      entry.values.push(version.weight > 0 ? Math.min(100, score ?? 0) : score === null ? 0 : 100)
      rates.set(habit.id, entry)
    }
  }
  return [...rates.values()].sort((a, b) => a.order - b.order)
    .map((r) => ({ name: r.name, rate: mean(r.values)! }))
}

/** The dates on which each khatma was completed. */
export function khatmaDates(logs: HabitLog[], pagesPerJuz = 20): DateStr[] {
  const done: DateStr[] = []
  let total = 0
  for (const log of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    total += log.value.pages ?? 0
    while (total >= pagesPerJuz * 30 * (done.length + 1)) done.push(log.date)
  }
  return done
}
