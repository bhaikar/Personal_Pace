import { z } from 'zod'

// Never echo response text, key metadata, or untrusted permission names.
const labels = new Map([
  ['database', 'Database'],
  ['apikeys', 'API keys'],
  ['apigatewaykeys', 'API keys'],
  ['apigatewaykeyssecret', 'API key secrets'],
  ['apikeysecrets', 'API key secrets'],
  ['projectsettings', 'Project settings'],
])

export class AccessDenied extends Error {}

// The list can include legacy rows with no UUID. Never interpolate those IDs.
// Keep the admin credential in this interactive process only.
export async function publisherAdminKey(request, project) {
  const entries = await request('/api-keys?reveal=false')
  const modern = entries.filter(k => k.type === 'secret')
  if (modern.length) {
    const entry = modern.find(k => z.uuid().safeParse(k.id).success)
    if (!entry) return
    const key = await request('/api-keys/' + entry.id + '?reveal=true')
    if (key?.id === entry.id && key.type === 'secret' &&
        typeof key.api_key === 'string' && /^sb_secret_[A-Za-z0-9_-]+$/.test(key.api_key)) {
      return key.api_key
    }
    return
  }
  // Only legacy service_role credentials are available in this project.
  const service = k => k.name === 'service_role' && (k.type === 'legacy' || k.type == null)
  if (!entries.some(service) || !entries.every(k =>
    service(k) || k.type === 'publishable' || k.name === 'anon')) return
  const legacy = (await request('/api-keys?reveal=true')).find(service)?.api_key
  if (typeof legacy !== 'string' || legacy.split('.').length !== 3) return
  try {
    const claims = JSON.parse(Buffer.from(legacy.split('.')[1], 'base64url').toString('utf8'))
    if (claims.role === 'service_role' && claims.ref === project) return legacy
  } catch {
    return
  }
}

export function requireWritable(accounts) {
  if (accounts?.writable !== true) {
    throw new AccessDenied('No writable database session. Select Database → Read and write before creating the publisher.')
  }
}

export async function checkAccess(response, target) {
  if (response.status === 401) {
    throw new AccessDenied('Supabase denied ' + target + ' (401). Check token validity and expiry.')
  }
  if (response.status !== 403) return
  const body = await response.json().catch(() => null)
  const missing = new Set()
  if (Array.isArray(body?.missing_permissions)) {
    for (const item of body.missing_permissions) {
      const name = typeof item === 'string' ? item : item?.permission ?? item?.name
      if (typeof name !== 'string') continue
      const id = name.toLowerCase().replace(/[ .:_-]/g, '').replace(/(readonly|readwrite|read|write)$/, '')
      if (labels.has(id)) missing.add(labels.get(id))
    }
  }
  const reason = missing.size ? 'Missing permissions include ' + [...missing].join(', ') + '.'
    : 'No recognized permission was reported. Check the selected project and your organization role.'
  throw new AccessDenied('Supabase denied ' + target + ' (403). ' + reason)
}
