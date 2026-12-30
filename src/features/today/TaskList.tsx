import { useState } from 'react'
import { Card } from '../../components/ui.tsx'
import type { Change } from '../../data/repo.ts'
import type { Task } from '../../domain/types.ts'
import { t } from '../../i18n/ar.ts'

export function TaskList({ tasks, date, write }: { tasks: Task[]; date: string; write: (c: Change) => void }) {
  const [title, setTitle] = useState('')
  return (
    <Card title={t.tasks.title}>
      <ul className="mb-2 space-y-1">
        {tasks.map((task) => (
          <li key={task.id} className="flex items-center gap-2">
            <label className="flex min-h-10 flex-1 items-center gap-2">
              <input type="checkbox" className="size-5 accent-accent" checked={task.done}
                onChange={() => write({ type: 'put', table: 'tasks', rows: [{ ...task, done: !task.done }] })} />
              <span className={task.done ? 'text-muted line-through' : ''}>{task.title}</span>
            </label>
            <button type="button" className="text-sm text-muted" onClick={() => write({ type: 'remove', table: 'tasks', row: task })}>
              {t.tasks.remove}
            </button>
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return
        write({ type: 'put', table: 'tasks', rows: [{ id: crypto.randomUUID(), title: title.trim(), date, done: false, goalId: null }] })
        setTitle('')
      }}>
        <input className="field min-w-0 flex-1" placeholder={t.tasks.add} aria-label={t.tasks.add}
          value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="button">{t.tasks.addButton}</button>
      </form>
    </Card>
  )
}
