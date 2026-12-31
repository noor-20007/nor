import { describe, expect, it } from 'vitest'
import { defaultHabits, defaultSettings } from '../data/defaults.ts'
import { tableNames, type Data } from '../data/repo.ts'
import { dayResult } from '../data/selectors.ts'
import { daysLeft, habitRates, heatLevel, khatmaDates, monthlyAverages, weekColumns, yearDates } from './progress.ts'

const sample = (): Data => {
  const data = {
    settings: defaultSettings, ...Object.fromEntries(tableNames.map((n) => [n, []])),
  } as unknown as Data
  data.habits = defaultHabits.map((d) => ({ ...d.habit, id: d.habit.key }))
  data.versions = defaultHabits.map((d) => ({ ...d.version, habitId: d.habit.key }))
  data.logs = yearDates(2027).flatMap((date) => [
    { habitId: 'wake', date, value: { time: '07:00' } },
    { habitId: 'quran', date, value: { pages: 20 } },
    { habitId: 'meals', date, value: { meals: { lunch: 'healthy' as const } } },
    { habitId: 'tahajjud', date, value: { done: date.endsWith('1') } },
  ])
  return data
}

describe('progress', () => {
  it('lays a year out in Saturday-first weeks', () => {
    const columns = weekColumns(yearDates(2027)) // 1 January 2027 is a Friday
    expect(columns[0]).toEqual([null, null, null, null, null, null, '2027-01-01'])
    expect(columns.flat().filter(Boolean)).toHaveLength(365)
  })
  it('counts the days left', () => {
    expect([daysLeft(2027, '2026-12-31'), daysLeft(2027, '2027-12-31'), daysLeft(2027, '2028-01-01')]).toEqual([365, 1, 0])
  })
  it('buckets heatmap values', () => {
    expect([null, 0, 49, 50, 70, 90].map((v) => heatLevel(v, [50, 70, 90]))).toEqual([0, 1, 1, 2, 3, 4])
  })
  it('dates each completed khatma', () => {
    const logs = [{ habitId: 'q', date: '2027-02-01', value: { pages: 700 } }, { habitId: 'q', date: '2027-01-01', value: { pages: 500 } }]
    expect(khatmaDates(logs)).toEqual(['2027-02-01', '2027-02-01'])
  })
  it('summarises a full year of data quickly', () => {
    const data = sample()
    const started = performance.now()
    const days = yearDates(2027).map((date) => ({ date, ...dayResult(data, date, '2028-01-01') }))
    const months = monthlyAverages(days)
    const rates = habitRates(days)
    expect(performance.now() - started).toBeLessThan(1500)
    expect(months.every((m) => m !== null && m > 0)).toBe(true)
    expect(rates.find((r) => r.name === 'القرآن')!.rate).toBe(100)
  })
})
