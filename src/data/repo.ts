import type {
  DayStatus, Habit, HabitLog, HabitVersion, LogValue, Settings, Task,
} from '../domain/types.ts'
import type { defaultHabits, defaultSettings } from './defaults.ts'

export interface Data {
  settings: Settings
  habits: Habit[]
  versions: HabitVersion[]
  logs: HabitLog[]
  days: DayStatus[]
  tasks: Task[]
}

export type Change =
  | { type: 'log'; habitId: string; date: string; value: LogValue | null }
  | { type: 'days'; days: DayStatus[] }
  | { type: 'task'; task: Task }
  | { type: 'deleteTask'; id: string }
  | { type: 'version'; version: HabitVersion }
  | { type: 'settings'; patch: Partial<Settings> }

export interface Repo {
  load(): Promise<Data>
  seed(habits: typeof defaultHabits, settings: typeof defaultSettings): Promise<void>
  write(change: Change): Promise<void>
  uploadBoard(file: File): Promise<string>
  boardUrl(path: string): Promise<string>
}

const replace = <T>(list: T[], item: T | null, same: (x: T) => boolean) =>
  [...list.filter((x) => !same(x)), ...(item ? [item] : [])]

export function applyChange(data: Data, c: Change): Data {
  switch (c.type) {
    case 'log': {
      const log = c.value && { habitId: c.habitId, date: c.date, value: c.value }
      return { ...data, logs: replace(data.logs, log, (l) => l.habitId === c.habitId && l.date === c.date) }
    }
    case 'days': {
      const dates = new Set(c.days.map((d) => d.date))
      return { ...data, days: [...data.days.filter((d) => !dates.has(d.date)), ...c.days] }
    }
    case 'task': {
      const exists = data.tasks.some((t) => t.id === c.task.id)
      return {
        ...data,
        tasks: exists ? data.tasks.map((t) => (t.id === c.task.id ? c.task : t)) : [...data.tasks, c.task],
      }
    }
    case 'deleteTask':
      return { ...data, tasks: data.tasks.filter((t) => t.id !== c.id) }
    case 'version': {
      const v = c.version
      return {
        ...data,
        versions: replace(data.versions, v, (x) => x.habitId === v.habitId && x.effectiveFrom === v.effectiveFrom),
      }
    }
    case 'settings':
      return { ...data, settings: { ...data.settings, ...c.patch } }
  }
}
