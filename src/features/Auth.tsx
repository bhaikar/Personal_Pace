import { useEffect, useState } from 'react'
import { ArrowRight, Layers2 } from 'lucide-react'
import { z } from 'zod'
import { isNative } from '../platform'
import { online, sessionStorageAdapter } from '../data/mobile'
import { client, backend, finishRecovery, recoveryOwner } from '../data/client'
import { resetSchema } from '../lib/recovery'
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
  const [recovery, setRecovery] = useState<string | null>(recoveryOwner)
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
      setRecovery(recoveryOwner)
      if (session) setUser(session.user.id)
      else if (event !== 'SIGNED_OUT' && !online()) void cachedOwner()
      else setUser(null)
    })
    return () => {
      version++
      data.subscription.unsubscribe()
    }
  }, [])
  return {
    user,
    resetting: !!user && user === recovery,
    finish: () => {
      finishRecovery()
      setRecovery(null)
    },
  }
}
export function ResetPassword({ finish }: { finish: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  return (
    <main className="auth">
      <div className="auth-card">
        <Brand />
        {saved ? (
          <>
            <h1>Password updated</h1>
            <p>Use the new password to sign in on your other devices.</p>
            <button className="primary" onClick={finish}>
              Continue to Pace
            </button>
          </>
        ) : (
          <>
            <h1>Set a new password</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const form = e.currentTarget
                const parsed = resetSchema.safeParse(
                  Object.fromEntries(new FormData(form)),
                )
                if (!parsed.success) {
                  setError(parsed.error.issues[0].message)
                  return
                }
                setBusy(true)
                setError('')
                try {
                  const { error } = await backend().auth.updateUser({
                    password: parsed.data.password,
                  })
                  if (error) {
                    setError(error.message)
                    return
                  }
                  form.reset()
                  setSaved(true)
                } catch {
                  setError(
                    'Unable to update your password. Check your connection.',
                  )
                } finally {
                  setBusy(false)
                }
              }}
            >
              <label>
                New password
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
              <label>
                Confirm password
                <input
                  name="confirmation"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </label>
              {error && <p role="alert">{error}</p>}
              <button disabled={busy} className="primary">
                Update password
              </button>
              <button disabled={busy} type="button" onClick={finish}>
                Cancel
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  )
}
export function Auth() {
  const [forgot, setForgot] = useState(false)
  const [sent, setSent] = useState(false)
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  return (
    <main className="auth">
      <div className="auth-card">
        <Brand />
        <h1>{forgot ? 'Reset your password' : 'Your daily planner'}</h1>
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
              if (
                !z.email().safeParse(email.trim()).success ||
                (!forgot && !password)
              ) {
                setError(
                  forgot
                    ? 'Enter your email address.'
                    : 'Enter your email and password.',
                )
                return
              }
              setBusy(true)
              try {
                if (forgot) {
                  const { error } = await backend().auth.resetPasswordForEmail(
                    email.trim(),
                    { redirectTo: window.location.origin + '/' },
                  )
                  if (error) setError(error.message)
                  else setSent(true)
                  return
                }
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
                disabled={sent || busy}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {!forgot && (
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
            )}
            {error && <p role="alert">{error}</p>}
            {sent ? (
              <p role="status">
                If this email is registered, open the latest reset link on this
                computer and choose a new password.
              </p>
            ) : (
              <button className="primary" disabled={busy}>
                {forgot ? 'Email reset link' : 'Sign in'}{' '}
                <ArrowRight size={16} />
              </button>
            )}
            {!isNative() && (
              <button
                type="button"
                disabled={busy}
                className="quiet"
                onClick={() => {
                  setForgot(!forgot)
                  setSent(false)
                  setError('')
                  setPassword('')
                }}
              >
                {forgot ? 'Back to sign in' : 'Forgot password?'}
              </button>
            )}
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
