import { addDays, weekday, weekStart } from './dates.ts'
import {
  MEALS, PRAYERS,
  type DateStr, type Habit, type HabitConfig, type HabitKind, type HabitVersion, type LogValue,
} from './types.ts'

const toMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}
const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const ratio = (done: number, target: number) => Math.min(100, (done / target) * 100)

export const round1 = (n: number) => Math.round(n * 10) / 10

export function wakeScore(time: string, target = '07:00'): number {
  const diff = toMinutes(time) - toMinutes(target)
  if (diff <= -15) return 110
  if (diff <= 5) return 100
  return Math.max(0, 100 - 15 * Math.ceil(diff / 15))
}

export interface ScoreContext {
  date: DateStr
  /** true once the day is over: unlogged habits then count as 0 */
  closed: boolean
  studyTargetHours?: number
}

/** null means nothing was logged for this habit. */
export function habitScore(
  kind: HabitKind, config: HabitConfig, value: LogValue | undefined, ctx: ScoreContext,
): number | null {
  if (!value) return null
  switch (kind) {
    case 'wake': {
      if (!value.time) return null
      const target = config.weekdayTargets?.[weekday(ctx.date)] || config.target
      return wakeScore(value.time, target)
    }
    case 'prayers': {
      const states = PRAYERS.map((p) => value.prayers?.[p])
      const logged = states.filter((s) => s !== undefined)
      if (!logged.length) return null
      const points = { on_time: 100, late: 60, missed: 0 }
      const sum = logged.reduce((a, s) => a + points[s], 0)
      // while the day is open, prayers not logged yet are "remaining", not missed
      return sum / (ctx.closed ? PRAYERS.length : logged.length)
    }
    case 'sunnah': {
      const items = config.items ?? []
      const total = items.reduce((a, i) => a + i.rakahs, 0)
      if (!value.items?.length || !total) return null
      const done = items.filter((i) => value.items!.includes(i.id)).reduce((a, i) => a + i.rakahs, 0)
      return ratio(done, total)
    }
    case 'quran':
      return value.pages === undefined ? null : ratio(value.pages, config.targetPages || 20)
    case 'work':
      return value.hours === undefined ? null : ratio(value.hours, config.targetHours || 8)
    case 'study':
      return value.hours === undefined || !ctx.studyTargetHours
        ? null : ratio(value.hours, ctx.studyTargetHours)
    case 'meals': {
      const points = { healthy: 100, okay: 50, unhealthy: 0 }
      const rated = MEALS.map((m) => value.meals?.[m]).filter((r) => r !== undefined)
      return rated.length ? average(rated.map((r) => points[r])) : null
    }
    case 'check':
      return value.done ? 100 : null
    case 'count':
      return value.count ? 100 : null
    case 'reading':
      return value.pages || value.books ? 100 : null
    case 'skincare':
      return value.morning || value.evening ? (Number(!!value.morning) + Number(!!value.evening)) * 50 : null
  }
}

/** The settings of a habit that were in force on a date. */
export function versionFor(versions: HabitVersion[], habitId: string, date: DateStr) {
  const own = versions
    .filter((v) => v.habitId === habitId)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
  return own.findLast((v) => v.effectiveFrom <= date) ?? own[0]
}

export interface DayInput extends ScoreContext {
  habits: Habit[]
  versions: HabitVersion[]
  logs: Record<string, LogValue | undefined> // by habit id
  excused?: boolean
  dayOff?: boolean
}

export interface HabitResult {
  habit: Habit
  version: HabitVersion
  applies: boolean // counts towards today's score
  score: number | null
}

export interface DayResult {
  score: number | null
  logged: boolean
  habits: HabitResult[] // active habits, in display order
}

export function scoreDay(input: DayInput): DayResult {
  const { date, closed, excused, dayOff, logs } = input
  const habits = [...input.habits]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .flatMap((habit): HabitResult[] => {
      const version = versionFor(input.versions, habit.id, date)
      if (!version?.active) return []
      const { kind } = habit
      const excusedOut = !!excused &&
        (kind === 'prayers' || kind === 'sunnah' || (kind === 'quran' && !version.config.countsWhenExcused))
      const applies =
        version.weight > 0 &&
        habit.key !== 'gym' &&
        !excusedOut &&
        version.schedule.days.includes(weekday(date)) &&
        !(kind === 'work' && dayOff) &&
        !(kind === 'study' && !input.studyTargetHours)
      return [{ habit, version, applies, score: habitScore(kind, version.config, logs[habit.id], input) }]
    })

  // a gym session alone does not make this a logged day: gym is weekly only
  const gym = input.habits.find((h) => h.key === 'gym')?.id
  const logged = Object.entries(logs).some(([id, v]) => v !== undefined && id !== gym)
  // closed and empty = "not logged"; open days only average what has been logged so far
  const counted = habits.filter((h) => h.applies && (closed ? logged : h.score !== null))
  const weights = counted.reduce((a, h) => a + h.version.weight, 0)
  const sum = counted.reduce((a, h) => a + (h.score ?? 0) * h.version.weight, 0)
  return { score: weights ? Math.min(100, sum / weights) : null, logged, habits }
}

export const gymScore = (sessionDates: DateStr[], target = 3) =>
  ratio(new Set(sessionDates).size, target)

/** Days that were not logged (null) are left out of the average. */
export function weeklyScore(daily: (number | null)[], gym: number): number | null {
  const scored = daily.filter((d) => d !== null)
  return scored.length ? 0.8 * average(scored) + 0.2 * gym : null
}

export interface StreakDay { date: DateStr; score: number | null; excused?: boolean }

/**
 * Days at 70+ in a row, ending today. One weak or unlogged day per week is forgiven,
 * excused days are skipped, and today cannot break the streak while it is still open.
 * `days` must hold every date from the first tracked day; a gap ends the streak.
 */
export function streak(days: StreakDay[], today: DateStr, threshold = 70, startDay = 6): number {
  const byDate = new Map(days.map((d) => [d.date, d]))
  const forgiven = new Set<DateStr>()
  let count = 0
  for (let date = today; byDate.has(date); date = addDays(date, -1)) {
    const day = byDate.get(date)!
    if (day.score !== null && day.score >= threshold) count++
    else if (day.excused || date === today) continue
    else {
      const week = weekStart(date, startDay)
      if (forgiven.has(week)) break
      forgiven.add(week)
    }
  }
  return count
}

/** Khatma and juz position from the total pages ever read. */
export function khatmaProgress(totalPages: number, pagesPerJuz = 20) {
  const perKhatma = pagesPerJuz * 30
  const inCurrent = totalPages % perKhatma
  return {
    completed: Math.floor(totalPages / perKhatma),
    juz: Math.floor(inCurrent / pagesPerJuz) + 1,
    percent: (inCurrent / perKhatma) * 100,
  }
}
