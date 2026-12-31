import { Card, NumberField } from '../../components/ui.tsx'
import type { Change, Data } from '../../data/repo.ts'
import { weekStart } from '../../domain/dates.ts'
import { t } from '../../i18n/ar.ts'

/** One entry a week: editing replaces this week's entry. Never part of a score. */
export function WeightCard({ data, date, write }: { data: Data; date: string; write: (c: Change) => void }) {
  const week = weekStart(date, data.settings.weekStart)
  const entry = data.weights.find((w) => weekStart(w.date, data.settings.weekStart) === week)
  const last = [...data.weights].sort((a, b) => a.date.localeCompare(b.date)).at(-1)
  return (
    <Card title={t.weight.title} note={entry ? t.weight.thisWeek : last && t.weight.last(last.kg)}>
      <NumberField key={week} label={t.weight.kg} max={499} value={entry?.kg} onSave={(kg) => {
        if (!kg) {
          if (entry) write({ type: 'remove', table: 'weights', row: entry })
          return
        }
        write({ type: 'put', table: 'weights', rows: [{ date: entry?.date ?? date, kg }] })
      }} />
    </Card>
  )
}
