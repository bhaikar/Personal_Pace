// Never echo response text, key metadata, or untrusted permission names.
const labels = new Map([
  ['database', 'Database'],
  ['apikeys', 'API keys'],
  ['apikeysecrets', 'API key secrets'],
  ['projectsettings', 'Project settings'],
])

export class AccessDenied extends Error {}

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
