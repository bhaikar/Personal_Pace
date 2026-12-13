import { it, expect, vi, afterEach } from 'vitest'
import { online, sessionStorageAdapter, watchDevice } from '../src/data/mobile'
const bridge = vi.hoisted(() => ({
  native: false,
  network: vi.fn(),
  app: vi.fn(),
  status: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  remove: vi.fn(),
}))
vi.mock('../src/platform', () => ({ isNative: () => bridge.native }))
vi.mock('@capacitor/app', () => ({ App: { addListener: bridge.app } }))
vi.mock('@capacitor/network', () => ({
  Network: { addListener: bridge.network, getStatus: bridge.status },
}))
vi.mock('@capacitor/preferences', () => ({ Preferences: bridge }))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  bridge.native = false
})

it('leaves browser connectivity alone', async () => {
  vi.stubGlobal('navigator', { onLine: true })
  await watchDevice()
  expect(online()).toBe(true)
  expect(bridge.network).not.toHaveBeenCalled()
})
it('wakes replay on reconnect and foreground, without trusting stale requests', async () => {
  bridge.native = true
  const dispatchEvent = vi.fn()
  vi.stubGlobal('window', { dispatchEvent })
  bridge.status.mockResolvedValue({ connected: false })
  await watchDevice()
  expect(online()).toBe(false)
  const network = bridge.network.mock.calls[0][1] as (state: {
    connected: boolean
  }) => void
  const foreground = bridge.app.mock.calls[0][1] as (state: {
    isActive: boolean
  }) => void
  network({ connected: true })
  expect(online()).toBe(true)
  foreground({ isActive: true })
  network({ connected: true })
  await Promise.resolve()
  expect(online()).toBe(true)
  bridge.status.mockResolvedValue({ connected: true })
  foreground({ isActive: true })
  await Promise.resolve()
  expect(
    dispatchEvent.mock.calls.map(([event]) => (event as Event).type),
  ).toEqual(['offline', 'online', 'online', 'online'])
})
it('round trips the Supabase session through Preferences', async () => {
  await sessionStorageAdapter.setItem('pace-auth', 'test')
  expect(bridge.set).toHaveBeenCalledWith({ key: 'pace-auth', value: 'test' })
  bridge.get.mockResolvedValue({ value: 'test' })
  expect(await sessionStorageAdapter.getItem('pace-auth')).toBe('test')
  await sessionStorageAdapter.removeItem('pace-auth')
  expect(bridge.remove).toHaveBeenCalledWith({ key: 'pace-auth' })
})
