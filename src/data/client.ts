import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const client =
  z.url().safeParse(url).success && key
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          storageKey: 'pace-auth',
        },
      })
    : null
export function backend() {
  if (!client) throw new Error('Configure the Supabase project in .env.local.')
  return client
}
