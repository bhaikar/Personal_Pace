import { nextRecoveryOwner } from '../lib/recovery'
import { isNative } from '../platform'
import { sessionStorageAdapter } from './mobile'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const client =
  z.url().safeParse(url).success && key
    ? createClient(url, key, {
        auth: {
          ...(isNative()
            ? { storage: sessionStorageAdapter, detectSessionInUrl: false }
            : {}),
          persistSession: true,
          autoRefreshToken: true,
          storageKey: 'pace-auth',
        },
      })
    : null
// Supabase can finish processing a reset link before React mounts.
export let recoveryOwner: string | null = null
if (client && !isNative())
  client.auth.onAuthStateChange((event, session) => {
    recoveryOwner = nextRecoveryOwner(recoveryOwner, event, session?.user.id)
  })
export function finishRecovery() {
  recoveryOwner = null
}

export function backend() {
  if (!client) throw new Error('Configure the Supabase project in .env.local.')
  return client
}
