import { useState, type ReactNode } from 'react'

export function Card({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-surface p-4 shadow-sm">
      <header className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-bold">{title}</h2>
        {note && <span className="text-sm text-muted">{note}</span>}
      </header>
      {children}
    </section>
  )
}

export function Chip({ on, onClick, children }: { on?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={!!on}
      onClick={onClick}
      className={`min-h-10 rounded-full border px-3 text-sm ${on ? 'border-accent bg-accent text-on-accent' : 'border-line'}`}
    >
      {children}
    </button>
  )
}

/** Saves when the field loses focus or on Enter; empty clears the value. */
export function NumberField({ label, value, onSave, max }: {
  label: string; value: number | undefined; onSave: (n: number | undefined) => void; max?: number
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft === null) return
    const n = Number(draft)
    if (draft === '') onSave(undefined)
    else if (Number.isFinite(n) && n >= 0) onSave(max ? Math.min(n, max) : n)
    setDraft(null)
  }
  return (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <input
        type="number" inputMode="decimal" min={0} max={max} step="any" className="field w-20"
        value={draft ?? value ?? ''}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    </label>
  )
}

/** Text or date input that saves when it loses focus. */
export function TextField({ label, value, onSave, type = 'text', multiline }: {
  label: string; value: string; onSave: (v: string) => void; type?: 'text' | 'date'; multiline?: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const props = {
    value: draft ?? value,
    onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
    onBlur: () => {
      if (draft !== null && draft !== value) onSave(draft.trim())
      setDraft(null)
    },
  }
  return (
    <label className={`flex gap-2 text-sm ${multiline ? 'flex-col' : 'items-center'}`}>
      {label}
      {multiline
        ? <textarea rows={3} className="field py-2" {...props} />
        : <input type={type} className="field min-w-0 flex-1" {...props} />}
    </label>
  )
}
