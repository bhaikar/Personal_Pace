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
    goal_id: uuid.nullable().default(null),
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
          Date.parse(t.planned_end) > Date.parse(t.planned_start)
      ),
    'End time must follow start time.'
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
export const goalSchema = base.extend({
  title: z.string().trim().min(1).max(300),
  description: z.string().nullable(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  unit: z.string().nullable(),
  target_value: z.number().positive(),
  start_date: z.iso.date(),
  target_date: z.iso.date().nullable(),
  status: z.enum(['active', 'completed', 'archived']),
  completed_at: instant.nullable(),
  created_at: instant,
})
export const checkinSchema = base.extend({
  goal_id: uuid,
  task_id: uuid.nullable(),
  value: z.number().positive(),
  note: z.string().nullable(),
  checked_at: instant,
})
export const milestoneSchema = base.extend({
  goal_id: uuid,
  title: z.string().trim().min(1).max(300),
  target_value: z.number().positive(),
  reached_at: instant.nullable(),
})
export const widgets = [
  'Today',
  'Goals',
  'Weather',
  'Clocks',
  'Timers',
  'Study',
  'Notes',
  'Checklists',
] as const
export const pomodoroSchema = z.object({
  focus: z.int().min(1).max(180),
  short: z.int().min(1).max(60),
  long: z.int().min(1).max(120),
  interval: z.int().min(1).max(20),
  autoBreak: z.boolean(),
  autoFocus: z.boolean(),
})
export const presetSchema = z.object({
  name: z.string().trim().min(1).max(100),
  seconds: z.int().positive().max(604800),
})
export const locationSchema = z.object({
  name: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
})
const zone = z.string().refine((timeZone) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone })
    return true
  } catch {
    return false
  }
})
export const presets = ['slate', 'terminal'] as const
export const themes = ['system', 'dark', 'light'] as const
export const accents = ['default', 'green', 'amber', 'cyan', 'blue'] as const
export const settingsSchema = z
  .object({
    noteWidgetOrder: z.array(uuid).refine((ids) => new Set(ids).size === ids.length),
    dailyFocusTarget: z.int().nonnegative().nullable(),
    preset: z.enum(presets),
    theme: z.enum(themes),
    accent: z.enum(accents),
    clocks: z.array(zone).refine((a) => new Set(a).size === a.length),
    hour12: z.boolean(),
    location: locationSchema.nullable(),
    fahrenheit: z.boolean(),
    pomodoro: pomodoroSchema,
    presets: z.array(presetSchema),
    layout: z
      .array(z.object({ name: z.enum(widgets), show: z.boolean() }))
      .refine(
        (a) =>
          a.length === widgets.length &&
          new Set(a.map((i) => i.name)).size === widgets.length
      ),
  })
  .partial()
  .extend({ _stamps: z.record(z.string(), instant).optional() })
  .passthrough()
export type Preferences = z.infer<typeof settingsSchema>
export const settingsRow = z
  .object({ user_id: uuid, settings: settingsSchema, updated_at: instant })
  .transform((r) => ({ ...r, id: r.user_id }))
const colored = base.extend({ color: categorySchema.shape.color.nullable() })
const pinned = colored.extend({ pinned: z.boolean(), created_at: instant })
const label = z.string().trim().min(1)
export const noteSchema = pinned.extend({
  title: z.string(),
  content: z.string(),
})
export const checklistSchema = pinned.extend({
  title: label,
  archived: z.boolean(),
})
export const itemSchema = base.extend({
  checklist_id: uuid,
  text: label,
  done: z.boolean(),
  position: z.number(),
})
export const subjectSchema = colored.extend({
  name: label,
  archived: z.boolean(),
  weekly_target_minutes: z.int().positive().max(2147483647).nullable(),
  exam_date: z.iso.date().nullable(),
})
export const studySchema = base.extend({
  started_at: instant,
  duration_seconds: sessionSchema.shape.duration_seconds,
  subject_id: uuid.nullable(),
  source: z.enum(['manual', 'timer', 'pomodoro']),
  note: z.string().nullable(),
})
export type Note = z.infer<typeof noteSchema>
export type Checklist = z.infer<typeof checklistSchema>
export type Item = z.infer<typeof itemSchema>
export type Subject = z.infer<typeof subjectSchema>
export type StudySession = z.infer<typeof studySchema>
export const fresh = (user_id: string) => ({
  user_id,
  id: crypto.randomUUID(),
  updated_at: new Date().toISOString(),
  deleted_at: null,
})
export type Goal = z.infer<typeof goalSchema>
export type Checkin = z.infer<typeof checkinSchema>
export type Milestone = z.infer<typeof milestoneSchema>
export type Task = z.infer<typeof taskSchema>
export type Category = z.infer<typeof categorySchema>
export type FocusSession = z.infer<typeof sessionSchema>
export const changeSchema = z.discriminatedUnion('table', [
  z.object({
    table: z.literal('notes'),
    row: noteSchema,
    base_at: instant.optional(),
  }),
  z.object({ table: z.literal('checklists'), row: checklistSchema }),
  z.object({ table: z.literal('checklist_items'), row: itemSchema }),
  z.object({ table: z.literal('study_subjects'), row: subjectSchema }),
  z.object({ table: z.literal('study_sessions'), row: studySchema }),
  z.object({ table: z.literal('user_settings'), row: settingsRow }),
  z.object({ table: z.literal('goals'), row: goalSchema }),
  z.object({ table: z.literal('goal_checkins'), row: checkinSchema }),
  z.object({ table: z.literal('milestones'), row: milestoneSchema }),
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
  notes: z.array(noteSchema).default([]),
  checklists: z.array(checklistSchema).default([]),
  checklist_items: z.array(itemSchema).default([]),
  study_subjects: z.array(subjectSchema).default([]),
  study_sessions: z.array(studySchema).default([]),
  user_settings: z.array(settingsRow).default([]),
  goals: z.array(goalSchema).default([]),
  goal_checkins: z.array(checkinSchema).default([]),
  milestones: z.array(milestoneSchema).default([]),
  tasks: z.array(taskSchema),
  categories: z.array(categorySchema),
  focus_sessions: z.array(sessionSchema),
})
export type Data = z.infer<typeof dataSchema>
export const empty = (): Data => ({
  notes: [],
  checklists: [],
  checklist_items: [],
  study_subjects: [],
  study_sessions: [],
  user_settings: [],
  goals: [],
  goal_checkins: [],
  milestones: [],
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
    goal_id: null,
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

export function dailyFocusTarget(settings?: Preferences) {
  return settings?.dailyFocusTarget === undefined
    ? 120
    : settings.dailyFocusTarget ?? 0
}
