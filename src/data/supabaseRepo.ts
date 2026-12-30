import type { SupabaseClient } from '@supabase/supabase-js'
import { defaultSettings } from './defaults.ts'
import type { Change, Repo } from './repo.ts'

type Row = Record<string, any>

export function supabaseRepo(db: SupabaseClient, userId: string): Repo {
  const check = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(error.message)
    return data
  }

  // Supabase returns at most 1000 rows per request
  async function all(table: string): Promise<Row[]> {
    const rows: Row[] = []
    for (let from = 0; ; from += 1000) {
      const page = check(await db.from(table).select('*').order('id').range(from, from + 999)) as Row[]
      rows.push(...page)
      if (page.length < 1000) return rows
    }
  }

  return {
    async load() {
      const [settings, habits, versions, logs, days, tasks] = await Promise.all(
        ['settings', 'habits', 'habit_versions', 'habit_logs', 'day_status', 'tasks'].map(all),
      )
      const s = settings[0]
      return {
        settings: s ? {
          timezone: s.timezone, weekStart: s.week_start, dayRollover: s.day_rollover,
          visionBoardPath: s.vision_board_path,
        } : defaultSettings,
        habits: habits.map((h) => ({ id: h.id, key: h.key, name: h.name, kind: h.kind, sortOrder: h.sort_order })),
        versions: versions.map((v) => ({
          habitId: v.habit_id, effectiveFrom: v.effective_from, weight: Number(v.weight),
          config: v.config, schedule: v.schedule, active: v.active,
        })),
        logs: logs.map((l) => ({ habitId: l.habit_id, date: l.date, value: l.value })),
        days: days.map((d) => ({ date: d.date, excused: d.excused, dayOff: d.day_off, note: d.note })),
        tasks: tasks
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map((t) => ({ id: t.id, title: t.title, date: t.date, done: t.done })),
      }
    },

    async seed(defaults) {
      const ignore = (onConflict: string) => ({ onConflict, ignoreDuplicates: true })
      check(await db.from('settings').upsert({ user_id: userId }, ignore('user_id')))
      check(await db.from('habits').upsert(
        defaults.map(({ habit }) => ({
          user_id: userId, key: habit.key, name: habit.name, kind: habit.kind, sort_order: habit.sortOrder,
        })),
        ignore('user_id,key'),
      ))
      const habits = check(await db.from('habits').select('id,key')) as Row[]
      check(await db.from('habit_versions').upsert(
        defaults.map(({ habit, version }) => ({
          user_id: userId, habit_id: habits.find((h) => h.key === habit.key)!.id,
          effective_from: version.effectiveFrom, weight: version.weight,
          config: version.config, schedule: version.schedule, active: version.active,
        })),
        ignore('user_id,habit_id,effective_from'),
      ))
    },

    async write(c: Change) {
      switch (c.type) {
        case 'log':
          check(c.value
            ? await db.from('habit_logs').upsert(
                { user_id: userId, habit_id: c.habitId, date: c.date, value: c.value },
                { onConflict: 'user_id,habit_id,date' })
            : await db.from('habit_logs').delete().eq('habit_id', c.habitId).eq('date', c.date))
          return
        case 'days':
          check(await db.from('day_status').upsert(
            c.days.map((d) => ({
              user_id: userId, date: d.date, excused: d.excused, day_off: d.dayOff, note: d.note,
            })),
            { onConflict: 'user_id,date' }))
          return
        case 'task':
          check(await db.from('tasks').upsert({ ...c.task, user_id: userId }))
          return
        case 'deleteTask':
          check(await db.from('tasks').delete().eq('id', c.id))
          return
        case 'version': {
          const v = c.version
          check(await db.from('habit_versions').upsert(
            {
              user_id: userId, habit_id: v.habitId, effective_from: v.effectiveFrom, weight: v.weight,
              config: v.config, schedule: v.schedule, active: v.active,
            },
            { onConflict: 'user_id,habit_id,effective_from' }))
          return
        }
        case 'settings':
          if (c.patch.visionBoardPath !== undefined) {
            check(await db.from('settings')
              .update({ vision_board_path: c.patch.visionBoardPath }).eq('user_id', userId))
          }
      }
    },

    async uploadBoard(file) {
      const path = `${userId}/vision-board-${Date.now()}`
      check(await db.storage.from('images').upload(path, file, { contentType: file.type }))
      return path
    },

    async boardUrl(path) {
      return check(await db.storage.from('images').createSignedUrl(path, 3600))!.signedUrl
    },
  }
}
