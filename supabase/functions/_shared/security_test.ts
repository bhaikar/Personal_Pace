import assert from 'node:assert/strict'
import { allowed } from './security.ts'
import { seal, unseal } from './vault.ts'
Deno.test('origins must match exactly', () => {
  assert(allowed('https://localhost'))
  assert(!allowed('http://localhost:5173.evil.example'))
  assert(!allowed('null'))
  assert(allowed('https://pace.example', 'https://pace.example'))
})
Deno.test('vault binds encrypted URLs to one owner and source', async () => {
  Deno.env.set(
    'PACE_INTEGRATIONS_KEY',
    btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))),
  )
  const input = 'https://example.org/private'
  const a = await seal(input, 'a:1')
  assert(!a.includes(input))
  assert.notEqual(a, await seal(input, 'a:1'))
  assert.equal(await unseal(a, 'a:1'), input)
  await assert.rejects(unseal(a, 'a:2'))
  await assert.rejects(unseal(a, 'b:1'))
})
