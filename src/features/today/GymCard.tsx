import { Card, Chip } from '../../components/ui.tsx'
import type { Change, Data } from '../../data/repo.ts'
import { gymFor } from '../../data/selectors.ts'
import { weekday } from '../../domain/dates.ts'
import { t } from '../../i18n/ar.ts'

export function GymCard({ data, date, write }: { data: Data; date: string; write: (c: Change) => void }) {
  const { habit, version, week, pattern, plan } = gymFor(data, date)
  if (!habit || !version?.active) return null
  const done = data.logs.some((l) => l.habitId === habit.id && l.date === date && l.value.done)
  return (
    <Card title={habit.name} note={t.gym.count(plan.done, plan.target)}>
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Chip on={done} onClick={() => write(done
            ? { type: 'remove', table: 'logs', row: { habitId: habit.id, date, value: {} } }
            : { type: 'put', table: 'logs', rows: [{ habitId: habit.id, date, value: { done: true } }] })}>
            {t.gym.done}
          </Chip>
          <Chip onClick={() => write({
            type: 'put', table: 'gymWeeks', rows: [{ weekStart: week, pattern: pattern === 'A' ? 'B' : 'A' }],
          })}>{t.gym.pattern(pattern)}</Chip>
        </div>
        {plan.suggested.length > 0 && (
          <p className="text-sm text-muted">{t.gym.suggested} {plan.suggested.map((d) => t.weekdays[weekday(d)]).join('، ')}</p>
        )}
        {plan.tight && <p role="status" className="text-sm font-medium text-accent">{t.gym.tight}</p>}
      </div>
    </Card>
  )
}
