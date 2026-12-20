import { calendarMetadata, type CalendarSource } from '../data/calendar'
import { z } from 'zod'
import { dataSchema, type Change, type Data } from '../data/model'
export const backupSchema = z.object({
  app: z.literal('Pace'),
  version: z.literal(1),
  exported_at: z.iso.datetime(),
  data: dataSchema,
})
export function exportBackup(data: Data, sources: CalendarSource[] = []) {
  return {
    app: 'Pace',
    integrations: { calendar: calendarMetadata(sources) },
    version: 1,
    exported_at: new Date().toISOString(),
    data: {
      ...data,
      user_settings: data.user_settings.map(
        ({ user_id, settings, updated_at }) => ({
          user_id,
          settings,
          updated_at,
        }),
      ),
    },
  }
}
export function restoreChanges(input: unknown, owner: string): Change[] {
  const { data } = backupSchema.parse(input)
  for (const rows of Object.values(data)) {
    if (rows.some((row) => row.user_id !== owner))
      throw new Error('This backup belongs to a different account.')
    if (new Set(rows.map((row) => row.id)).size !== rows.length)
      throw new Error('Backup contains duplicate records.')
  }
  const tasks = new Map(data.tasks.map((t) => [t.id, t])),
    categories = new Set(data.categories.map((c) => c.id))
  const goals = new Set(data.goals.map((g) => g.id))
  for (const r of [...data.goal_checkins, ...data.milestones])
    if (!goals.has(r.goal_id))
      throw new Error('Backup references a missing goal.')
  for (const c of data.goal_checkins)
    if (c.task_id && !tasks.has(c.task_id))
      throw new Error('A check-in references a missing task.')
  for (const t of data.tasks) {
    if (t.goal_id && !goals.has(t.goal_id))
      throw new Error('A task references a missing goal.')
    if (t.category_id && !categories.has(t.category_id))
      throw new Error('A task references a missing category.')
    const visited = new Set<string>([t.id])
    let parent = t.parent_id
    while (parent) {
      if (visited.has(parent) || !tasks.has(parent))
        throw new Error('Invalid subtask relationship in backup.')
      visited.add(parent)
      parent = tasks.get(parent)!.parent_id
    }
  }
  if (data.focus_sessions.some((s) => !tasks.has(s.task_id)))
    throw new Error('A focus session references a missing task.')
  const lists = new Set(data.checklists.map((r) => r.id)),
    subjects = new Set(data.study_subjects.map((r) => r.id))
  if (data.checklist_items.some((r) => !lists.has(r.checklist_id)))
    throw new Error('Missing checklist in backup.')
  if (
    data.study_sessions.some((r) => r.subject_id && !subjects.has(r.subject_id))
  )
    throw new Error('Missing study subject in backup.')
  return [
    ...data.notes.map((row) => ({ table: 'notes' as const, row })),
    ...data.checklists.map((row) => ({ table: 'checklists' as const, row })),
    ...data.checklist_items.map((row) => ({
      table: 'checklist_items' as const,
      row,
    })),
    ...data.study_subjects.map((row) => ({
      table: 'study_subjects' as const,
      row,
    })),
    ...data.study_sessions.map((row) => ({
      table: 'study_sessions' as const,
      row,
    })),
    ...data.user_settings.map((row) => ({
      table: 'user_settings' as const,
      row,
    })),

    ...data.goals.map((row) => ({ table: 'goals' as const, row })),
    ...data.categories.map((row) => ({ table: 'categories' as const, row })),
    ...data.tasks.map((row) => ({ table: 'tasks' as const, row })),
    ...data.goal_checkins.map((row) => ({
      table: 'goal_checkins' as const,
      row,
    })),
    ...data.milestones.map((row) => ({ table: 'milestones' as const, row })),
    ...data.focus_sessions.map((row) => ({
      table: 'focus_sessions' as const,
      row,
    })),
  ]
}
