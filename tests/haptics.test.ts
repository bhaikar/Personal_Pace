import { expect, it, vi } from 'vitest'
import { feedback } from '../src/haptics'

const bridge = vi.hoisted(() => ({
  native: false,
  impact: vi.fn(async () => {}),
}))
vi.mock('../src/platform', () => ({ isNative: () => bridge.native }))
vi.mock('@capacitor/haptics', () => ({
  Haptics: bridge,
  ImpactStyle: { Heavy: 'heavy', Medium: 'medium', Light: 'light' },
}))

it('picks one impact per event and respects platform and settings', () => {
  const getItem = vi.fn(() => 'on')
  vi.stubGlobal('localStorage', { getItem })
  feedback(true, true)
  expect(bridge.impact).not.toHaveBeenCalled()
  bridge.native = true
  feedback(false, false)
  feedback(false, true)
  feedback(true, true)
  getItem.mockReturnValue('off')
  feedback(true, true)
  expect(bridge.impact.mock.calls).toEqual([
    [{ style: 'light' }],
    [{ style: 'medium' }],
    [{ style: 'heavy' }],
  ])
  vi.unstubAllGlobals()
})
