import type { StudySession, Subject } from '../data/model'
import { dayKey, dayOffset } from './tasks'

export function studyTotals(rows: StudySession[], now: Date) {
  const start = dayKey(dayOffset(-((now.getDay() + 6) % 7), now)),
    today = dayKey(now)
  const days = new Map<string, number>(),
    bySubject = new Map<string | null, number>()
  let week = 0
  for (const r of rows) {
    if (r.deleted_at) continue
    const key = dayKey(new Date(r.started_at))
    days.set(key, (days.get(key) ?? 0) + r.duration_seconds)
    if (key >= start && key <= today) {
      week += r.duration_seconds
      bySubject.set(
        r.subject_id,
        (bySubject.get(r.subject_id) ?? 0) + r.duration_seconds,
      )
    }
  }
  let streak = 0,
    cursor = days.has(today) ? now : dayOffset(-1, now)
  while (days.has(dayKey(cursor))) {
    streak++
    cursor = dayOffset(-1, cursor)
  }
  const chart = Array.from({ length: 7 }, (_, i) => {
    const day = dayOffset(i - 6, now)
    return { day, seconds: days.get(dayKey(day)) ?? 0 }
  })
  return { week, today: days.get(today) ?? 0, streak, chart, bySubject }
}
export function weeklyProgress(subject: Subject, seconds: number) {
  return subject.weekly_target_minutes
    ? Math.min(1, seconds / (60 * subject.weekly_target_minutes))
    : null
}
export function examDays(date: string, now: Date) {
  return Math.round((Date.parse(date) - Date.parse(dayKey(now))) / 86400000)
}
export const minutes = (s: number) =>
  s > 0 && s < 60 ? '<1' : String(Math.floor(s / 60))
