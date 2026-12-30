import { useState } from 'react'
import { Card, Chip, NumberField } from '../../components/ui.tsx'
import { supabase } from '../../data/client.ts'
import { useImageUrl, useRepo, useToday, useWrite } from '../../data/hooks.ts'
import type { Data } from '../../data/repo.ts'
import { versionFor } from '../../domain/scoring.ts'
import { PRAYERS, type Habit, type HabitVersion, type Prayer, type SunnahItem } from '../../domain/types.ts'
import { t } from '../../i18n/ar.ts'
import { Backup } from './Backup.tsx'
import { GymPatterns } from './GymPatterns.tsx'
import { StudyBlocks } from './StudyBlocks.tsx'

export function SettingsPage({ data }: { data: Data }) {
  const today = useToday(data.settings.timezone, data.settings.dayRollover)
  const habits = [...data.habits].sort((a, b) => a.sortOrder - b.sortOrder)
  return (
    <div className="space-y-4">
      <BoardSetting path={data.settings.visionBoardPath} />
      <h2 className="pt-2 text-xl font-bold">{t.settings.habits}</h2>
      <p className="text-sm text-muted">{t.settings.effective}</p>
      {habits.map((habit) => {
        const version = versionFor(data.versions, habit.id, today)
        return version && <HabitSetting key={habit.id} habit={habit} version={version} today={today} />
      })}
      <GymPatterns patterns={data.settings.gymPatterns} />
      <StudyBlocks data={data} today={today} />
      <Backup data={data} />
      {supabase && (
        <button type="button" className="button w-full" onClick={() => supabase!.auth.signOut()}>{t.login.signOut}</button>
      )}
    </div>
  )
}

function BoardSetting({ path }: { path: string | null }) {
  const repo = useRepo()
  const { mutateAsync: write } = useWrite()
  const { data: url } = useImageUrl(path)
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const upload = async (file: File) => {
    setState('busy')
    try {
      await write({ type: 'settings', patch: { visionBoardPath: await repo.uploadImage(file, 'vision-board') } })
      setState('idle')
    } catch {
      setState('failed')
    }
  }
  return (
    <Card title={t.settings.board}>
      {url && <img src={url} alt={t.board.alt} className="mb-3 w-full rounded-xl" />}
      <label className="button inline-block cursor-pointer">
        {state === 'busy' ? t.settings.uploading : t.settings.upload}
        <input type="file" accept="image/*" className="sr-only" disabled={state === 'busy'}
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {state === 'failed' && <p role="alert" className="mt-2 text-sm text-accent">{t.settings.uploadFailed}</p>}
    </Card>
  )
}

function HabitSetting({ habit, version, today }: { habit: Habit; version: HabitVersion; today: string }) {
  const { mutate: write } = useWrite()
  const [draft, setDraft] = useState(version)
  const [saved, setSaved] = useState(false)
  const { config, schedule } = draft
  const change = (next: Partial<HabitVersion>) => {
    setDraft({ ...draft, ...next })
    setSaved(false)
  }
  const configure = (patch: HabitVersion['config']) => change({ config: { ...config, ...patch } })
  const items = config.items ?? []
  const editItem = (id: string, patch: Partial<SunnahItem>) =>
    configure({ items: items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })

  return (
    <details className="rounded-2xl bg-surface p-4 shadow-sm">
      <summary className="cursor-pointer font-bold">
        {habit.name}
        <span className="ms-2 text-sm font-normal text-muted">· {t.settings.weight} {draft.weight}</span>
      </summary>
      <div className="mt-3 space-y-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-accent" checked={draft.active}
            onChange={(e) => change({ active: e.target.checked })} />
          {t.settings.active}
        </label>
        <NumberField label={t.settings.weight} value={draft.weight} onSave={(n) => change({ weight: n ?? 0 })} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {t.settings.days}
          {[6, 0, 1, 2, 3, 4, 5].map((d) => (
            <Chip key={d} on={schedule.days.includes(d)}
              onClick={() => change({
                schedule: {
                  days: schedule.days.includes(d) ? schedule.days.filter((x) => x !== d) : [...schedule.days, d],
                },
              })}>
              {t.weekdays[d]}
            </Chip>
          ))}
        </div>

        {habit.key === 'gym' && (
          <NumberField label={t.settings.targetSessions} value={config.targetSessions} max={7}
            onSave={(targetSessions) => configure({ targetSessions: targetSessions || 3 })} />
        )}
        {habit.kind === 'wake' && (
          <>
            <label className="flex items-center gap-2 text-sm">
              {t.settings.target}
              <input type="time" className="field" value={config.target ?? ''}
                onChange={(e) => e.target.value && configure({ target: e.target.value })} />
            </label>
            <p className="text-sm">{t.settings.weekdayTargets}</p>
            {[6, 0, 1, 2, 3, 4, 5].map((d) => (
              <label key={d} className="flex items-center gap-2 text-sm">
                <span className="w-20">{t.weekdays[d]}</span>
                <input type="time" className="field" value={config.weekdayTargets?.[d] ?? ''}
                  onChange={(e) => configure({ weekdayTargets: { ...config.weekdayTargets, [d]: e.target.value } })} />
              </label>
            ))}
          </>
        )}
        {habit.kind === 'quran' && (
          <>
            <NumberField label={t.settings.targetPages} value={config.targetPages}
              onSave={(targetPages) => configure({ targetPages: targetPages || 20 })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-5 accent-accent" checked={!!config.countsWhenExcused}
                onChange={(e) => configure({ countsWhenExcused: e.target.checked })} />
              {t.settings.countsWhenExcused}
            </label>
          </>
        )}
        {habit.kind === 'work' && (
          <NumberField label={t.settings.targetHours} value={config.targetHours} max={24}
            onSave={(targetHours) => configure({ targetHours: targetHours || 8 })} />
        )}
        {habit.kind === 'sunnah' && (
          <div className="space-y-2">
            <p className="text-sm">{t.settings.items}</p>
            {items.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-2">
                <input className="field w-32" aria-label={t.settings.itemName} value={item.name}
                  onChange={(e) => editItem(item.id, { name: e.target.value })} />
                <NumberField label={t.settings.rakahs} value={item.rakahs}
                  onSave={(rakahs) => editItem(item.id, { rakahs: rakahs ?? 0 })} />
                <select className="field" value={item.prayer ?? ''}
                  onChange={(e) => editItem(item.id, { prayer: (e.target.value || null) as Prayer | null })}>
                  <option value="">{t.settings.noPrayer}</option>
                  {PRAYERS.map((p) => <option key={p} value={p}>{t.prayers[p]}</option>)}
                </select>
                <button type="button" className="text-sm text-muted"
                  onClick={() => configure({ items: items.filter((i) => i.id !== item.id) })}>
                  {t.tasks.remove}
                </button>
              </div>
            ))}
            <Chip onClick={() => configure({
              items: [...items, { id: crypto.randomUUID(), name: '', rakahs: 2, prayer: null }],
            })}>+ {t.settings.addItem}</Chip>
          </div>
        )}

        <button type="button" className="button" onClick={() => {
          write({ type: 'put', table: 'versions', rows: [{ ...draft, effectiveFrom: today }] })
          setSaved(true)
        }}>
          {saved ? t.settings.saved : t.settings.save}
        </button>
      </div>
    </details>
  )
}
