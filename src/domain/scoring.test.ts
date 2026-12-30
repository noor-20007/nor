import { describe, expect, it } from 'vitest'
import { defaultHabits } from '../data/defaults.ts'
import { logicalDate, weekStart } from './dates.ts'
import {
  gymScore, habitScore, khatmaProgress, round1, scoreDay, streak, versionFor, wakeScore, weeklyScore,
} from './scoring.ts'
import type { LogValue } from './types.ts'

const habits = defaultHabits.map((d) => ({ ...d.habit, id: d.habit.key }))
const versions = defaultHabits.map((d) => ({ ...d.version, habitId: d.habit.key }))

const dayA: Record<string, LogValue> = {
  wake: { time: '07:20' },
  prayers: { prayers: { fajr: 'late', dhuhr: 'on_time', asr: 'on_time', maghrib: 'on_time', isha: 'on_time' } },
  sunnah: { items: ['before_fajr', 'before_dhuhr', 'after_dhuhr'] }, // 8 of 12
  quran: { pages: 20 },
  work: { hours: 8 },
  study: { hours: 1 },
  meals: { meals: { breakfast: 'healthy', lunch: 'healthy', dinner: 'okay' } },
}
const sunday = '2027-01-03'
const score = (logs: Record<string, LogValue>, extra = {}) =>
  scoreDay({ date: sunday, closed: true, studyTargetHours: 2, habits, versions, logs, ...extra })

describe('required cases', () => {
  it.each([['06:30', 110], ['07:00', 100], ['07:20', 70], ['08:00', 40], ['09:00', 0]])(
    'wake %s scores %i', (time, expected) => expect(wakeScore(time)).toBe(expected),
  )
  it('day A', () => expect(round1(score(dayA).score!)).toBe(82.5))
  it('day A, excused', () => expect(round1(score(dayA, { excused: true }).score!)).toBe(75.7))
  it('gym on Sunday, Tuesday, Thursday', () =>
    expect(gymScore(['2027-01-03', '2027-01-05', '2027-01-07'])).toBe(100))
  it('weekly', () => expect(round1(weeklyScore([80, 80, null], (2 / 3) * 100)!)).toBe(77.3))
})

describe('day rules', () => {
  it('wake boundaries', () => {
    expect(['06:45', '06:46', '07:05', '07:06'].map((t) => wakeScore(t))).toEqual([110, 100, 100, 85])
  })
  it('uses the weekday target', () => {
    expect(habitScore('wake', { target: '07:00', weekdayTargets: { 0: '08:00' } }, { time: '08:00' },
      { date: sunday, closed: true })).toBe(100)
  })
  it('counts unlogged habits as 0 only when the day is closed', () => {
    const logs = { quran: { pages: 20 } }
    expect(score(logs, { closed: false }).score).toBe(100)
    expect(score(logs).score).toBe(15)
  })
  it('keeps an empty day out of the averages', () => {
    expect(score({})).toMatchObject({ score: null, logged: false })
  })
  it('ignores a gym session in the daily score', () => {
    expect(score({ gym: { done: true } })).toMatchObject({ score: null, logged: false })
  })
  it('counts unlogged prayers as missed when closed', () => {
    const value: LogValue = { prayers: { fajr: 'on_time' } }
    expect(habitScore('prayers', {}, value, { date: sunday, closed: false })).toBe(100)
    expect(habitScore('prayers', {}, value, { date: sunday, closed: true })).toBe(20)
  })
  it('scores a single logged meal on its own', () => {
    expect(habitScore('meals', {}, { meals: { lunch: 'healthy' } }, { date: sunday, closed: true })).toBe(100)
  })
  it('drops work on a day off or a non-workday, and study without a block', () => {
    const applies = (extra: object, key: string) =>
      score(dayA, extra).habits.find((h) => h.habit.key === key)!.applies
    expect(applies({ dayOff: true }, 'work')).toBe(false)
    expect(applies({ date: '2027-01-01' }, 'work')).toBe(false) // Friday
    expect(applies({ studyTargetHours: 0 }, 'study')).toBe(false)
  })
  it('never goes above 100', () => expect(score({ wake: { time: '06:00' } }, { closed: false }).score).toBe(100))
  it('ignores tracked-only habits', () => {
    expect(score({ ...dayA, tahajjud: { done: true } }).score).toBe(score(dayA).score)
  })
  it('keeps past scores when a weight changes', () => {
    const changed = [...versions, { ...versions.find((v) => v.habitId === 'wake')!, effectiveFrom: '2027-02-01', weight: 50 }]
    expect(versionFor(changed, 'wake', '2027-01-31')!.weight).toBe(10)
    expect(versionFor(changed, 'wake', '2027-02-01')!.weight).toBe(50)
  })
})

describe('streak', () => {
  // week of Saturday 2027-01-02
  const days = (...scores: (number | null)[]) =>
    scores.map((s, i) => ({ date: `2027-01-0${i + 2}`, score: s }))
  it('forgives one weak day per week', () => expect(streak(days(80, 50, 90, 70), '2027-01-05')).toBe(3))
  it('breaks on the second', () => expect(streak(days(80, 50, 90, null, 75), '2027-01-06')).toBe(2))
  it('is not broken by an open day', () => expect(streak(days(80, 90, null), '2027-01-04')).toBe(2))
  it('skips excused days', () => {
    const list = days(80, 10, 10, 90)
    const excused = list.map((d, i) => ({ ...d, excused: i === 1 || i === 2 }))
    expect(streak(excused, '2027-01-05')).toBe(2)
  })
})

describe('dates', () => {
  it('rolls the day over at 03:00 Cairo time', () => {
    expect(logicalDate(new Date('2027-01-05T00:59:00Z'))).toBe('2027-01-04') // 02:59 in Cairo
    expect(logicalDate(new Date('2027-01-05T01:00:00Z'))).toBe('2027-01-05')
  })
  it('follows Egyptian daylight saving time', () => {
    expect(logicalDate(new Date('2027-07-05T00:00:00Z'))).toBe('2027-07-05') // 03:00 in Cairo (UTC+3)
  })
  it('starts the week on Saturday', () => {
    expect(weekStart('2027-01-08')).toBe('2027-01-02')
    expect(weekStart('2027-01-09')).toBe('2027-01-09')
  })
})

describe('khatma', () => {
  it('moves to the next khatma after 30 juz', () => {
    expect(khatmaProgress(610)).toMatchObject({ completed: 1, juz: 1 })
    expect(khatmaProgress(45)).toMatchObject({ completed: 0, juz: 3 })
  })
})
