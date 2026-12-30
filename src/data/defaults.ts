// Used once, to fill an empty database. After that the database is the only source.
import type { Habit, HabitVersion, Settings, SunnahItem } from '../domain/types.ts'

export const defaultSettings: Settings = {
  timezone: 'Africa/Cairo', weekStart: 6, dayRollover: '03:00', visionBoardPath: null,
  gymPatterns: { A: [6, 1, 3], B: [0, 2, 4] },
}

const sunnah: SunnahItem[] = [
  { id: 'before_fajr', name: 'قبل الفجر', rakahs: 2, prayer: 'fajr' },
  { id: 'before_dhuhr', name: 'قبل الظهر', rakahs: 4, prayer: 'dhuhr' },
  { id: 'after_dhuhr', name: 'بعد الظهر', rakahs: 2, prayer: 'dhuhr' },
  { id: 'after_maghrib', name: 'بعد المغرب', rakahs: 2, prayer: 'maghrib' },
  { id: 'after_isha', name: 'بعد العشاء', rakahs: 2, prayer: 'isha' },
]

const everyDay = [0, 1, 2, 3, 4, 5, 6]

type Default = Omit<Habit, 'id' | 'sortOrder'> & Omit<HabitVersion, 'habitId' | 'effectiveFrom' | 'active' | 'schedule'>
  & { days?: number[] }

// in the order of the day
const list: Default[] = [
  { key: 'tahajjud', name: 'التهجد', kind: 'check', weight: 0, config: {} },
  { key: 'wake', name: 'الصحيان', kind: 'wake', weight: 10, config: { target: '07:00' } },
  { key: 'skincare', name: 'العناية بالبشرة', kind: 'skincare', weight: 0, config: {} },
  { key: 'prayers', name: 'الصلوات الخمس', kind: 'prayers', weight: 25, config: {} },
  { key: 'sunnah', name: 'السنن الرواتب', kind: 'sunnah', weight: 10, config: { items: sunnah } },
  { key: 'quran', name: 'القرآن', kind: 'quran', weight: 15, config: { targetPages: 20, pagesPerJuz: 20, countsWhenExcused: false } },
  { key: 'work', name: 'الشغل', kind: 'work', weight: 15, config: { targetHours: 8 }, days: [0, 1, 2, 3, 4] },
  { key: 'study', name: 'المذاكرة', kind: 'study', weight: 15, config: {} },
  { key: 'problems', name: 'حل المسائل', kind: 'count', weight: 0, config: {} },
  { key: 'reading', name: 'القراءة', kind: 'reading', weight: 0, config: {} },
  { key: 'meals', name: 'الأكل الصحي', kind: 'meals', weight: 10, config: {} },
  // weekly score only, never the daily one
  { key: 'gym', name: 'الجيم', kind: 'check', weight: 0, config: { targetSessions: 3 } },
]

export const defaultHabits = list.map(({ key, name, kind, weight, config, days }, sortOrder) => ({
  habit: { key, name, kind, sortOrder },
  version: { effectiveFrom: '2000-01-01', weight, config, schedule: { days: days ?? everyDay }, active: true },
}))
