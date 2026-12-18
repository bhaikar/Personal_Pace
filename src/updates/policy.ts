import { z } from 'zod'

export const channels = ['production', 'beta'] as const
export type Channel = (typeof channels)[number]
export const envelope = z.strictObject({
  payload: z.string().min(1).max(4096),
  signature: z.base64().max(1024),
})
export const manifest = z.strictObject({
  app: z.literal('com.personal.pace'),
  channel: z.enum(channels),
  sequence: z.int().positive(),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  minimum: z.int().positive(),
  hash: z.string().regex(/^[a-f0-9]{64}$/),
  checksum: z.string().regex(/^[a-f0-9]{512}$/),
  sessionKey: z.string().regex(/^[A-Za-z0-9+/]{22}==:[A-Za-z0-9+/]{342}==$/),
})
export type Manifest = z.infer<typeof manifest>
function decode(value: string) {
  return Uint8Array.from(atob(value), c => c.charCodeAt(0))
}

export async function verify(value: unknown, publicKey: string, channel: Channel) {
  const { payload, signature } = envelope.parse(value)
  const key = await crypto.subtle.importKey('spki', decode(publicKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key,
    decode(signature), new TextEncoder().encode(payload))
  if (!valid) throw Error('Invalid release signature')
  const release = manifest.parse(JSON.parse(payload))
  if (release.channel !== channel) throw Error('Wrong channel')
  return release
}
export const releaseName = (r: Manifest) => r.version + '-' + r.channel + '.' + r.sequence

export function eligibility(r: Manifest, code: number, floor: number, rejected: string[]) {
  if (!Number.isSafeInteger(code) || r.minimum > code) return 'apk'
  if (r.sequence < floor || rejected.includes(r.hash)) return 'blocked'
  return 'ok'
}

export function checkDue(last: number, time: number, manual = false) {
  return manual || !last || time < last || time - last >= 900000
}
export function safeToSwitch(activeTimers: number, editing: boolean, visible: boolean) {
  return activeTimers === 0 && !editing && visible
}

export function afterBoot(trial: { id: string; hash: string } | null, current: string,
  failed: string | undefined, blocked: string[]) {
  if (!trial || (trial.id === current && failed !== trial.id)) return blocked
  return [...new Set([...blocked, trial.hash])]
}
