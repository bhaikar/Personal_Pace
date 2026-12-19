import { expect, it } from 'vitest'
import { AccessDenied, checkAccess, publisherAdminKey, requireWritable } from '../scripts/setup-access.mjs'

it('requires a writable database session before publisher setup', () => {
  for (const row of [undefined, {}, { writable: false }, { writable: 'false' }]) {
    expect(() => requireWritable(row)).toThrow(AccessDenied)
  }
  expect(() => requireWritable({ writable: true })).not.toThrow()
})

it('reports the denied operation and only recognized permission labels', async () => {
  const response = Response.json({
    message: 'hidden',
    missing_permissions: ['api_gateway_keys_read', { permission: 'api_gateway_keys_secret_read' }, 'hidden'],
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

const legacy = { name: 'service_role', type: 'legacy', id: null }
const modern = { name: 'default', type: 'secret', id: '22222222-2222-4222-8222-222222222222' }

it('reveals only the selected modern key when legacy entries precede it', async () => {
  const paths = []
  const result = await publisherAdminKey(async path => {
    paths.push(path)
    return paths.length === 1 ? [legacy, modern] : { ...modern, api_key: 'sb_secret_fixture' }
  }, 'pace')
  expect(paths).toEqual(['/api-keys?reveal=false', '/api-keys/' + modern.id + '?reveal=true'])
  expect(result).toBe('sb_secret_fixture')
})

it('uses the list on legacy-only projects and checks the project and role', async () => {
  for (const [ref, role] of [['pace','service_role'], ['other','service_role'], ['pace','anon']]) {
    const token = 'test.' + Buffer.from(JSON.stringify({ ref, role })).toString('base64url') + '.test'
    const paths = []
    const result = await publisherAdminKey(async path => {
      paths.push(path)
      return [paths.length === 1 ? legacy : { ...legacy, api_key: token }]
    }, 'pace')
    expect(paths).toEqual(['/api-keys?reveal=false', '/api-keys?reveal=true'])
    expect(result).toBe(ref === 'pace' && role === 'service_role' ? token : undefined)
  }
})

it('rejects invalid IDs, mismatched keys and public-only lists without broader lookup', async () => {
  for (const entries of [[{ ...modern, id: null }, legacy], [{ type: 'publishable' }], [modern]]) {
    const result = await publisherAdminKey(async path => {
      if (path === '/api-keys?reveal=false') return entries
      expect(path).toBe('/api-keys/' + modern.id + '?reveal=true')
      return { ...modern, id: 'different', api_key: 'sb_secret_fixture' }
    }, 'pace')
    expect(result).toBeUndefined()
  }
})
