import { useState } from 'react'
import { Card, Chip, TextField } from '../../components/ui.tsx'
import { useToday, useWrite } from '../../data/hooks.ts'
import type { Data } from '../../data/repo.ts'
import { currentStreak, gymFor, weekResult } from '../../data/selectors.ts'
import { addDays, weekday, weekStart } from '../../domain/dates.ts'
import type { WeeklyReview } from '../../domain/types.ts'
import { t } from '../../i18n/ar.ts'

export function WeekPage({ data }: { data: Data }) {
  const { settings } = data
  const today = useToday(settings.timezone, settings.dayRollover)
  const current = weekStart(today, settings.weekStart)
  const [picked, setPicked] = useState<string | null>(null)
  const start = picked ?? current
  const { mutate: write } = useWrite()
  const week = weekResult(data, start, today)
  const { pattern, plan } = gymFor(data, start === current ? today : start)
  const planned = start === current ? [...week.gym, ...plan.suggested] : week.gym
  const review: WeeklyReview =
    data.reviews.find((r) => r.weekStart === start) ?? { weekStart: start, wentWell: '', slipped: '', topThree: '' }
  const save = (patch: Partial<WeeklyReview>) =>
    write({ type: 'put', table: 'reviews', rows: [{ ...review, ...patch }] })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Chip onClick={() => setPicked(addDays(start, -7))}>→ {t.week.previous}</Chip>
        <p className="text-center font-medium" dir="ltr">{start} – {addDays(start, 6)}</p>
        {start < current ? <Chip onClick={() => setPicked(addDays(start, 7))}>{t.week.next} ←</Chip> : <span className="w-28" />}
      </div>

      <Card title={t.week.score} note={start === current ? t.week.soFar : undefined}>
        <p className="text-center text-4xl font-bold">{week.score === null ? '–' : Math.round(week.score)}</p>
        {start === current && <p className="mt-1 text-center text-sm text-muted">{t.week.streak(currentStreak(data, today))}</p>}
        <ol className="mt-4 flex items-end justify-between gap-1">
          {week.days.map((d) => (
            <li key={d.date} className="flex flex-1 flex-col items-center gap-1 text-xs">
              <span>{d.score === null ? '–' : Math.round(d.score)}</span>
              <span className="flex h-24 w-full items-end rounded bg-line">
                <span className="w-full rounded bg-progress" style={{ height: `${d.score ?? 0}%` }} />
              </span>
              <span className={d.date === today ? 'font-bold text-accent' : 'text-muted'}>{t.weekdays[weekday(d.date)]}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card title={t.gym.plan} note={t.gym.count(week.gym.length, week.gymTarget)}>
        <p className="mb-2 text-sm text-muted">{t.gym.pattern(pattern)}</p>
        <div className="flex flex-wrap gap-2">
          {[...planned].sort().map((d) => (
            <span key={d} className={`rounded-full border px-3 py-2 text-sm ${week.gym.includes(d) ? 'border-progress bg-progress text-white' : 'border-line'}`}>
              {t.weekdays[weekday(d)]}
            </span>
          ))}
        </div>
      </Card>

      <Card title={t.week.review}>
        <div className="space-y-3" key={start}>
          <TextField multiline label={t.week.wentWell} value={review.wentWell} onSave={(wentWell) => save({ wentWell })} />
          <TextField multiline label={t.week.slipped} value={review.slipped} onSave={(slipped) => save({ slipped })} />
          <TextField multiline label={t.week.topThree} value={review.topThree} onSave={(topThree) => save({ topThree })} />
        </div>
      </Card>
    </div>
  )
}
