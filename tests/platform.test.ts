import { expect, it } from 'vitest'
import { isNative } from '../src/platform'

it('keeps the browser on the web path and detects the Android bridge', () => {
  expect(isNative()).toBe(false)
  expect(isNative({ isNativePlatform: () => true })).toBe(true)
  expect(isNative({ isNativePlatform: () => false })).toBe(false)
})
