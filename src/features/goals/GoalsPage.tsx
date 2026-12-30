import { useState } from 'react'
import { Chip, NumberField, TextField } from '../../components/ui.tsx'
import { useImageUrl, useRepo, useToday, useWrite } from '../../data/hooks.ts'
import type { Data } from '../../data/repo.ts'
import { goalPercent, goalStatus, timeElapsed } from '../../domain/goals.ts'
import { round1, versionFor } from '../../domain/scoring.ts'
import { CATEGORIES, type Goal, type GoalType } from '../../domain/types.ts'
import { t } from '../../i18n/ar.ts'

export function GoalsPage({ data }: { data: Data }) {
  const today = useToday(data.settings.timezone, data.settings.dayRollover)
  const { mutate: write } = useWrite()
  const add = () => write({
    type: 'put', table: 'goals', rows: [{
      id: crypto.randomUUID(), title: t.goals.newGoal, category: 'Personal', type: 'milestones',
      startValue: null, currentValue: null, targetValue: null, habitId: null,
      deadline: `${Math.max(2027, Number(today.slice(0, 4)))}-12-31`, imagePath: null,
    }],
  })
  return (
    <div className="space-y-4">
      {!data.goals.length && <p className="text-center text-muted">{t.goals.empty}</p>}
      {CATEGORIES.map((category) => {
        const goals = data.goals.filter((g) => g.category === category)
        return goals.length > 0 && (
          <section key={category} className="space-y-2">
            <h2 className="font-bold text-accent">{t.goals.categories[category]}</h2>
            {goals.map((goal) => <GoalCard key={goal.id} goal={goal} data={data} today={today} />)}
          </section>
        )
      })}
      <button type="button" className="button w-full" onClick={add}>+ {t.goals.add}</button>
    </div>
  )
}

