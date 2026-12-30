import { useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { t } from '../../i18n/ar.ts'

export function LoginPage({ client }: { client: SupabaseClient }) {
  const [failed, setFailed] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const { error } = await client.auth.signInWithPassword({
      email: String(form.get('email')), password: String(form.get('password')),
    })
    setFailed(!!error)
  }
  return (
    <form onSubmit={submit} className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-3 p-4">
      <h1 className="text-center text-2xl font-bold text-accent">{t.login.title}</h1>
      <input className="field" name="email" type="email" dir="ltr" required autoComplete="username"
        placeholder={t.login.email} aria-label={t.login.email} />
      <input className="field" name="password" type="password" dir="ltr" required autoComplete="current-password"
        placeholder={t.login.password} aria-label={t.login.password} />
      <button className="button">{t.login.submit}</button>
      {failed && <p role="alert" className="text-center text-sm">{t.login.failed}</p>}
    </form>
  )
}
