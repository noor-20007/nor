import type { Session } from '@supabase/supabase-js'
import { useMutationState, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom'
import { supabase } from './data/client.ts'
import { RepoContext, useData } from './data/hooks.ts'
import { localRepo } from './data/localRepo.ts'
import { exportOverdue } from './data/reminder.ts'
import { supabaseRepo } from './data/supabaseRepo.ts'
import { GoalsPage } from './features/goals/GoalsPage.tsx'
import { LoginPage } from './features/auth/LoginPage.tsx'
import { ProgressPage } from './features/progress/ProgressPage.tsx'
import { SettingsPage } from './features/settings/SettingsPage.tsx'
import { TodayPage } from './features/today/TodayPage.tsx'
import { WeekPage } from './features/week/WeekPage.tsx'
import { t } from './i18n/ar.ts'

const Message = ({ children }: { children: React.ReactNode }) => (
  <div className="grid min-h-dvh place-items-center p-6 text-center">{children}</div>
)

export default function App() {
  const cache = useQueryClient()
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') cache.clear()
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [cache])

  const userId = session?.user.id
  const repo = useMemo(() => {
    if (supabase) return userId ? supabaseRepo(supabase, userId) : null
    return import.meta.env.DEV ? localRepo : null
  }, [userId])

  if (supabase && session === undefined) return <Message>{t.loading}</Message>
  if (supabase && !session) return <LoginPage client={supabase} />
  if (!repo) return <Message>{t.missingConfig}</Message>
  return (
    <RepoContext value={repo}>
      <BrowserRouter><Shell /></BrowserRouter>
    </RepoContext>
  )
}

function Shell() {
  const { data, isError, refetch } = useData()
  const writes = useMutationState({ filters: { mutationKey: ['write'] }, select: (m) => m.state.status })

  if (!data) {
    return (
      <Message>
        {isError
          ? <div className="space-y-3"><p>{t.loadError}</p><button className="button" onClick={() => refetch()}>{t.retry}</button></div>
          : t.loading}
      </Message>
    )
  }
  return (
    <>
      <main className="mx-auto max-w-2xl p-4 pb-24">
        {exportOverdue(data.logs.map((l) => l.date).sort()[0], new Date().toISOString().slice(0, 10)) && (
          <NavLink to="/settings" className="mb-4 block rounded-xl border border-accent p-3 text-center text-sm">{t.exportReminder}</NavLink>
        )}
        <Routes>
          <Route path="/week" element={<WeekPage data={data} />} />
          <Route path="/goals" element={<GoalsPage data={data} />} />
          <Route path="/progress" element={<ProgressPage data={data} />} />
          <Route path="/settings" element={<SettingsPage data={data} />} />
          <Route path="*" element={<TodayPage data={data} />} />
        </Routes>
      </main>
      {writes.at(-1) === 'error' && (
        <p role="alert" className="fixed inset-x-4 bottom-20 rounded-xl bg-accent p-3 text-center text-on-accent">{t.saveError}</p>
      )}
      <nav className="fixed inset-x-0 bottom-0 flex justify-around border-t border-line bg-surface px-2 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-sm sm:justify-center sm:gap-10">
        {([['/', t.nav.today], ['/week', t.nav.week], ['/goals', t.nav.goals], ['/progress', t.nav.progress], ['/settings', t.nav.settings]] as const).map(([to, label]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'font-bold text-accent' : 'text-muted')}>
            {label}
          </NavLink>
        ))}
      </nav>
    </>
  )
}
