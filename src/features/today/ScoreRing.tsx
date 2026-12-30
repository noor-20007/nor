import { t } from '../../i18n/ar.ts'

export function ScoreRing({ score }: { score: number | null }) {
  const length = 2 * Math.PI * 52
  return (
    <div className="relative size-32 shrink-0" role="img"
      aria-label={`${t.day.score}: ${score === null ? t.day.notLogged : Math.round(score)}`}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="12" className="stroke-line" />
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="12" strokeLinecap="round"
          className="stroke-progress transition-[stroke-dashoffset]"
          strokeDasharray={length} strokeDashoffset={length * (1 - (score ?? 0) / 100)} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-3xl font-bold">
        {score === null ? '–' : Math.round(score)}
      </span>
    </div>
  )
}
