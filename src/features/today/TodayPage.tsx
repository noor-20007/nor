import { useState } from 'react'
import { Chip } from '../../components/ui.tsx'
import { useToday, useWrite } from '../../data/hooks.ts'
import { dayResult } from '../../data/selectors.ts'
import type { Data } from '../../data/repo.ts'
import { clean } from '../../domain/clean.ts'
import { addDays, weekday } from '../../domain/dates.ts'
import { morningTimes } from '../../domain/prayerTimes.ts'
import type { DayStatus } from '../../domain/types.ts'
import { t } from '../../i18n/ar.ts'
import { GymCard } from './GymCard.tsx'
import { HabitList } from './HabitList.tsx'
import { StudyCard } from './StudyCard.tsx'
import { ScoreRing } from './ScoreRing.tsx'
import { TaskList } from './TaskList.tsx'
import { VisionBoard } from './VisionBoard.tsx'
import { WeightCard } from './WeightCard.tsx'

export function TodayPage({ data }: { data: Data }) {
  const { settings } = data
  const today = useToday(settings.timezone, settings.dayRollover)
  const [picked, setPicked] = useState<string | null>(null)
  const date = picked ?? today
  const isToday = date === today
  const { mutate: write } = useWrite()
  const go = (next: string) => setPicked(next >= today ? null : next)

  const statusOf = (d: string): DayStatus =>
    data.days.find((s) => s.date === d) ?? { date: d, excused: false, dayOff: false, note: '' }
  const status = statusOf(date)
  const day = dayResult(data, date, today)
  const remaining = day.habits.filter((h) => h.applies && h.score === null).length
  const times = morningTimes(date, settings.timezone)

  /** Marks or clears every day from the shown date through `until`. */
  const setExcused = (excused: boolean, until = date) => {
    const days: DayStatus[] = []
    for (let d = date; d <= until && days.length < 60; d = addDays(d, 1)) days.push({ ...statusOf(d), excused })
    write({ type: 'put', table: 'days', rows: days })
  }

  return (
    <div className="space-y-4">
      <h1 className="text-center text-2xl font-bold text-accent" dir="ltr">{t.headline}</h1>
      <div className="lg:relative lg:start-1/2 lg:w-[min(100vw-3rem,70rem)] lg:translate-x-1/2">
        <VisionBoard path={settings.visionBoardPath} />
      </div>

      <div className="flex items-center justify-between gap-2">
        <Chip onClick={() => go(addDays(date, -1))}>→ {t.day.previous}</Chip>
        <p className="text-center font-medium">
          {isToday ? t.day.today : t.weekdays[weekday(date)]}
          <span className="block text-sm text-muted" dir="ltr">{date}</span>
        </p>
        {isToday ? <span className="w-28" /> : <Chip onClick={() => go(addDays(date, 1))}>{t.day.next} ←</Chip>}
      </div>

      <div className="flex items-center gap-4">
        <ScoreRing score={day.score} />
        <div className="space-y-2">
          <p className="text-muted">
            {!isToday && !day.logged ? t.day.notLogged : remaining ? t.day.remaining(remaining) : t.day.done}
          </p>
          <div className="flex flex-wrap gap-2">
            <Chip on={status.excused} onClick={() => setExcused(!status.excused)}>{t.day.excused}</Chip>
            <Chip on={status.dayOff} onClick={() => write({ type: 'put', table: 'days', rows: [{ ...status, dayOff: !status.dayOff }] })}>
              {t.day.dayOff}
            </Chip>
          </div>
          {status.excused && (
            <label className="flex items-center gap-2 text-sm text-muted">
              {t.day.excusedUntil}
              <input type="date" className="field" min={date}
                onChange={(e) => e.target.value && setExcused(true, e.target.value)} />
            </label>
          )}
        </div>
      </div>

      <p className="text-center text-sm text-muted">
        {t.prayers.fajr} <span dir="ltr">{times.fajr}</span> · {t.sunrise} <span dir="ltr">{times.sunrise}</span>
      </p>

      <HabitList
        key={date} results={day.habits} values={day.values} logs={data.logs} date={date} isToday={isToday}
        excused={status.excused} timezone={settings.timezone} weekStartDay={settings.weekStart}
        save={(habitId, value) => {
          const next = clean(value)
          write(next
            ? { type: 'put', table: 'logs', rows: [{ habitId, date, value: next }] }
            : { type: 'remove', table: 'logs', row: { habitId, date, value } })
        }}
        gym={<GymCard data={data} date={date} write={write} />}
        study={(title) => <StudyCard data={data} date={date} title={title} write={write} />}
      />
      <WeightCard data={data} date={date} write={write} />
      <TaskList tasks={data.tasks.filter((x) => x.date === date)} date={date} write={write} />
    </div>
  )
}
