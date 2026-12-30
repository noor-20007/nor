import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState } from 'react'
import { logicalDate } from '../domain/dates.ts'
import { defaultHabits, defaultSettings } from './defaults.ts'
import { applyChange, type Change, type Data, type Repo } from './repo.ts'

export const RepoContext = createContext<Repo | null>(null)
export const useRepo = () => useContext(RepoContext)!

export function useData() {
  const repo = useRepo()
  return useQuery({
    queryKey: ['data'],
    queryFn: async () => {
      const data = await repo.load()
      // also adds habits that a newer version of the app introduced
      const has = (key: string) => data.habits.some((h) => h.key === key && data.versions.some((v) => v.habitId === h.id))
      if (defaultHabits.every((d) => has(d.habit.key))) return data
      await repo.seed(defaultHabits, defaultSettings)
      return repo.load()
    },
  })
}

/** Optimistic writes, sent one at a time so that quick taps arrive in order. */
export function useWrite() {
  const repo = useRepo()
  const cache = useQueryClient()
  return useMutation({
    mutationKey: ['write'],
    scope: { id: 'write' },
    mutationFn: (change: Change) => repo.write(change),
    onMutate: async (change) => {
      await cache.cancelQueries({ queryKey: ['data'] })
      cache.setQueryData<Data>(['data'], (data) => data && applyChange(data, change))
    },
    onError: () => cache.invalidateQueries({ queryKey: ['data'] }),
  })
}

export function useImageUrl(path: string | null) {
  const repo = useRepo()
  return useQuery({
    queryKey: ['image', path],
    queryFn: () => repo.imageUrl(path!),
    enabled: !!path,
    staleTime: 50 * 60_000,
    refetchInterval: 50 * 60_000,
  })
}

/** Today's logical date, kept current while the app stays open. */
export function useToday(timezone: string, rollover: string) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 60_000)
    return () => clearInterval(id)
  }, [])
  return logicalDate(new Date(), timezone, rollover)
}
