export function wallTime(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(at)
  const get = (part: string) =>
    Number(parts.find((p) => p.type === part)?.value)
  return Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
  )
}
export function difference(
  at: Date,
  zone: string,
  local = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const m = (wallTime(at, zone) - wallTime(at, local)) / 60000
  return m === 0
    ? 'Same time'
    : (m > 0 ? '+' : '−') +
        Math.floor(Math.abs(m) / 60) +
        'h' +
        (m % 60 ? ' ' + Math.abs(m % 60) + 'm' : '')
}
export function reorder<T>(values: T[], index: number, to: number) {
  const copy = [...values]
  copy.splice(to, 0, ...copy.splice(index, 1))
  return copy
}
