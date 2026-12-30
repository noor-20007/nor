import type { DateStr, Goal, HabitKind, HabitLog, Milestone } from './types.ts'

const clamp = (n: number) => Math.min(100, Math.max(0, n))
const days = (from: DateStr, to: DateStr) => (Date.parse(to) - Date.parse(from)) / 86_400_000

/** Goals run from 1 January of their deadline year. */
export const goalStart = (goal: Goal): DateStr => `${goal.deadline.slice(0, 4)}-01-01`

export const timeElapsed = (goal: Goal, today: DateStr) =>
  clamp((days(goalStart(goal), today) / Math.max(1, days(goalStart(goal), goal.deadline))) * 100)

export interface LinkedHabit { kind: HabitKind; logs: HabitLog[] }

/** Percent done, or null while the goal still lacks a number. */
export function goalPercent(
  goal: Goal, milestones: Milestone[], today: DateStr, habit?: LinkedHabit, pagesPerJuz = 20,
): number | null {
  const { startValue, currentValue, targetValue } = goal
  switch (goal.type) {
    case 'milestones': {
      const own = milestones.filter((m) => m.goalId === goal.id)
      const total = own.reduce((a, m) => a + m.weight, 0)
      return total ? (own.filter((m) => m.doneAt).reduce((a, m) => a + m.weight, 0) / total) * 100 : null
    }
    case 'count':
      return targetValue ? clamp(((currentValue ?? 0) / targetValue) * 100) : null
    case 'number': {
      if (targetValue === null || currentValue === null) return null
      const start = startValue ?? 0
      return targetValue === start ? null : clamp(((currentValue - start) / (targetValue - start)) * 100)
    }
    case 'habit': {
      if (!targetValue || !habit) return null
      const from = goalStart(goal)
      const logs = habit.logs.filter((l) => l.date >= from && l.date <= goal.deadline && l.date <= today)
      const sum = (f: (l: HabitLog) => number) => logs.reduce((a, l) => a + f(l), 0)
      // quran: target is khatmas. problems and books: a total. the rest: times per week.
      if (habit.kind === 'quran') {
        return clamp((sum((l) => l.value.pages ?? 0) / (targetValue * pagesPerJuz * 30)) * 100)
      }
      if (habit.kind === 'count') return clamp((sum((l) => l.value.count ?? 0) / targetValue) * 100)
      if (habit.kind === 'reading') return clamp((sum((l) => l.value.books ?? 0) / targetValue) * 100)
      const times = sum((l) =>
        habit.kind === 'skincare'
          ? (Number(!!l.value.morning) + Number(!!l.value.evening)) / 2
          : Number(!!l.value.done))
      return clamp((times / (targetValue * ((days(from, goal.deadline) + 1) / 7))) * 100)
    }
  }
}

export function goalStatus(percent: number, elapsed: number): 'ahead' | 'on_track' | 'behind' {
  if (percent - elapsed > 5) return 'ahead'
  return elapsed - percent > 5 ? 'behind' : 'on_track'
}
