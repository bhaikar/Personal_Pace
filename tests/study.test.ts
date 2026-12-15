import { expect, it } from 'vitest'
import { fresh } from '../src/data/model'
import { studyTotals, weeklyProgress, examDays } from '../src/lib/study'
import { start, session } from '../src/lib/timers'
import { merge } from '../src/data/queue'
import { empty } from '../src/data/model'
const owner = crypto.randomUUID(),
  subject = {
    ...fresh(owner),
    name: 'Math',
    weekly_target_minutes: 40,
    exam_date: null,
    archived: false,
    color: null,
  }
it('counts local days across Monday and excludes deleted sessions', () => {
  const now = new Date(2026, 11, 14, 12)
  const rows = [14, 13, 12, 10].map((d) => ({
    ...fresh(owner),
    subject_id: subject.id,
    started_at: new Date(2026, 11, d, 11).toISOString(),
    duration_seconds: 1200,
    source: 'manual' as const,
    note: null,
  }))
  const totals = studyTotals(
    [...rows, { ...rows[0], deleted_at: now.toISOString() }],
    now,
  )
  expect(totals).toMatchObject({ today: 1200, week: 1200, streak: 3 })
  expect(weeklyProgress(subject, totals.bySubject.get(subject.id)!)).toBe(0.5)
  expect(examDays('2026-12-16', now)).toBe(2)
})
it('keeps one timer session after restart and replay', () => {
  const run = start('study', 'Math', 0, { subject: subject.id }, 0)
  const entry = session(run, owner, 9500)
  const restored = session({ ...run }, owner, 9500)
  const data = merge(merge(empty(), entry), restored)
  expect(data.study_sessions).toHaveLength(1)
  expect(data.study_sessions[0]).toMatchObject({
    source: 'timer',
    subject_id: subject.id,
    duration_seconds: 9,
  })
})
