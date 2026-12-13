import { expect, it } from 'vitest'
import { nextRecoveryOwner, resetSchema } from '../src/lib/recovery'
it('only opens password reset for a recovery session and clears it on account changes', () => {
  expect(nextRecoveryOwner(null, 'SIGNED_IN', 'owner')).toBeNull()
  expect(nextRecoveryOwner(null, 'PASSWORD_RECOVERY', 'owner')).toBe('owner')
  expect(nextRecoveryOwner('owner', 'INITIAL_SESSION', 'owner')).toBe('owner')
  expect(nextRecoveryOwner('owner', 'USER_UPDATED', 'owner')).toBe('owner')
  expect(nextRecoveryOwner('owner', 'SIGNED_IN', 'other')).toBeNull()
  expect(nextRecoveryOwner('owner', 'SIGNED_OUT')).toBeNull()
})
it('validates reset confirmation without changing spaces in the password', () => {
  const password = ' test only '
  expect(
    resetSchema.safeParse({ password, confirmation: password.trim() }).success,
  ).toBe(false)
  expect(
    resetSchema.safeParse({ password: 'short', confirmation: 'short' }).success,
  ).toBe(false)
  expect(resetSchema.parse({ password, confirmation: password }).password).toBe(
    password,
  )
})
