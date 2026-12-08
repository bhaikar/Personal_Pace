import { z } from 'zod'
import { RRule } from 'rrule'

const instant = z.iso.datetime({ offset: true })
const uuid = z.uuid()
const base = z.object({
  id: uuid,
  user_id: uuid,
  updated_at: instant,
  deleted_at: instant.nullable(),
})
export const recurrence = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => {
    if (['none', 'daily', 'weekly'].includes(value)) return true
    if (!/(^|;|RRULE:)FREQ=/i.test(value) || /[\r\n]/.test(value)) return false
    try {
      const { options } = RRule.fromString(value.toUpperCase())
      return (
        Number.isInteger(options.interval) &&
        options.interval > 0 &&
        (options.count === null ||
          (Number.isInteger(options.count) && options.count > 0))
      )
    } catch {
      return false
    }
  }, 'Enter a repeat rule such as FREQ=WEEKLY;BYDAY=MO,FR.')
export const taskSchema = base
  .extend({
    title: z.string().trim().min(1, 'Enter a title.').max(300),
    notes: z.string(),
    due_at: instant.nullable(),
    priority: z.enum(['low', 'med', 'high']),
    category_id: uuid.nullable(),
    status: z.enum(['todo', 'done', 'snoozed']),
    snoozed_until: instant.nullable(),
    repeat_rule: recurrence,
    parent_id: uuid.nullable(),
    top_priority_date: z.iso.date().nullable(),
    planned_start: instant.nullable(),
    planned_end: instant.nullable(),
    completed_at: instant.nullable(),
    created_at: instant,
  })
  .refine(
    (t) =>
      (!t.planned_start && !t.planned_end) ||
      Boolean(
        t.planned_start &&
        t.planned_end &&
        Date.parse(t.planned_end) > Date.parse(t.planned_start),
      ),
    'End time must follow start time.',
  )
export const categorySchema = base.extend({
  name: z.string().trim().min(1).max(80),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
})
export const sessionSchema = base.extend({
  task_id: uuid,
  started_at: instant,
  duration_seconds: z.number().int().positive().max(2147483647),
})
export type Task = z.infer<typeof taskSchema>
export type Category = z.infer<typeof categorySchema>
export type FocusSession = z.infer<typeof sessionSchema>
export const changeSchema = z.discriminatedUnion('table', [
  z.object({
    table: z.literal('tasks'),
    row: taskSchema,
    if_absent: z.boolean().optional(),
  }),
  z.object({ table: z.literal('categories'), row: categorySchema }),
  z.object({ table: z.literal('focus_sessions'), row: sessionSchema }),
])
export type Change = z.infer<typeof changeSchema>
export type Table = Change['table']
export const dataSchema = z.object({
  tasks: z.array(taskSchema),
  categories: z.array(categorySchema),
  focus_sessions: z.array(sessionSchema),
})
export type Data = z.infer<typeof dataSchema>
export const empty = (): Data => ({
  tasks: [],
  categories: [],
  focus_sessions: [],
})
export const newTask = (user_id: string): Task => {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    user_id,
    title: '',
    notes: '',
    due_at: null,
    priority: 'med',
    category_id: null,
    status: 'todo',
    snoozed_until: null,
    repeat_rule: 'none',
    parent_id: null,
    top_priority_date: null,
    planned_start: null,
    planned_end: null,
    completed_at: null,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  }
}
