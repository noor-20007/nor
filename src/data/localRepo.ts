// Development only: keeps everything in this browser so the app can run without a Supabase project.
import { defaultSettings } from './defaults.ts'
import { applyChange, tableNames, type Data, type Repo } from './repo.ts'

const KEY = 'life-system-dev'
const empty = () =>
  ({ settings: defaultSettings, ...Object.fromEntries(tableNames.map((n) => [n, []])) }) as unknown as Data
const read = (): Data => {
  const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  return { ...empty(), ...stored, settings: { ...defaultSettings, ...stored?.settings } }
}
const save = (data: Data) => localStorage.setItem(KEY, JSON.stringify(data))

export const localRepo: Repo = {
  load: async () => read(),
  async seed(defaults) {
    const data = read()
    const missing = defaults.filter((d) => !data.habits.some((h) => h.key === d.habit.key))
    save({
      ...data,
      habits: [...data.habits, ...missing.map((d) => ({ ...d.habit, id: d.habit.key }))],
      versions: [...data.versions, ...missing.map((d) => ({ ...d.version, habitId: d.habit.key }))],
    })
  },
  write: async (change) => save(applyChange(read(), change)),
  restore: async (backup) => save({ ...read(), ...backup }),
  uploadImage: (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    }),
  imageUrl: async (path) => path,
}
