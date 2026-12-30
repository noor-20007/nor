import { useState } from 'react'
import { Card, Chip, NumberField, TextField } from '../../components/ui.tsx'
import { useWrite } from '../../data/hooks.ts'
import type { Data } from '../../data/repo.ts'
import { addDays } from '../../domain/dates.ts'
import { round1 } from '../../domain/scoring.ts'
import type { StudyBlock } from '../../domain/types.ts'
import { t } from '../../i18n/ar.ts'

export function StudyBlocks({ data, today }: { data: Data; today: string }) {
  const { mutate: write } = useWrite()
  const add = () => write({
    type: 'put', table: 'blocks', rows: [{
      id: crypto.randomUUID(), title: t.study.newBlock, category: '', startDate: today,
      endDate: addDays(today, 90), weeklyHours: 0, studyDays: [], archived: false,
    }],
  })
  return (
    <Card title={t.study.blocks}>
      <p className="mb-2 text-sm text-muted">{t.study.pastWarning}</p>
      <div className="space-y-2">
        {data.blocks.map((block) => <Block key={block.id} block={block} data={data} today={today} />)}
        <Chip onClick={add}>+ {t.study.add}</Chip>
      </div>
    </Card>
  )
}

function Block({ block, data, today }: { block: StudyBlock; data: Data; today: string }) {
  const { mutate: write } = useWrite()
  const [topic, setTopic] = useState('')
  const save = (patch: Partial<StudyBlock>) => write({ type: 'put', table: 'blocks', rows: [{ ...block, ...patch }] })
  const topics = data.topics.filter((x) => x.blockId === block.id)
  const total = data.studyLogs.filter((l) => l.blockId === block.id).reduce((a, l) => a + l.minutes, 0) / 60

  return (
    <details className="rounded-xl border border-line p-3">
      <summary className="cursor-pointer font-medium">
        {block.title}
        <span className="ms-2 text-sm text-muted">
          · {t.study.total(round1(total))} · {topics.filter((x) => x.done).length}/{topics.length}
          {block.archived && ` · ${t.study.archived}`}
        </span>
      </summary>
      <div className="mt-3 space-y-3">
        <TextField label={t.study.title} value={block.title} onSave={(title) => title && save({ title })} />
        <TextField label={t.study.category} value={block.category} onSave={(category) => save({ category })} />
        <TextField label={t.study.from} type="date" value={block.startDate} onSave={(startDate) => startDate && save({ startDate })} />
        <TextField label={t.study.to} type="date" value={block.endDate} onSave={(endDate) => endDate && save({ endDate })} />
        <NumberField label={t.study.weeklyHours} value={block.weeklyHours} max={100}
          onSave={(weeklyHours) => save({ weeklyHours: weeklyHours ?? 0 })} />
        <div className="flex flex-wrap gap-2">
          {[6, 0, 1, 2, 3, 4, 5].map((d) => (
            <Chip key={d} on={block.studyDays.includes(d)}
              onClick={() => save({
                studyDays: block.studyDays.includes(d) ? block.studyDays.filter((x) => x !== d) : [...block.studyDays, d],
              })}>
              {t.weekdays[d]}
            </Chip>
          ))}
        </div>

        <p className="text-sm font-medium">{t.study.topics}</p>
        {topics.map((item) => (
          <div key={item.id} className="flex items-center gap-2">
            <label className="flex flex-1 items-center gap-2">
              <input type="checkbox" className="size-5 accent-accent" checked={item.done}
                onChange={() => write({ type: 'put', table: 'topics', rows: [{ ...item, done: !item.done }] })} />
              {item.title}
            </label>
            <button type="button" className="text-sm text-muted"
              onClick={() => write({ type: 'remove', table: 'topics', row: item })}>{t.tasks.remove}</button>
          </div>
        ))}
        <form className="flex gap-2" onSubmit={(e) => {
          e.preventDefault()
          if (!topic.trim()) return
          write({ type: 'put', table: 'topics', rows: [{ id: crypto.randomUUID(), blockId: block.id, title: topic.trim(), done: false }] })
          setTopic('')
        }}>
          <input className="field min-w-0 flex-1" aria-label={t.study.addTopic} placeholder={t.study.addTopic}
            value={topic} onChange={(e) => setTopic(e.target.value)} />
          <button className="button">{t.tasks.addButton}</button>
        </form>

        <div className="flex gap-3">
          <Chip onClick={() => save(block.archived
            ? { archived: false }
            // ending it today keeps the past targets as they were
            : { archived: true, endDate: block.endDate < today ? block.endDate : today })}>
            {block.archived ? t.study.unarchive : t.study.archive}
          </Chip>
          <Chip onClick={() => confirm(t.study.confirmDelete) && write({ type: 'remove', table: 'blocks', row: block })}>
            {t.tasks.remove}
          </Chip>
        </div>
      </div>
    </details>
  )
}
