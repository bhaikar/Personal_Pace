import { afterEach, expect, it, vi } from 'vitest'
import type { Manifest } from '../src/updates/policy'

const mocks = vi.hoisted(() => ({
  arm: vi.fn(), load: vi.fn(), download: vi.fn(), install: vi.fn(), reset: vi.fn(),
  changed: vi.fn(), signedUrl: vi.fn(), confirm: vi.fn(),
  device: { cold: false, manifestKey: '' },
  bundle: { id: 'verified', version: '1.1.0-beta.5', checksum: 'f'.repeat(64), status: 'pending' },
}))
vi.mock('@capacitor/core', () => ({
  registerPlugin: () => ({
    info: async () => mocks.device, arm: mocks.arm, confirmed: mocks.confirm,
  }),
}))
vi.mock('@capacitor/app', () => ({
  App: {
    getInfo: async () => ({ id: 'com.personal.pace', build: '3' }),
    addListener: mocks.changed,
  },
}))
vi.mock('@capgo/capacitor-updater', () => ({
  CapacitorUpdater: {
    notifyAppReady: async () => ({ bundle: { id: 'builtin' } }),
    getFailedUpdate: async () => null,
    current: async () => ({ bundle: { id: 'builtin' } }),
    list: async () => ({ bundles: [mocks.bundle] }),
    download: mocks.download, set: mocks.install, reset: mocks.reset,
  },
}))
vi.mock('../src/data/client', () => ({
  backend: () => ({ storage: { from: () => ({
    download: mocks.load, createSignedUrl: mocks.signedUrl,
  }) } }),
}))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  vi.clearAllMocks()
})

it('stages once, preserves timers and drafts, and rejects a redirected artifact', async () => {
  const storage = Object.create(null) as Record<string, string>
  Object.defineProperties(storage, {
    setItem: { value: (k: string, v: string) => { storage[k] = v } },
    getItem: { value: (k: string) => storage[k] ?? null },
    removeItem: { value: (k: string) => { delete storage[k] } },
  })
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('document', {
    hidden: false, body: {}, querySelector: () => null, querySelectorAll: () => [],
  })
  vi.stubGlobal('window', new EventTarget())
  const pair = await crypto.subtle.generateKey({
    name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
  }, true, ['sign', 'verify'])
  const base64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  mocks.device.manifestKey = base64(await crypto.subtle.exportKey('spki', pair.publicKey))
  const release: Manifest = {
    app: 'com.personal.pace', version: '1.1.0', minimum: 3, sequence: 5, channel: 'beta',
    checksum: 'a'.repeat(512), hash: mocks.bundle.checksum,
    sessionKey: 'A'.repeat(22) + '==:' + 'B'.repeat(342) + '==',
  }
  const payload = JSON.stringify(release)
  const signature = base64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey,
    new TextEncoder().encode(payload)))
  mocks.load.mockResolvedValue({ data: new Blob([JSON.stringify({ payload, signature })]) })
  mocks.signedUrl.mockResolvedValueOnce({ data: { signedUrl: 'https://example.org/test.zip' } })
    .mockImplementation(async (path: string) => ({
      data: { signedUrl: 'https://lbmddwfgkpyasseczzoc.supabase.co/storage/v1/object/sign/pace-updates/' + path },
    }))
  mocks.download.mockResolvedValue(mocks.bundle)
  storage['pace-ota-channel'] = 'beta'
  storage['pace-ota-last-beta'] = String(Date.now())
  const { initialize, check, activate } = await import('../src/updates/runtime')
  await initialize()
  await check()
  expect(mocks.load).not.toHaveBeenCalled()
  await check(true)
  expect(mocks.download).not.toHaveBeenCalled()
  await check(true)
  await check(true)
  expect(mocks.download).toHaveBeenCalledTimes(1)
  expect(mocks.install).not.toHaveBeenCalled()
  storage['pace-timers-owner'] = '[{"kind":"pomodoro","end":null}]'
  await activate(false)
  await activate(true)
  expect(mocks.reset).not.toHaveBeenCalled()
  delete storage['pace-timers-owner']
  storage['pace-draft-owner-note'] = '{}'
  await activate(false)
  expect(mocks.arm).not.toHaveBeenCalled()
  delete storage['pace-draft-owner-note']
  await activate(false)
  expect(mocks.arm).toHaveBeenCalledWith({ id: 'verified' })
  expect(mocks.install).toHaveBeenCalledOnce()
  expect(JSON.parse(storage['pace-ota-trial'])).toEqual({ id: 'verified', hash: release.hash })
})
