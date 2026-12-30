import { describe, expect, it } from 'vitest'
import { exportFile, parseBackup } from '../data/backup.ts'
import { defaultSettings } from '../data/defaults.ts'
import { applyChange, tableNames, type Data } from '../data/repo.ts'
import { goalPercent, goalStatus } from './goals.ts'
import { gymPlan, patternFor } from './gym.ts'
import { morningTimes } from './prayerTimes.ts'
import { studyTarget } from './study.ts'
import type { Goal, StudyBlock } from './types.ts'

const A = [6, 1, 3] // week of Saturday 2027-01-02
const plan = (today: string, sessions: string[] = []) => gymPlan({ today, sessions, patternDays: A })

describe('gym', () => {
  it('alternates A and B, with a per-week override', () => {
    expect(['2027-01-02', '2027-01-09', '2026-12-26'].map((w) => patternFor(w, []))).toEqual(['A', 'B', 'B'])
    expect(patternFor('2027-01-09', [{ weekStart: '2027-01-09', pattern: 'A' }])).toBe('A')
  })
  it('follows the pattern while on plan', () => {
    expect(plan('2027-01-02').suggested).toEqual(['2027-01-02', '2027-01-04', '2027-01-06'])
  })
  it('moves Saturday to Sunday, then Tuesday and Thursday', () => {
    expect(plan('2027-01-03', ['2027-01-03']).suggested).toEqual(['2027-01-05', '2027-01-07'])
  })
  it('re-plans after a missed day', () => {
    expect(plan('2027-01-03').suggested).toEqual(['2027-01-03', '2027-01-05', '2027-01-07'])
  })
  it('drops the rest day when the week is too short, and warns', () => {
    expect(plan('2027-01-06')).toMatchObject({ tight: true, suggested: ['2027-01-06', '2027-01-07', '2027-01-08'] })
    expect(plan('2027-01-03').tight).toBe(false)
  })
  it('stops suggesting once the target is met', () => {
    expect(plan('2027-01-07', ['2027-01-02', '2027-01-04', '2027-01-06']))
      .toMatchObject({ done: 3, suggested: [], tight: false })
  })
})

describe('study', () => {
  const block: StudyBlock = {
    id: 'b', title: 'x', category: '', startDate: '2027-01-01', endDate: '2027-01-31',
    weeklyHours: 6, studyDays: [0, 2, 4], archived: false,
  }
  it('adds up the blocks scheduled that day', () => {
    expect(studyTarget([block, { ...block, id: 'c', weeklyHours: 3 }], '2027-01-03')).toBe(3)
    expect(studyTarget([block], '2027-01-04')).toBe(0)
    expect(studyTarget([block], '2027-02-07')).toBe(0)
  })
})

describe('goals', () => {
  const goal: Goal = {
    id: 'g', title: 't', category: 'Health', type: 'number', startValue: 75, currentValue: 70,
    targetValue: 65, habitId: null, deadline: '2027-12-31', imagePath: null,
  }
  it('handles a number going down', () => expect(goalPercent(goal, [], '2027-06-01')).toBe(50))
  it('stays empty without numbers', () => {
    expect(goalPercent({ ...goal, targetValue: null }, [], '2027-06-01')).toBeNull()
  })
  it('weighs milestones', () => {
    const m = { id: '1', goalId: 'g', title: '', weight: 3, dueDate: null, doneAt: '2027-02-01' }
    expect(goalPercent({ ...goal, type: 'milestones' }, [m, { ...m, id: '2', weight: 1, doneAt: null }], '2027-06-01')).toBe(75)
  })
  it('reads khatmas from the quran logs', () => {
    const logs = [{ habitId: 'q', date: '2027-01-05', value: { pages: 300 } }]
    expect(goalPercent({ ...goal, type: 'habit', targetValue: 2 }, [], '2027-06-01', { kind: 'quran', logs })).toBe(25)
  })
  it('compares progress with time', () => {
    expect([goalStatus(60, 40), goalStatus(40, 43), goalStatus(10, 40)]).toEqual(['ahead', 'on_track', 'behind'])
  })
})

describe('prayer times', () => {
  it('follows the season and daylight saving in Cairo', () => {
    expect(morningTimes('2027-01-15').fajr).toMatch(/^05:(1|2)\d$/)
    expect(morningTimes('2027-07-15').fajr).toMatch(/^04:(1|2)\d$/)
  })
})

describe('backup', () => {
  const data = {
    settings: defaultSettings, ...Object.fromEntries(tableNames.map((n) => [n, []])),
  } as unknown as Data
  const full = applyChange(applyChange(data, {
    type: 'put', table: 'habits', rows: [{ id: 'h', key: 'quran', name: 'q', kind: 'quran', sortOrder: 0 }],
  }), { type: 'put', table: 'tasks', rows: [{ id: '1', title: 'x', date: '2027-01-01', done: true, goalId: null }] })

  it('restores everything it exported', () => expect(parseBackup(exportFile(full), data)).toEqual(full))
  it('rejects other files', () => expect(() => parseBackup('{"a":1}', data)).toThrow())
  it('links a goal to a habit by key, and leaves other tables alone', () => {
    const text = JSON.stringify({ app: 'life-system', version: 1, data: { goals: [{ id: 'g', habitKey: 'quran' }] } })
    expect(parseBackup(text, full)).toEqual({ goals: [{ id: 'g', habitId: 'h' }] })
  })
  it('removes a goal’s milestones with it', () => {
    const goal = { id: 'g' } as Goal
    const withGoal = { ...data, goals: [goal], milestones: [{ id: 'm', goalId: 'g' }] } as Data
    expect(applyChange(withGoal, { type: 'remove', table: 'goals', row: goal }).milestones).toEqual([])
  })
})
