import { z } from 'zod'
import type { AuthChangeEvent } from '@supabase/supabase-js'

export const resetSchema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters.'),
    confirmation: z.string(),
  })
  .refine((input) => input.password === input.confirmation, {
    message: 'Passwords do not match.',
  })

export function nextRecoveryOwner(
  current: string | null,
  event: AuthChangeEvent,
  owner?: string,
) {
  if (!owner || event === 'SIGNED_OUT') return null
  if (event === 'PASSWORD_RECOVERY') return owner
  return current === owner ? owner : null
}
