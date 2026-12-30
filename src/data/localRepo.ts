// Development only: keeps everything in this browser so the app can run without a Supabase project.
import { defaultSettings } from './defaults.ts'
import { applyChange, type Data, type Repo } from './repo.ts'

const KEY = 'life-system-dev'
const empty: Data = { settings: defaultSettings, habits: [], versions: [], logs: [], days: [], tasks: [] }
const read = (): Data => JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? empty
const save = (data: Data) => localStorage.setItem(KEY, JSON.stringify(data))

export const localRepo: Repo = {
  load: async () => read(),
  async seed(defaults) {
    save({
      ...read(),
      habits: defaults.map((d) => ({ ...d.habit, id: d.habit.key })),
      versions: defaults.map((d) => ({ ...d.version, habitId: d.habit.key })),
    })
  },
  write: async (change) => save(applyChange(read(), change)),
  uploadBoard: (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    }),
  boardUrl: async (path) => path,
}
