import { addDays, weekday, weekStart } from './dates.ts'
import type { DateStr, GymWeek } from './types.ts'

const ANCHOR = '2027-01-02' // a Saturday; this week is pattern A

export function patternFor(week: DateStr, overrides: GymWeek[]): 'A' | 'B' {
  const override = overrides.find((w) => w.weekStart === week)
  if (override) return override.pattern
  const weeks = Math.round((Date.parse(week) - Date.parse(ANCHOR)) / (7 * 86_400_000))
  return Math.abs(weeks) % 2 === 0 ? 'A' : 'B'
}

export interface GymPlan {
  done: number
  target: number
  suggested: DateStr[]
  /** every remaining day is needed to reach the target */
  tight: boolean
}

export function gymPlan(input: {
  today: DateStr; sessions: DateStr[]; patternDays: number[]; target?: number; startDay?: number
}): GymPlan {
  const { today, patternDays, target = 3 } = input
  const start = weekStart(today, input.startDay ?? 6)
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const done = week.filter((d) => input.sessions.includes(d))
  const need = Math.max(0, target - done.length)
  const open = week.filter((d) => d >= today && !done.includes(d))
  const result = { done: done.length, target, tight: need > 0 && open.length <= need }
  if (!need) return { ...result, suggested: [] }

  const planned = week.filter((d) => patternDays.includes(weekday(d)))
  const onPlan = done.every((d) => planned.includes(d)) && planned.every((d) => d >= today || done.includes(d))
  const remaining = planned.filter((d) => open.includes(d))
  if (onPlan && remaining.length >= need) return { ...result, suggested: remaining.slice(0, need) }

  // re-plan with a rest day between sessions, if the week still has room for it
  const spaced: DateStr[] = []
  for (const day of open) {
    const tooClose = [...done, ...spaced].some((d) => d === addDays(day, -1) || d === addDays(day, 1))
    if (!tooClose && spaced.length < need) spaced.push(day)
  }
  return { ...result, suggested: spaced.length === need ? spaced : open.slice(0, need) }
}
