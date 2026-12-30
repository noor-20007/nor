import { tableNames, type Backup, type Data } from './repo.ts'

export const exportFile = (data: Data) => JSON.stringify({ app: 'life-system', version: 1, data }, null, 2)

/** Reads an export file. Goals may name their habit by `habitKey` instead of its id. */
export function parseBackup(text: string, current: Data): Backup {
  const file = JSON.parse(text)
  if (file?.app !== 'life-system' || file.version !== 1 || typeof file.data !== 'object') {
    throw new Error('not a backup file')
  }
  const backup: Record<string, unknown> = {}
  if (file.data.settings) backup.settings = file.data.settings
  for (const name of tableNames) {
    if (file.data[name] === undefined) continue
    if (!Array.isArray(file.data[name])) throw new Error(`bad table ${name}`)
    backup[name] = file.data[name]
  }
  const result = backup as Backup
  const habits = result.habits ?? current.habits
  result.goals = result.goals?.map((goal) => {
    const { habitKey, ...rest } = goal as typeof goal & { habitKey?: string }
    return habitKey ? { ...rest, habitId: habits.find((h) => h.key === habitKey)?.id ?? null } : rest
  })
  if (!result.goals) delete result.goals
  return result
}
