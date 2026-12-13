import { expect, it } from 'vitest'
import { burstSize, pile, surfaceY } from '../src/lib/coins'

it('scales the stack and tick heights by fraction of target, independent of entry count', () => {
  expect(pile(0)).toHaveLength(0)
  expect(pile(1 / 10000)).toHaveLength(1)
  expect(pile(500 / 1000)).toHaveLength(26)
  expect(pile(2)).toEqual(pile(1))
  expect(surfaceY(0.5)).toBe((surfaceY(0) + surfaceY(1)) / 2)
})
it('bounds the total to sixty coin instances, including a large burst', () => {
  expect(burstSize([1])).toBe(1)
  expect(burstSize([0.25])).toBe(1)
  expect(burstSize([500])).toBe(4)
  expect(
    pile(1).length + 3 + burstSize(Array(500).fill(1)),
  ).toBeLessThanOrEqual(60)
})
