import type { SupabaseClient } from '@supabase/supabase-js'
import { defaultSettings } from './defaults.ts'
import { TABLES, tableNames, type Data, type Repo } from './repo.ts'

type Row = Record<string, any>

// columns are the snake_case form of the field names; jsonb contents are left alone
const convert = (row: object, f: (k: string) => string): Row =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [f(k), v]))
const toDb = (row: object) => convert(row, (k) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`))
const fromDb = (row: Row) => convert(row, (k) => k.replace(/_(\w)/g, (_, c: string) => c.toUpperCase()))

export function supabaseRepo(db: SupabaseClient, userId: string): Repo {
  const check = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(error.message)
    return data
  }

  // Supabase returns at most 1000 rows per request
  async function all(table: string): Promise<Row[]> {
    const rows: Row[] = []
    for (let from = 0; ; from += 1000) {
      const page = check(
        await db.from(table).select('*').order('created_at').order('id').range(from, from + 999)) as Row[]
      rows.push(...page)
      if (page.length < 1000) return rows
    }
  }

  const clean = (row: Row): Row => {
    const { user_id: _u, created_at: _c, updated_at: _m, ...rest } = row
    return rest
  }

  return {
    async load() {
      const [settings, ...lists] = await Promise.all(
        ['settings', ...tableNames.map((n) => TABLES[n].db)].map(all))
      const { id: _id, ...s } = settings[0] ? clean(settings[0]) : ({} as Row)
      const data = { settings: { ...defaultSettings, ...fromDb(s) } } as unknown as Record<string, unknown>
      tableNames.forEach((name, i) => {
        const keyedById = TABLES[name].key[0] === 'id'
        data[name] = lists[i].map((row) => {
          const { id, ...rest } = clean(row)
          return fromDb(keyedById ? { id, ...rest } : rest)
        })
      })
      return data as unknown as Data
    },

    async seed(defaults) {
      const ignore = (onConflict: string) => ({ onConflict, ignoreDuplicates: true })
      check(await db.from('settings').upsert({ user_id: userId }, ignore('user_id')))
      check(await db.from('habits').upsert(
        defaults.map(({ habit }) => ({ user_id: userId, ...toDb(habit) })), ignore('user_id,key')))
      const habits = check(await db.from('habits').select('id,key')) as Row[]
      check(await db.from('habit_versions').upsert(
        defaults.map(({ habit, version }) => ({
          user_id: userId, habit_id: habits.find((h) => h.key === habit.key)!.id, ...toDb(version),
        })),
        ignore('user_id,habit_id,effective_from')))
    },

    async write(change) {
      if (change.type === 'settings') {
        check(await db.from('settings').update(toDb(change.patch)).eq('user_id', userId))
        return
      }
      const { db: table, key } = TABLES[change.table]
      const columns = Object.keys(toDb(Object.fromEntries(key.map((k) => [k, 0]))))
      if (change.type === 'put') {
        const onConflict = columns[0] === 'id' ? 'id' : ['user_id', ...columns].join(',')
        check(await db.from(table).upsert(change.rows.map(toDb), { onConflict, defaultToNull: false }))
      } else {
        const row = toDb(change.row)
        check(await db.from(table).delete().match(Object.fromEntries(columns.map((c) => [c, row[c]]))))
      }
    },

    async restore(backup) {
      const payload: Row = {}
      if (backup.settings) payload.settings = toDb(backup.settings)
      for (const name of tableNames) {
        if (backup[name]) payload[TABLES[name].db] = backup[name].map(toDb)
      }
      check(await db.rpc('import_data', { payload }))
    },

    async uploadImage(file, name) {
      const path = `${userId}/${name}-${Date.now()}`
      check(await db.storage.from('images').upload(path, file, { contentType: file.type }))
      return path
    },

    async imageUrl(path) {
      return check(await db.storage.from('images').createSignedUrl(path, 3600))!.signedUrl
    },
  }
}
