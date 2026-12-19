import { it, expect } from 'vitest'
import { checkPrevious } from '../scripts/previous-release.mjs'

const pointer = (sequence, channel = 'beta') => ({
  data: new Blob([JSON.stringify({
    payload: JSON.stringify({ app: 'com.personal.pace', channel, sequence }),
    signature: 'fixture',
  })], { type: 'application/json' }),
  error: null,
})

it('reads the previous Supabase Storage Blob before a second publish', async () => {
  await expect(checkPrevious(pointer(16), 'beta', 17)).resolves.toBe(true)
  await expect(checkPrevious(pointer(15, 'production'), 'production', 18)).resolves.toBe(true)
})

it('allows only insert on an absent pointer and fails closed on access errors', async () => {
  const failure = statusCode => ({ error: { statusCode }, data: null })
  await expect(checkPrevious(failure('404'), 'beta', 1)).resolves.toBe(false)
  await expect(checkPrevious(failure('400'), 'beta', 1)).resolves.toBe(false)
  await expect(checkPrevious(failure('403'), 'beta', 2)).rejects.toThrow()
})

it('refuses stale, malformed and cross-channel pointers', async () => {
  for (const value of [pointer(17), pointer(20), pointer('1'), pointer(15, 'production'),
    { data: new Blob(['invalid']) }, { data: new Blob(['x'.repeat(8193)]) }]) {
    await expect(checkPrevious(value, 'beta', 17)).rejects.toThrow()
  }
})
