import { useMemo, useState } from 'react'
import { Card, Chip } from '../../components/ui.tsx'
import { useToday } from '../../data/hooks.ts'
import type { Data } from '../../data/repo.ts'
import { dayResult } from '../../data/selectors.ts'
import {
  daysLeft, habitRates, heatLevel, khatmaDates, monthlyAverages, yearDates, type ProgressDay,
} from '../../domain/progress.ts'
import { khatmaProgress, versionFor } from '../../domain/scoring.ts'
import { t } from '../../i18n/ar.ts'
import { Heatmap } from './Heatmap.tsx'
import { WeightChart } from './WeightChart.tsx'

export function ProgressPage({ data }: { data: Data }) {
  const today = useToday(data.settings.timezone, data.settings.dayRollover)
  const current = Number(today.slice(0, 4))
  const years = [...new Set([...data.logs.map((l) => Number(l.date.slice(0, 4))), current])].sort()
  const [year, setYear] = useState(current)
  const startDay = data.settings.weekStart

  const dates = useMemo(() => yearDates(year), [year])
  const days = useMemo(() => dates.filter((d) => d <= today).map(
    (date): ProgressDay => ({ date, ...dayResult(data, date, today) })), [data, dates, today])
  const byDate = new Map(days.map((d) => [d.date, d]))
  const months = monthlyAverages(days)
  const rates = habitRates(days)

  const idOf = (key: string) => data.habits.find((h) => h.key === key)?.id
  const problems = new Map(data.logs.filter((l) => l.habitId === idOf('problems')).map((l) => [l.date, l.value.count ?? 0]))
  const quranId = idOf('quran')
  const quran = data.logs.filter((l) => l.habitId === quranId)
  const juzPages = (quranId && versionFor(data.versions, quranId, today)?.config.pagesPerJuz) || 20
  const khatmas = khatmaDates(quran, juzPages)
  const khatma = khatmaProgress(quran.reduce((a, l) => a + (l.value.pages ?? 0), 0), juzPages)

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-surface p-4 text-center shadow-sm">
        <p className="text-4xl font-bold text-accent">{daysLeft(2027, today)}</p>
        <p className="text-sm text-muted">{t.progress.daysLeft}</p>
      </div>

      {years.length > 1 && (
        <div className="flex gap-2">{years.map((y) => <Chip key={y} on={y === year} onClick={() => setYear(y)}>{y}</Chip>)}</div>
      )}

      <Card title={t.progress.year}>
        <Heatmap showExcused title={t.progress.year} dates={dates} today={today} startDay={startDay} cell={(date) => {
          const day = byDate.get(date)
          const score = day?.score ?? null
          return {
            level: heatLevel(score, [50, 70, 90]), excused: day?.excused,
            label: score === null ? t.day.notLogged : String(Math.round(score)),
          }
        }} />
      </Card>

      <Card title={t.progress.monthly}>
        <ol className="flex h-40 items-end gap-[2px]" dir="ltr">
          {months.map((value, i) => (
            <li key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-[10px]"
              title={`${t.months[i]}: ${value === null ? t.day.notLogged : Math.round(value)}`}>
              <span>{value === null ? '' : Math.round(value)}</span>
              <span className="w-full max-w-6 rounded-t bg-progress" style={{ height: `${(value ?? 0) * 0.75}%` }} />
              <span className="border-t border-line pt-1 text-muted">{i + 1}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card title={t.progress.habits}>
        {!rates.length && <p className="text-sm text-muted">{t.progress.empty}</p>}
        <ul className="space-y-2">
          {rates.map((r) => (
            <li key={r.name} className="text-sm">
              <span className="flex justify-between"><span>{r.name}</span><span>{Math.round(r.rate)}%</span></span>
              <span className="block h-2 rounded bg-line">
                <span className="block h-full rounded bg-progress" style={{ width: `${r.rate}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title={t.progress.problems}
        note={t.progress.total([...problems].filter(([d]) => d.startsWith(`${year}-`)).reduce((a, [, n]) => a + n, 0))}>
        <Heatmap title={t.progress.problems} dates={dates} today={today} startDay={startDay} cell={(date) => {
          const count = problems.get(date)
          return { level: count ? heatLevel(count, [2, 4, 6]) : 0, label: String(count ?? 0) }
        }} />
      </Card>

      <Card title={t.progress.khatmas} note={t.quran.progress(khatma.juz, khatma.completed)}>
        {khatmas.length
          ? <ol className="text-sm">{khatmas.map((date, i) => <li key={i}>{t.progress.khatma(i + 1)} · <span dir="ltr">{date}</span></li>)}</ol>
          : <p className="text-sm text-muted">{t.progress.noKhatma}</p>}
      </Card>

      <Card title={t.weight.title}><WeightChart weights={data.weights} /></Card>
    </div>
  )
}
