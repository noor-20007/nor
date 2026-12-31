import { useState } from 'react'
import type { Weight } from '../../domain/types.ts'
import { t } from '../../i18n/ar.ts'

/** One series, so no legend: a 2px line with a tappable point per entry. */
export function WeightChart({ weights }: { weights: Weight[] }) {
  const [picked, setPicked] = useState<Weight | null>(null)
  const list = [...weights].sort((a, b) => a.date.localeCompare(b.date))
  if (!list.length) return <p className="text-sm text-muted">{t.weight.empty}</p>

  const min = Math.floor(Math.min(...list.map((w) => w.kg)) - 1)
  const max = Math.ceil(Math.max(...list.map((w) => w.kg)) + 1)
  const first = Date.parse(list[0].date)
  const span = Date.parse(list.at(-1)!.date) - first
  const x = (w: Weight) => 36 + (span ? (Date.parse(w.date) - first) / span : 0.5) * 292
  const y = (kg: number) => 10 + (1 - (kg - min) / (max - min)) * 120
  const shown = picked ?? list.at(-1)!

  return (
    <div>
      <p className="text-2xl font-bold" dir="ltr">{shown.kg} kg
        <span className="ms-2 text-sm font-normal text-muted">{shown.date}</span></p>
      <svg viewBox="0 0 340 150" className="w-full" style={{ direction: 'ltr' }} role="img" aria-label={t.weight.chart}>
        {[min, (min + max) / 2, max].map((kg) => (
          <g key={kg}>
            <line x1="36" x2="332" y1={y(kg)} y2={y(kg)} className="stroke-line" />
            <text x="30" y={y(kg) + 4} textAnchor="end" className="fill-muted text-[10px]">{Math.round(kg * 10) / 10}</text>
          </g>
        ))}
        <text x={x(list[0])} y="146" textAnchor={span ? 'start' : 'middle'} className="fill-muted text-[10px]">{list[0].date}</text>
        {span > 0 && <text x="332" y="146" textAnchor="end" className="fill-muted text-[10px]">{list.at(-1)!.date}</text>}
        <polyline fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-progress"
          points={list.map((w) => `${x(w)},${y(w.kg)}`).join(' ')} />
        {list.map((w) => (
          <g key={w.date} onClick={() => setPicked(w)} onMouseEnter={() => setPicked(w)}>
            <circle cx={x(w)} cy={y(w.kg)} r="12" fill="transparent" />
            <circle cx={x(w)} cy={y(w.kg)} r="4" strokeWidth="2" className="fill-progress stroke-surface" />
            <title>{`${w.date}: ${w.kg} kg`}</title>
          </g>
        ))}
      </svg>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted">{t.progress.table}</summary>
        <ul>{list.map((w) => <li key={w.date} dir="ltr">{w.date} · {w.kg} kg</li>)}</ul>
      </details>
    </div>
  )
}
