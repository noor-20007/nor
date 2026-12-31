import { useEffect, useRef, useState } from 'react'
import { weekColumns } from '../../domain/progress.ts'
import { t } from '../../i18n/ar.ts'

export interface Cell { level: number; label: string; excused?: boolean }

/** A year as week columns; tap or hover a day to read it. Time runs left to right. */
export function Heatmap({ dates, cell, today, startDay, title, showExcused }: {
  dates: string[]; cell: (date: string) => Cell; today: string; startDay: number; title: string; showExcused?: boolean
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // bring the current week into view on narrow screens
    scroller.current?.querySelector('[data-today]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [dates[0]])
  return (
    <div>
      <div ref={scroller} dir="ltr" className="overflow-x-auto pb-2" role="group" aria-label={title}>
        <div className="flex w-max gap-[3px]">
          {weekColumns(dates, startDay).map((week, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {week.map((date, j) => {
                if (!date) return <span key={j} className="size-3.5" />
                const { level, label, excused } = cell(date)
                const text = `${date}: ${label}`
                return (
                  <button key={date} type="button" title={text} aria-label={text} data-today={date === today || undefined}
                    onClick={() => setPicked(text)} onMouseEnter={() => setPicked(text)}
                    className={`heat heat-${level} ${excused ? 'heat-excused' : ''} ${date === today ? 'outline-2 outline-accent' : ''}`} />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="min-h-5 text-sm" dir="auto">{picked}</p>
      <p className="flex items-center gap-1 text-xs text-muted">
        {t.progress.less}
        {[0, 1, 2, 3, 4].map((n) => <span key={n} className={`heat heat-${n}`} />)}
        {t.progress.more}
        {showExcused && <><span className="heat heat-0 heat-excused ms-3" /> {t.day.excused}</>}
      </p>
    </div>
  )
}
