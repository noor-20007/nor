import { Card, Chip } from '../../components/ui.tsx'
import { useWrite } from '../../data/hooks.ts'
import type { Settings } from '../../domain/types.ts'
import { t } from '../../i18n/ar.ts'

export function GymPatterns({ patterns }: { patterns: Settings['gymPatterns'] }) {
  const { mutate: write } = useWrite()
  return (
    <Card title={t.gym.patterns}>
      {(['A', 'B'] as const).map((name) => (
        <div key={name} className="mb-2 flex flex-wrap items-center gap-2">
          <span className="w-6 font-bold">{name}</span>
          {[6, 0, 1, 2, 3, 4, 5].map((d) => (
            <Chip key={d} on={patterns[name].includes(d)}
              onClick={() => write({
                type: 'settings',
                patch: {
                  gymPatterns: {
                    ...patterns,
                    [name]: patterns[name].includes(d) ? patterns[name].filter((x) => x !== d) : [...patterns[name], d],
                  },
                },
              })}>
              {t.weekdays[d]}
            </Chip>
          ))}
        </div>
      ))}
    </Card>
  )
}
