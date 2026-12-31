import type {
  DayStatus, Goal, GymWeek, Habit, HabitLog, HabitVersion, Milestone, Settings, StudyBlock, StudyLog,
  StudyTopic, Task, WeeklyReview, Weight,
} from '../domain/types.ts'
import type { defaultHabits, defaultSettings } from './defaults.ts'

export interface Tables {
  habits: Habit
  versions: HabitVersion
  logs: HabitLog
  days: DayStatus
  gymWeeks: GymWeek
  blocks: StudyBlock
  topics: StudyTopic
  studyLogs: StudyLog
  goals: Goal
  milestones: Milestone
  tasks: Task
  reviews: WeeklyReview
  weights: Weight
}
export type TableName = keyof Tables
export type Data = { settings: Settings } & { [K in TableName]: Tables[K][] }

/** Database name and identifying fields of each collection, parents first. */
export const TABLES: { [K in TableName]: { db: string; key: (keyof Tables[K] & string)[] } } = {
  habits: { db: 'habits', key: ['id'] },
  versions: { db: 'habit_versions', key: ['habitId', 'effectiveFrom'] },
  logs: { db: 'habit_logs', key: ['habitId', 'date'] },
  days: { db: 'day_status', key: ['date'] },
  gymWeeks: { db: 'gym_weeks', key: ['weekStart'] },
  blocks: { db: 'study_blocks', key: ['id'] },
  topics: { db: 'study_topics', key: ['id'] },
  studyLogs: { db: 'study_logs', key: ['blockId', 'date'] },
  goals: { db: 'goals', key: ['id'] },
  milestones: { db: 'milestones', key: ['id'] },
  tasks: { db: 'tasks', key: ['id'] },
  reviews: { db: 'weekly_reviews', key: ['weekStart'] },
  weights: { db: 'weights', key: ['date'] },
}
export const tableNames = Object.keys(TABLES) as TableName[]

export type Change =
  | { [K in TableName]: { type: 'put'; table: K; rows: Tables[K][] } }[TableName]
  | { [K in TableName]: { type: 'remove'; table: K; row: Tables[K] } }[TableName]
  | { type: 'settings'; patch: Partial<Settings> }

/** What an import replaces: only the collections that are present. */
export type Backup = Partial<Data>

export interface Repo {
  load(): Promise<Data>
  seed(habits: typeof defaultHabits, settings: typeof defaultSettings): Promise<void>
  write(change: Change): Promise<void>
  restore(backup: Backup): Promise<void>
  uploadImage(file: File, name: string): Promise<string>
  imageUrl(path: string): Promise<string>
}

type Row = Record<string, unknown>
const sameKey = (table: TableName, a: object, b: object) =>
  (TABLES[table].key as string[]).every((k) => (a as Row)[k] === (b as Row)[k])

export function applyChange(data: Data, change: Change): Data {
  if (change.type === 'settings') return { ...data, settings: { ...data.settings, ...change.patch } }
  const { table } = change
  let list = data[table] as object[]
  if (change.type === 'put') {
    for (const row of change.rows as object[]) {
      const exists = list.some((x) => sameKey(table, x, row))
      list = exists ? list.map((x) => (sameKey(table, x, row) ? row : x)) : [...list, row]
    }
    return { ...data, [table]: list }
  }
  const next = { ...data, [table]: list.filter((x) => !sameKey(table, x, change.row)) }
  // mirror what the database does on delete
  if (change.table === 'goals') {
    next.milestones = next.milestones.filter((m) => m.goalId !== change.row.id)
    next.tasks = next.tasks.map((t) => (t.goalId === change.row.id ? { ...t, goalId: null } : t))
  }
  if (change.table === 'blocks') {
    next.topics = next.topics.filter((t) => t.blockId !== change.row.id)
    next.studyLogs = next.studyLogs.filter((l) => l.blockId !== change.row.id)
  }
  return next
}
