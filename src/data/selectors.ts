import { addDays } from '../domain/dates.ts'
import { gymPlan, patternFor, type GymPlan } from '../domain/gym.ts'
import { gymScore, scoreDay, streak, versionFor, weeklyScore } from '../domain/scoring.ts'
import { studyHours, studyTarget } from '../domain/study.ts'
import type { LogValue } from '../domain/types.ts'
import { weekStart } from '../domain/dates.ts'
import type { Data } from './repo.ts'

const indexes = new WeakMap<object, Map<string, unknown[]>>()
function onDate<T extends { date: string }>(list: T[], date: string): T[] {
  let index = indexes.get(list) as Map<string, T[]> | undefined
  if (!index) {
    index = new Map()
    for (const item of list) index.set(item.date, [...(index.get(item.date) ?? []), item])
    indexes.set(list, index)
  }
  return index.get(date) ?? []
}

export function dayResult(data: Data, date: string, today: string) {
  const values: Record<string, LogValue> = Object.fromEntries(
    onDate(data.logs, date).map((l) => [l.habitId, l.value]))
  // study hours live in study_logs, one row per block
  const study = data.habits.find((h) => h.kind === 'study')
  const hours = studyHours(onDate(data.studyLogs, date), date)
  if (study && hours !== undefined) values[study.id] = { hours }
  const status = data.days.find((s) => s.date === date)
  const day = scoreDay({
    date, closed: date < today, habits: data.habits, versions: data.versions, logs: values,
    excused: status?.excused, dayOff: status?.dayOff, studyTargetHours: studyTarget(data.blocks, date),
  })
  return { ...day, values, excused: !!status?.excused }
}

function gymInfo(data: Data, date: string) {
  const habit = data.habits.find((h) => h.key === 'gym')
  const version = habit && versionFor(data.versions, habit.id, date)
  const week = weekStart(date, data.settings.weekStart)
  const pattern = patternFor(week, data.gymWeeks)
  return {
    habit, version, week, pattern,
    target: version?.config.targetSessions ?? 3,
    sessions: data.logs.filter((l) => l.habitId === habit?.id && l.value.done).map((l) => l.date),
  }
}

export function gymFor(data: Data, date: string): ReturnType<typeof gymInfo> & { plan: GymPlan } {
  const info = gymInfo(data, date)
  const plan = gymPlan({
    today: date, sessions: info.sessions, target: info.target,
    patternDays: data.settings.gymPatterns[info.pattern], startDay: data.settings.weekStart,
  })
  return { ...info, plan }
}

export function weekResult(data: Data, start: string, today: string) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i)
    return { date, score: date > today ? null : dayResult(data, date, today).score }
  })
  const { sessions, target } = gymInfo(data, start)
  const inWeek = sessions.filter((d) => d >= start && d < addDays(start, 7))
  return { days, gym: inWeek, gymTarget: target, score: weeklyScore(days.map((d) => d.score), gymScore(inWeek, target)) }
}

export function currentStreak(data: Data, today: string) {
  const first = data.logs.reduce((a, l) => (l.date < a ? l.date : a), today)
  const days = []
  for (let date = first; date <= today; date = addDays(date, 1)) {
    const { score, excused } = dayResult(data, date, today)
    days.push({ date, score, excused })
  }
  return streak(days, today, 70, data.settings.weekStart)
}
