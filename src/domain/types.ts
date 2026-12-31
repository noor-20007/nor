/** 'YYYY-MM-DD' calendar date in the user's timezone. */
export type DateStr = string

export type HabitKind =
  | 'wake' | 'prayers' | 'sunnah' | 'quran' | 'work' | 'study' | 'meals'
  | 'check' | 'count' | 'reading' | 'skincare'

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type Prayer = (typeof PRAYERS)[number]
export type PrayerState = 'on_time' | 'late' | 'missed'
export const MEALS = ['breakfast', 'lunch', 'dinner'] as const
export type Meal = (typeof MEALS)[number]
export type MealRating = 'healthy' | 'okay' | 'unhealthy'

export interface SunnahItem { id: string; name: string; rakahs: number; prayer: Prayer | null }

export interface HabitConfig {
  target?: string                        // wake: 'HH:MM'
  weekdayTargets?: Record<string, string> // wake: keyed by weekday, 0 = Sunday
  items?: SunnahItem[]                   // sunnah
  targetPages?: number                   // quran
  pagesPerJuz?: number                   // quran
  countsWhenExcused?: boolean            // quran
  targetHours?: number                   // work
  targetSessions?: number                // gym, per week
}

/** Every field is optional: each habit kind fills only its own. */
export interface LogValue {
  time?: string
  prayers?: Partial<Record<Prayer, PrayerState>>
  items?: string[]
  pages?: number
  hours?: number
  meals?: Partial<Record<Meal, MealRating>>
  water?: number
  done?: boolean
  count?: number
  books?: number
  morning?: boolean
  evening?: boolean
}

export interface Habit { id: string; key: string; name: string; kind: HabitKind; sortOrder: number }

export interface HabitVersion {
  habitId: string
  effectiveFrom: DateStr
  weight: number
  config: HabitConfig
  schedule: { days: number[] } // weekdays, 0 = Sunday
  active: boolean
}

export interface HabitLog { habitId: string; date: DateStr; value: LogValue }
export interface DayStatus { date: DateStr; excused: boolean; dayOff: boolean; note: string }
export interface Task { id: string; title: string; date: DateStr; done: boolean; goalId?: string | null }
export interface Settings {
  timezone: string
  weekStart: number
  dayRollover: string
  visionBoardPath: string | null
  gymPatterns: Record<'A' | 'B', number[]>
}
export interface GymWeek { weekStart: DateStr; pattern: 'A' | 'B' }
export interface StudyBlock {
  id: string; title: string; category: string; startDate: DateStr; endDate: DateStr
  weeklyHours: number; studyDays: number[]; archived: boolean
}
export interface StudyTopic { id: string; blockId: string; title: string; done: boolean }
export interface StudyLog { blockId: string; date: DateStr; minutes: number }
export type GoalType = 'number' | 'count' | 'milestones' | 'habit'
export const CATEGORIES = ['Faith', 'Health', 'Study', 'Career', 'Money', 'Personal'] as const
export interface Goal {
  id: string; title: string; category: string; type: GoalType
  startValue: number | null; currentValue: number | null; targetValue: number | null
  habitId: string | null; deadline: DateStr; imagePath: string | null
}
export interface Milestone {
  id: string; goalId: string; title: string; weight: number; dueDate: DateStr | null; doneAt: DateStr | null
}
export interface Weight { date: DateStr; kg: number }
export interface WeeklyReview { weekStart: DateStr; wentWell: string; slipped: string; topThree: string }
