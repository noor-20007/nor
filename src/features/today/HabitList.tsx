import type { ReactNode } from 'react'
import { Card, Chip, NumberField } from '../../components/ui.tsx'
import { addDays, weekStart } from '../../domain/dates.ts'
import { khatmaProgress, type HabitResult } from '../../domain/scoring.ts'
import {
  MEALS, PRAYERS,
  type HabitLog, type LogValue, type MealRating, type PrayerState, type SunnahItem,
} from '../../domain/types.ts'
import { t } from '../../i18n/ar.ts'

interface Props {
  results: HabitResult[]
  values: Record<string, LogValue | undefined>
  logs: HabitLog[]
  date: string
  isToday: boolean
  excused: boolean
  timezone: string
  weekStartDay: number
  save: (habitId: string, value: LogValue) => void
  gym: ReactNode
  study: (title: string) => ReactNode
}

export function HabitList(props: Props) {
  const { results, values, logs, date, isToday, excused, save } = props
  const sunnah = results.find((r) => r.habit.kind === 'sunnah')
  const hasPrayers = results.some((r) => r.habit.kind === 'prayers')

  const sunnahChips = (items: SunnahItem[]) => {
    const value = values[sunnah!.habit.id] ?? {}
    const done = value.items ?? []
    return items.map((item) => (
      <Chip key={item.id} on={done.includes(item.id)}
        onClick={() => save(sunnah!.habit.id, {
          items: done.includes(item.id)
            ? done.filter((id) => id !== item.id) : [...done, item.id],
        })}>
        {item.name} · {item.rakahs}
      </Chip>
    ))
  }

  return results.map(({ habit, version, applies }) => {
    const { kind, id } = habit
    if (habit.key === 'gym') return <div key={id}>{props.gym}</div>
    const value = values[id] ?? {}
    const set = (patch: LogValue) => save(id, { ...value, ...patch })
    const note = applies || version.weight === 0 ? undefined : t.day.outOfScore
    const card = (body: React.ReactNode, extra: React.ReactNode = note) => (
      <Card key={id} title={habit.name} note={extra}>{body}</Card>
    )

    switch (kind) {
      case 'wake':
        return card(
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-sm">
              {t.wake.label}
              <input type="time" className="field" value={value.time ?? ''}
                onChange={(e) => set({ time: e.target.value || undefined })} />
            </label>
            {isToday && (
              <Chip onClick={() => set({
                time: new Intl.DateTimeFormat('en-GB', {
                  timeZone: props.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
                }).format(new Date()),
              })}>{t.wake.now}</Chip>
            )}
          </div>,
        )

      case 'prayers': {
        if (excused) return card(<p className="text-sm text-muted">{t.day.excusedNote}</p>)
        const items = sunnah?.version.config.items ?? []
        const loose = items.filter((i) => !i.prayer)
        return card(
          <div className="divide-y divide-line">
            {PRAYERS.map((p) => (
              <div key={p} className="space-y-2 py-2 first:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-16 font-medium">{t.prayers[p]}</span>
                  {(Object.keys(t.prayerState) as PrayerState[]).map((state) => (
                    <Chip key={state} on={value.prayers?.[p] === state}
                      onClick={() => set({
                        prayers: { ...value.prayers, [p]: value.prayers?.[p] === state ? undefined : state },
                      })}>
                      {t.prayerState[state]}
                    </Chip>
                  ))}
                </div>
                {sunnah && items.some((i) => i.prayer === p) && (
                  <div className="flex flex-wrap gap-2 ps-18">{sunnahChips(items.filter((i) => i.prayer === p))}</div>
                )}
              </div>
            ))}
            {sunnah && loose.length > 0 && <div className="flex flex-wrap gap-2 pt-2">{sunnahChips(loose)}</div>}
          </div>,
        )
      }

      case 'sunnah':
        // shown inside the prayers card, unless that habit is switched off
        if (hasPrayers || excused) return null
        return card(<div className="flex flex-wrap gap-2">{sunnahChips(version.config.items ?? [])}</div>)

      case 'quran': {
        const juzPages = version.config.pagesPerJuz ?? 20
        const total = logs
          .filter((l) => l.habitId === id && l.date <= date)
          .reduce((a, l) => a + (l.value.pages ?? 0), 0)
        const khatma = khatmaProgress(total, juzPages)
        return card(
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <NumberField label={t.quran.pages} value={value.pages} onSave={(pages) => set({ pages })} />
              <Chip onClick={() => set({ pages: (value.pages ?? 0) + juzPages })}>+ {t.quran.fullJuz}</Chip>
            </div>
            <div className="h-2 rounded-full bg-line">
              <div className="h-full rounded-full bg-progress" style={{ width: `${khatma.percent}%` }} />
            </div>
            <p className="text-sm text-muted">{t.quran.progress(khatma.juz, khatma.completed)}</p>
          </div>,
        )
      }

      case 'work':
        return card(<NumberField label={t.work.hours} value={value.hours} max={24} onSave={(hours) => set({ hours })} />)

      case 'study':
        return <div key={id}>{props.study(habit.name)}</div>

      case 'meals':
        return card(
          <div className="space-y-2">
            {MEALS.map((meal) => (
              <div key={meal} className="flex flex-wrap items-center gap-2">
                <span className="w-16">{t.meals[meal]}</span>
                {(Object.keys(t.rating) as MealRating[]).map((rating) => (
                  <Chip key={rating} on={value.meals?.[meal] === rating}
                    onClick={() => set({
                      meals: { ...value.meals, [meal]: value.meals?.[meal] === rating ? undefined : rating },
                    })}>
                    {t.rating[rating]}
                  </Chip>
                ))}
              </div>
            ))}
            <div className="flex items-center gap-3 pt-1 text-sm">
              {t.water}
              <Chip onClick={() => set({ water: Math.max(0, (value.water ?? 0) - 1) || undefined })}>−</Chip>
              <span className="w-6 text-center">{value.water ?? 0}</span>
              <Chip onClick={() => set({ water: (value.water ?? 0) + 1 })}>+</Chip>
            </div>
          </div>,
        )

      case 'check': {
        if (excused && habit.key === 'tahajjud') return null
        const start = weekStart(date, props.weekStartDay)
        const thisWeek = logs.filter(
          (l) => l.habitId === id && l.value.done && l.date >= start && l.date < addDays(start, 7)).length
        return card(
          <Chip on={value.done} onClick={() => set({ done: !value.done })}>{t.check}</Chip>,
          t.weekCount(thisWeek),
        )
      }

      case 'count':
        return card(<NumberField label={t.problems} value={value.count} onSave={(count) => set({ count })} />)

      case 'reading':
        return card(
          <div className="flex flex-wrap gap-4">
            <NumberField label={t.reading.pages} value={value.pages} onSave={(pages) => set({ pages })} />
            <NumberField label={t.reading.books} value={value.books} onSave={(books) => set({ books })} />
          </div>,
        )

      case 'skincare':
        return card(
          <div className="flex gap-2">
            {(['morning', 'evening'] as const).map((part) => (
              <Chip key={part} on={value[part]} onClick={() => set({ [part]: !value[part] })}>{t.skincare[part]}</Chip>
            ))}
          </div>,
        )
    }
  })
}
