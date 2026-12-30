import { Card, NumberField } from '../../components/ui.tsx'
import type { Change, Data } from '../../data/repo.ts'
import { blockDailyHours, blocksOn } from '../../domain/study.ts'
import { round1 } from '../../domain/scoring.ts'
import { t } from '../../i18n/ar.ts'

export function StudyCard({ data, date, title, write }: {
  data: Data; date: string; title: string; write: (c: Change) => void
}) {
  const blocks = blocksOn(data.blocks, date).filter((b) => !b.archived)
  if (!blocks.length) return null
  return (
    <Card title={title}>
      <div className="space-y-2">
        {blocks.map((block) => {
          const log = data.studyLogs.find((l) => l.blockId === block.id && l.date === date)
          const target = blockDailyHours(block, date)
          return (
            <div key={block.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {block.title}
                <span className="ms-2 text-sm text-muted">{target ? t.study.target(round1(target)) : t.study.notToday}</span>
              </span>
              <NumberField label={t.study.hours} max={24} value={log && round1(log.minutes / 60)}
                onSave={(hours) => write(hours === undefined
                  ? { type: 'remove', table: 'studyLogs', row: { blockId: block.id, date, minutes: 0 } }
                  : { type: 'put', table: 'studyLogs', rows: [{ blockId: block.id, date, minutes: Math.round(hours * 60) }] })} />
            </div>
          )
        })}
      </div>
    </Card>
  )
}
