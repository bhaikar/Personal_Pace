// Seven staggered columns, eight rows. The remaining four SVG instances
// are reserved for a burst in flight, even for a full jar.
const columns = [3, 2, 4, 1, 5, 0, 6]
export const surfaceY = (ratio: number) =>
  161 - 114 * Math.min(1, Math.max(0, ratio))

export function pile(ratio: number) {
  const count = Math.ceil(Math.max(0, Math.min(1, ratio)) * 56)
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / 7)
    const col = columns[i % 7]
    const jitter = Math.sin(i * 7) * 0.8
    return {
      x: 31 + col * 14 + (row % 2 ? 3 : 0) + jitter,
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
