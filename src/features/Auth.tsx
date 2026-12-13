import { useEffect, useState } from 'react'
import { ArrowRight, Layers2 } from 'lucide-react'
import { z } from 'zod'
import { isNative } from '../platform'
import { online, sessionStorageAdapter } from '../data/mobile'
import { client } from '../data/client'
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <Layers2 size={24} />
      </span>
      Pace
    </div>
  )
}
export function useIdentity() {
  const [user, setUser] = useState<string | null>()
  useEffect(() => {
    if (!client) {
      setUser(null)
      return
    }
    let version = 0
    const cachedOwner = async () => {
      const current = ++version
      try {
        const raw = isNative()
          ? await sessionStorageAdapter.getItem('pace-auth')
          : localStorage.getItem('pace-auth')
        const owner = z
          .object({ user: z.object({ id: z.uuid() }) })
          .parse(JSON.parse(raw ?? 'null')).user.id
        if (current === version) setUser(owner)
      } catch {
        if (current === version) setUser(null)
      }
    }
    if (!online()) void cachedOwner()
    const { data } = client.auth.onAuthStateChange((event, session) => {
      version++
      if (session) setUser(session.user.id)
      else if (event !== 'SIGNED_OUT' && !online()) void cachedOwner()
      else setUser(null)
    })
    return () => {
      version++
      data.subscription.unsubscribe()
    }
  }, [])
  return user
}
export function Auth() {
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  return (
    <main className="auth">
      <div className="auth-card">
        <Brand />
        <h1>Your daily planner</h1>
        <div className="auth-landscape" aria-hidden="true">
          <div className="sun-art">
            <i />
            <b />
            <span />
          </div>
        </div>
        {client ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setError('')
              if (!z.email().safeParse(email.trim()).success || !password) {
                setError('Enter your email and password.')
                return
              }
              setBusy(true)
              try {
                const result = await client!.auth.signInWithPassword({
                  email: email.trim(),
                  password,
                })
                if (result.error) setError(result.error.message)
              } catch {
                setError('Could not reach Supabase. Check your connection.')
              } finally {
                setBusy(false)
              }
            }}
          >
            <label>
              Email
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              Sign in <ArrowRight size={16} />
            </button>
          </form>
        ) : (
          <p>
            Connect your Supabase project to open Pace. Set{' '}
            <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> using the setup steps in the
            README, then restart or redeploy.
          </p>
        )}
      </div>
    </main>
  )
}
