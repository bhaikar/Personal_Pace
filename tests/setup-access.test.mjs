import { expect, it } from 'vitest'
import { AccessDenied, checkAccess, requireWritable } from '../scripts/setup-access.mjs'

it('requires a writable database session before publisher setup', () => {
  for (const row of [undefined, {}, { writable: false }, { writable: 'false' }]) {
    expect(() => requireWritable(row)).toThrow(AccessDenied)
  }
  expect(() => requireWritable({ writable: true })).not.toThrow()
})

it('reports the denied operation and only recognized permission labels', async () => {
  const response = Response.json({
    message: 'hidden',
    missing_permissions: ['api_keys:read', { permission: 'api_key_secrets.read' }, 'hidden'],
  }, { status: 403 })
  await expect(checkAccess(response, 'API key secret lookup')).rejects.toThrow(
    /^Supabase denied API key secret lookup \(403\)\. Missing permissions include API keys, API key secrets\.$/
  )
})

it('handles a non-JSON denial and leaves success responses for the caller', async () => {
  await expect(checkAccess(new Response('hidden', { status: 403 }), 'API key listing'))
    .rejects.toThrow(/API key listing .*organization role\.$/)
  await expect(checkAccess(new Response(null, { status: 401 }), 'database query'))
    .rejects.toThrow(/401/)
  const ok = Response.json({ value: 1 })
  await checkAccess(ok, 'database query')
  expect(ok.bodyUsed).toBe(false)
})
