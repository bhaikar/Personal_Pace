import { describe, it, expect } from 'vitest'
import { newTask, recurrence } from '../src/data/model'
import { dayKey, group, inPlanner, nextOccurrence } from '../src/lib/tasks'
const date = new Date(2026, 2, 7, 10)
const task = {
  ...newTask(crypto.randomUUID()),
  title: 'Read',
  due_at: date.toISOString(),
}
describe('smart groups', () => {
  it('uses local calendar days, including overdue and unscheduled tasks', () => {
    expect(group(task, date)).toBe('Today')
    expect(group(task, new Date(2026, 2, 8))).toBe('Overdue')
    expect(group(task, new Date(2026, 2, 6))).toBe('Upcoming')
    expect(group({ ...task, due_at: null }, date)).toBe('Someday')
  })
  it('hides finished and deleted tasks and wakes snoozes', () => {
    expect(group({ ...task, status: 'done' }, date)).toBeNull()
    expect(group({ ...task, deleted_at: date.toISOString() }, date)).toBeNull()
    const snoozed = {
      ...task,
      status: 'snoozed' as const,
      snoozed_until: new Date(2026, 2, 8).toISOString(),
    }
    expect(group(snoozed, date)).toBe('Snoozed')
    expect(inPlanner(snoozed, date)).toBe(false)
    expect(group(snoozed, new Date(2026, 2, 8))).toBe('Overdue')
  })
})
describe('recurrence', () => {
  it.each([
    ['daily', '2026-03-08'],
    ['weekly', '2026-03-14'],
    ['FREQ=WEEKLY;BYDAY=MO', '2026-03-09'],
  ])('advances %s', (rule, expected) => {
    const next = nextOccurrence({ ...task, repeat_rule: rule }, date)!
    expect(dayKey(new Date(next.due_at!))).toBe(expected)
    expect(new Date(next.due_at!).getHours()).toBe(10)
    expect(next.id).toBe(
      nextOccurrence({ ...task, repeat_rule: rule }, date)?.id,
    )
  })
  it('honors COUNT and UNTIL', () => {
    const next = nextOccurrence(
      { ...task, repeat_rule: 'FREQ=DAILY;COUNT=2' },
      date,
    )!
    expect(next.repeat_rule).toContain('COUNT=1')
    expect(nextOccurrence(next, date)).toBeNull()
    expect(
      nextOccurrence(
        { ...task, repeat_rule: 'FREQ=DAILY;UNTIL=20260307T100000Z' },
        date,
      ),
    ).toBeNull()
  })
})

describe('custom repeat inputs', () => {
  it('accepts common RRULEs and rejects non-advancing intervals', () => {
    expect(recurrence.safeParse('FREQ=WEEKLY;BYDAY=MO,FR').success).toBe(true)
    expect(recurrence.safeParse('FREQ=DAILY;INTERVAL=0').success).toBe(false)
    expect(recurrence.safeParse('FREQ=DAILY;COUNT=-1').success).toBe(false)
  })
})
