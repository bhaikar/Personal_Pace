import { cancelPending } from '../src/lib/timers'
import { expect, it } from 'vitest'
import {
  start,
  display,
  toggle,
  advance,
  defaults,
  session,
} from '../src/lib/timers'
it('keeps due inexact notifications and cancels only superseded future alarms', () => {
  expect(cancelPending(1000, false, 1001)).toBe(false)
  expect(cancelPending(1000, false, 1000)).toBe(false)
  expect(cancelPending(1100, false, 1000)).toBe(true)
  expect(cancelPending(1100, true, 1000)).toBe(false)
})
const owner = crypto.randomUUID(),
  subject = crypto.randomUUID()
it('uses absolute deadlines and excludes pauses from a stopwatch', () => {
  const t = start('countdown', 'Tea', 240, {}, 0)
  expect(display(t, 215555)).toBe(24445)
  expect(advance(t, owner, 400000).next).toBeNull()
  const s = start('watch', 'Watch', 0, {}, 0)
  expect(display(toggle(toggle(s, 4000), 9000), 12000)).toBe(7000)
})
it('advances across sleep with short and long breaks and no duplicate work IDs', () => {
  const r = start(
    'pomodoro',
    'Test',
    0,
    {
      subject,
      config: {
        ...defaults,
        focus: 1,
        short: 1,
        interval: 2,
        autoBreak: true,
        autoFocus: true,
      },
    },
    0,
  )
  const result = advance(r, owner, 190000)
  expect(result.next).toMatchObject({
    phase: 'long',
    completed: 2,
    end: 1080000,
  })
  expect(result.changes.map((c) => c.row.id)).toEqual(
    advance(r, owner, 190000).changes.map((c) => c.row.id),
  )
  expect(new Set(result.changes.map((c) => c.row.id)).size).toBe(2)
  expect(result.changes[0]).toMatchObject({
    table: 'study_sessions',
    row: { duration_seconds: 60, source: 'pomodoro' },
  })
})
it('waits for manual break, logs task focus and stops at pause', () => {
  const r = start('pomodoro', 'Task', 0, { task: subject }, 0)
  expect(advance(r, owner, 1600000).next).toMatchObject({
    phase: 'short',
    end: null,
  })
  expect(session(toggle(r, 5500), owner, 9000)[0]).toMatchObject({
    table: 'focus_sessions',
    row: { duration_seconds: 5 },
  })
})
