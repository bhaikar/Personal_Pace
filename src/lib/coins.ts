// Eight staggered rows leave room for three overflow coins and four in flight.
const columns = [3, 2, 4, 1, 5, 0, 6, 2.5, 3.5, 1.5, 4.5, 0.5, 5.5]
export const surfaceY = (ratio: number) =>
  161 - 114 * Math.min(1, Math.max(0, ratio))

export function pile(ratio: number) {
  const count = Math.ceil(Math.max(0, Math.min(1, ratio)) * 52)
  return Array.from({ length: count }, (_, i) => {
    const slot = i % columns.length
    const row = 2 * Math.floor(i / columns.length) + Number(slot >= 7)
    const col = columns[slot]
    const jitter = Math.sin(i * 7) * 0.8
    return {
      x: 29 + col * 15 + jitter,
      y: 153 - row * 14 + jitter + Math.abs(col - 3) * 0.38,
    }
  })
}

export function burstSize(values: number[]) {
  return Math.min(
    4,
    values.reduce((n, amount) => n + Math.min(4, Math.ceil(amount)), 0),
  )
}