function GoalCard({ goal, data, today }: { goal: Goal; data: Data; today: string }) {
  const { mutate: write } = useWrite()
  const repo = useRepo()
  const { data: image } = useImageUrl(goal.imagePath)
  const [milestone, setMilestone] = useState('')
  const [failed, setFailed] = useState(false)
  const save = (patch: Partial<Goal>) => write({ type: 'put', table: 'goals', rows: [{ ...goal, ...patch }] })

  const habit = data.habits.find((h) => h.id === goal.habitId)
  const pagesPerJuz = habit && versionFor(data.versions, habit.id, today)?.config.pagesPerJuz
  const linked = habit && { kind: habit.kind, logs: data.logs.filter((l) => l.habitId === habit.id) }
  const percent = goalPercent(goal, data.milestones, today, linked, pagesPerJuz)
  const elapsed = timeElapsed(goal, today)
  const status = percent === null ? null : goalStatus(percent, elapsed)
  const milestones = data.milestones.filter((m) => m.goalId === goal.id)
  // a study block with the same title shares its hours with the goal
  const block = data.blocks.find((b) => b.title === goal.title)
  const hours = block && data.studyLogs.filter((l) => l.blockId === block.id).reduce((a, l) => a + l.minutes, 0) / 60

  return (
    <details className="rounded-2xl bg-surface p-4 shadow-sm">
      <summary className="cursor-pointer space-y-2">
        <span className="font-bold">{goal.title}</span>
        {image && <img src={image} alt="" className="max-h-40 w-full rounded-xl object-cover" />}
        <span className="block h-2 rounded-full bg-line">
          <span className="block h-full rounded-full bg-progress" style={{ width: `${percent ?? 0}%` }} />
        </span>
        <span className="block text-sm text-muted">
          {percent === null ? t.goals.needsNumbers : t.goals.done(Math.round(percent))} · {t.goals.elapsed(Math.round(elapsed))}
          {status && <span className={status === 'behind' ? 'text-accent' : 'text-progress'}> · {t.goals.status[status]}</span>}
          {hours !== undefined && ` · ${t.study.total(round1(hours))}`}
        </span>
      </summary>

      <div className="mt-3 space-y-3 border-t border-line pt-3">
        <TextField label={t.study.title} value={goal.title} onSave={(title) => title && save({ title })} />
        <label className="flex items-center gap-2 text-sm">
          {t.study.category}
          <select className="field" value={goal.category} onChange={(e) => save({ category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t.goals.categories[c]}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          {t.goals.type}
          <select className="field" value={goal.type} onChange={(e) => save({ type: e.target.value as GoalType })}>
            {(Object.keys(t.goals.types) as GoalType[]).map((x) => <option key={x} value={x}>{t.goals.types[x]}</option>)}
          </select>
        </label>
        <TextField label={t.goals.deadline} type="date" value={goal.deadline} onSave={(deadline) => deadline && save({ deadline })} />

        {goal.type === 'habit' && (
          <label className="flex items-center gap-2 text-sm">
            {t.goals.habit}
            <select className="field" value={goal.habitId ?? ''} onChange={(e) => save({ habitId: e.target.value || null })}>
              <option value="">—</option>
              {data.habits.filter((h) => ['quran', 'check', 'count', 'reading', 'skincare'].includes(h.kind))
                .map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </label>
        )}
        {goal.type === 'number' && (
          <div className="flex flex-wrap gap-3">
            <NumberField label={t.goals.start} value={goal.startValue ?? undefined} onSave={(v) => save({ startValue: v ?? null })} />
            <NumberField label={t.goals.current} value={goal.currentValue ?? undefined} onSave={(v) => save({ currentValue: v ?? null })} />
          </div>
        )}
        {goal.type === 'count' && (
          <NumberField label={t.goals.current} value={goal.currentValue ?? undefined} onSave={(v) => save({ currentValue: v ?? null })} />
        )}
        {goal.type !== 'milestones' && (
          <NumberField label={goal.type === 'habit' && habit ? t.goals.targetFor(habit.kind) : t.goals.target}
            value={goal.targetValue ?? undefined} onSave={(v) => save({ targetValue: v ?? null })} />
        )}

        {goal.type === 'milestones' && (
          <div className="space-y-1">
            {milestones.map((m) => (
              <div key={m.id} className="flex items-center gap-2">
                <label className="flex min-h-10 flex-1 items-center gap-2">
                  <input type="checkbox" className="size-5 accent-accent" checked={!!m.doneAt}
                    onChange={() => write({ type: 'put', table: 'milestones', rows: [{ ...m, doneAt: m.doneAt ? null : today }] })} />
                  {m.title}
                </label>
                <NumberField label={t.settings.weight} value={m.weight}
                  onSave={(weight) => write({ type: 'put', table: 'milestones', rows: [{ ...m, weight: weight || 1 }] })} />
                <button type="button" className="text-sm text-muted"
                  onClick={() => write({ type: 'remove', table: 'milestones', row: m })}>{t.tasks.remove}</button>
              </div>
            ))}
            <form className="flex gap-2" onSubmit={(e) => {
              e.preventDefault()
              if (!milestone.trim()) return
              write({ type: 'put', table: 'milestones', rows: [{ id: crypto.randomUUID(), goalId: goal.id, title: milestone.trim(), weight: 1, dueDate: null, doneAt: null }] })
              setMilestone('')
            }}>
              <input className="field min-w-0 flex-1" aria-label={t.goals.milestone} placeholder={t.goals.milestone}
                value={milestone} onChange={(e) => setMilestone(e.target.value)} />
              <button className="button">{t.tasks.addButton}</button>
            </form>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-line px-3 text-sm">
            {t.settings.upload}
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              try {
                save({ imagePath: await repo.uploadImage(file, 'goal') })
                setFailed(false)
              } catch {
                setFailed(true)
              }
            }} />
          </label>
          <Chip onClick={() => confirm(t.goals.confirmDelete) && write({ type: 'remove', table: 'goals', row: goal })}>
            {t.tasks.remove}
          </Chip>
        </div>
        {failed && <p role="alert" className="text-sm text-accent">{t.settings.uploadFailed}</p>}
      </div>
    </details>
  )
}
