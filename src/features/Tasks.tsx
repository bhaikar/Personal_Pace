import { Input, Chip, Tabs, Panel, Button } from '../app/ui'
import { useState } from 'react'
import {
  CalendarDays,
  Check,
  Coins,
  ChevronDown,
  CornerDownRight,
  ListPlus,
  MoreHorizontal,
  Plus,
  Repeat2,
  Trash2,
} from 'lucide-react'
import { taskSchema, type Task, type Change } from '../data/model'
import { useWorkspace } from '../app/workspace'
import { Dialog } from '../app/Dialog'
import { group, groups, localInput, timeLabel } from '../lib/tasks'
export function TaskRow({ task }: { task: Task }) {
  const w = useWorkspace(),
    cat = w.data.categories.find(
      (c) => c.id === task.category_id && !c.deleted_at
    )
  const goal =
    task.goal_id &&
    w.data.goals.find((g) => g.id === task.goal_id && !g.deleted_at)
  const children = w.data.tasks.filter(
    (t) => t.parent_id === task.id && !t.deleted_at
  )
  const due = task.due_at ? new Date(task.due_at) : null
  return (
    <div
      className={'task-row ' + (task.status === 'done' ? 'completed' : '')}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/pace-task', task.id)}
    >
      <button
        className="check-target"
        aria-label={
          'Mark ' +
          task.title +
          (task.status === 'done' ? ' incomplete' : ' done')
        }
        onClick={() => w.finish(task)}
      >
        <span>{task.status === 'done' && <Check size={15} />}</span>
      </button>
      <button className="task-text" onClick={() => w.edit(task)}>
        <strong>
          {task.parent_id && <CornerDownRight size={13} />} {task.title}
        </strong>
        <span className="meta">
          {cat && (
            <span>
              <i style={{ background: cat.color }} />
              {cat.name}
            </span>
          )}
          {goal && (
            <span className="task-goal">
              <Coins
                aria-hidden="true"
                size={14}
                style={{ color: goal.color }}
              />
              {goal.title}
            </span>
          )}
          {due && (
            <span className={group(task) === 'Overdue' ? 'late' : ''}>
              <CalendarDays size={12} />
              {due.toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
              })}{' '}
              · {timeLabel(task.due_at!)}
            </span>
          )}
          {task.repeat_rule !== 'none' && (
            <span>
              <Repeat2 size={12} />
              Repeats
            </span>
          )}
          {children.length > 0 && (
            <span>
              <ListPlus size={13} />
              {children.filter((t) => t.status === 'done').length}/
              {children.length}
            </span>
          )}
        </span>
      </button>
      <Chip className={'priority ' + task.priority}>
        <span className="sr-only">
          {task.priority === 'med' ? 'medium' : task.priority} priority
        </span>
        [{task.priority[0].toUpperCase()}]
      </Chip>
      <button
        className="icon"
        onClick={() => w.edit(task)}
        aria-label={'Edit ' + task.title}
      >
        <MoreHorizontal size={18} />
      </button>
    </div>
  )
}
export function TaskEditor({
  initial,
  close,
}: {
  initial: Task
  close: () => void
}) {
  const w = useWorkspace(),
    [t, set] = useState(initial),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const existing = w.data.tasks.find((row) => row.id === initial.id)
  const [details, setDetails] = useState(Boolean(existing)),
    [custom, setCustom] = useState(
      !['none', 'daily', 'weekly'].includes(t.repeat_rule)
    )
  const patch = (changes: Partial<Task>) =>
    set((old) => ({ ...old, ...changes }))
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your changes.')
    } finally {
      setBusy(false)
    }
  }
  const datetime = (
    key: 'due_at' | 'planned_start' | 'planned_end' | 'snoozed_until',
    label: string
  ) => (
    <label>
      {label}
      <input
        type="datetime-local"
        value={localInput(t[key])}
        onChange={(e) =>
          patch({
            [key]: e.target.value
              ? new Date(e.target.value).toISOString()
              : null,
            ...(key === 'snoozed_until'
              ? { status: e.target.value ? 'snoozed' : 'todo' }
              : {}),
          })
        }
      />
    </label>
  )
  async function remove() {
    const ids = new Set([t.id])
    for (let size = 0; size !== ids.size; ) {
      size = ids.size
      for (const r of w.data.tasks)
        if (r.parent_id && ids.has(r.parent_id)) ids.add(r.id)
    }
    const rows = w.data.tasks.filter((r) => !r.deleted_at && ids.has(r.id))
    const undo: Change[] = rows.map((row) => ({ table: 'tasks', row }))
    await w.save(
      rows.map((row) => ({
        table: 'tasks',
        row: { ...row, deleted_at: new Date().toISOString() },
      })),
      'Task deleted',
      undo
    )
  }
  return (
    <Dialog
      title={existing ? 'Edit task' : t.parent_id ? 'New subtask' : 'New task'}
      close={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const result = taskSchema.safeParse(t)
          if (!result.success) {
            setError(result.error.issues[0].message)
            return
          }
          void run(() =>
            w.save(
              [{ table: 'tasks', row: result.data }],
              existing ? 'Task updated' : 'Task added',
              existing ? [{ table: 'tasks', row: existing }] : undefined
            )
          )
        }}
      >
        <label>
          Task title
          <input
            autoFocus
            required
            maxLength={300}
            placeholder="What needs to get done?"
            value={t.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        {!details && (
          <button
            className="quiet"
            type="button"
            onClick={() => setDetails(true)}
          >
            <ChevronDown size={16} />
            Add details
          </button>
        )}
        {details && (
          <>
            <div className="fields">
              {datetime('due_at', 'Due date and time')}
              <label>
                Priority
                <select
                  value={t.priority}
                  onChange={(e) =>
                    patch({
                      priority: taskSchema.shape.priority.parse(e.target.value),
                    })
                  }
                >
                  {['low', 'med', 'high'].map((x) => (
                    <option key={x} value={x}>
                      {x === 'med' ? 'Medium' : x}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="fields">
              <label>
                Category
                <select
                  value={t.category_id ?? ''}
                  onChange={(e) =>
                    patch({ category_id: e.target.value || null })
                  }
                >
                  <option value="">No category</option>
                  {w.data.categories
                    .filter((c) => !c.deleted_at)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Goal
                <select
                  aria-label="Goal"
                  value={t.goal_id ?? ''}
                  onChange={(e) => patch({ goal_id: e.target.value || null })}
                >
                  <option value="">No goal</option>
                  {t.goal_id &&
                    !w.data.goals.some(
                      (g) => g.id === t.goal_id && !g.deleted_at
                    ) && (
                      <option value={t.goal_id} disabled>
                        Deleted goal
                      </option>
                    )}
                  {w.data.goals
                    .filter(
                      (g) =>
                        !g.deleted_at &&
                        (g.status === 'active' || g.id === t.goal_id)
                    )
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Repeat
                <select
                  value={custom ? 'custom' : t.repeat_rule}
                  onChange={(e) => {
                    setCustom(e.target.value === 'custom')
                    patch({
                      repeat_rule:
                        e.target.value === 'custom'
                          ? 'FREQ=WEEKLY;BYDAY=MO'
                          : e.target.value,
                    })
                  }}
                >
                  {['none', 'daily', 'weekly', 'custom'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            {custom && (
              <label>
                Custom RRULE
                <input
                  value={t.repeat_rule}
                  onChange={(e) => patch({ repeat_rule: e.target.value })}
                />
              </label>
            )}
            <label>
              Notes
              <textarea
                rows={3}
                value={t.notes}
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </label>
            <details>
              <summary>Schedule and snooze</summary>
              <div className="fields">
                {datetime('planned_start', 'Block starts')}
                {datetime('planned_end', 'Block ends')}
              </div>
              {datetime('snoozed_until', 'Snooze until')}
            </details>
            {existing && (
              <section>
                <h3>Subtasks</h3>
                {w.data.tasks
                  .filter((r) => r.parent_id === t.id && !r.deleted_at)
                  .map((r) => (
                    <button
                      type="button"
                      className="quiet"
                      key={r.id}
                      onClick={() => w.edit(r)}
                    >
                      <CornerDownRight size={15} />
                      {r.title}
                    </button>
                  ))}
                <button
                  className="quiet"
                  type="button"
                  onClick={() => w.add(t.id)}
                >
                  <Plus size={15} />
                  Add subtask
                </button>
              </section>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <footer className="dialog-actions">
          {existing && (
            <button
              type="button"
              disabled={busy}
              className="danger"
              onClick={() => void run(remove)}
            >
              <Trash2 size={16} />
              Delete
            </button>
          )}
          <button disabled={busy} className="primary">
            {existing ? 'Save changes' : 'Add task'}
          </button>
        </footer>
      </form>
    </Dialog>
  )
}
export function Tasks({
  search,
  setSearch,
}: {
  search: string
  setSearch: (s: string) => void
}) {
  const w = useWorkspace(),
    [cat, setCat] = useState(''),
    [priority, setPriority] = useState(''),
    [filter, setFilter] = useState('All')
  const rows = w.data.tasks.filter(
    (t) =>
      !t.deleted_at &&
      (!cat || cat === t.category_id) &&
      (!priority || priority === t.priority) &&
      (t.title + ' ' + t.notes).toLowerCase().includes(search.toLowerCase())
  )
  const visible = rows.filter(
    (t) =>
      filter === 'All' ||
      (filter === 'Done' ? t.status === 'done' : group(t) === filter)
  )
  const [selected, select] = useState('')
  const current = visible.find((t) => t.id === selected) ?? visible[0]
  return (
    <>
      <header className="page-head">
        <h1>Tasks</h1>
        <button className="primary" onClick={() => w.add()}>
          <Plus size={16} />
          New task
        </button>
      </header>
      <div className="filters">
        <Input
          id="task-search"
          aria-label="Search tasks"
          placeholder="Search tasks"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter by category"
          value={cat}
          onChange={(e) => setCat(e.target.value)}
        >
          <option value="">All categories</option>
          {w.data.categories
            .filter((c) => !c.deleted_at)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
        <select
          aria-label="Filter by priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
        >
          <option value="">All priorities</option>
          {['low', 'med', 'high'].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
      <Tabs label="Task groups">
        {['All', ...groups, 'Done'].map((name) => (
          <button
            key={name}
            aria-pressed={name === filter}
            onClick={() => setFilter(name)}
          >
            {name}
          </button>
        ))}
      </Tabs>
      <div className="split tasks">
        <div>
          {[...groups, 'Done']
            .filter((g) => filter === 'All' || filter === g)
            .map((g) => {
              const matches = rows
                .filter((t) =>
                  g === 'Done' ? t.status === 'done' : group(t) === g
                )
                .sort(
                  (a, b) =>
                    (a.due_at ?? '').localeCompare(b.due_at ?? '') ||
                    a.title.localeCompare(b.title)
                )
              if (!matches.length) return null
              return (
                <details open className="card list-card" key={g}>
                  <summary>
                    {g} <small>{matches.length}</small>
                  </summary>
                  {matches.map((t) => (
                    <div
                      key={t.id}
                      className={t === current ? 'selected-row' : undefined}
                      onFocus={() => select(t.id)}
                      onMouseEnter={() => select(t.id)}
                    >
                      <TaskRow task={t} />
                    </div>
                  ))}
                </details>
              )
            })}
          {!visible.length && (
            <div className="empty">
              <h3>No tasks here</h3>
              <button onClick={() => w.add()}>Add a task</button>
            </div>
          )}
        </div>
        {current && (
          <Panel caption="task details" className="task-detail">
            <h2>{current.title}</h2>
            <small>
              {current.status} / {current.priority} priority
            </small>
            {current.due_at && (
              <time>{new Date(current.due_at).toLocaleString()}</time>
            )}
            <p>{current.notes || 'No notes'}</p>
            <Button onClick={() => w.edit(current)}>Edit task</Button>
          </Panel>
        )}
      </div>
    </>
  )
}
