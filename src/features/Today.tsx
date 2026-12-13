import { TodayGoals } from './goals/TodayGoals'
import { useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  Flag,
  ListTodo,
  Plus,
  Sun,
  Sunset,
  X,
} from 'lucide-react'
import { useWorkspace } from '../app/workspace'
import { Dialog } from '../app/Dialog'
import { TaskRow } from './Tasks'
import { dayKey, dayOffset, inPlanner, timeLabel } from '../lib/tasks'
import { newTask, type Task } from '../data/model'
export function Today({ now }: { now: Date }) {
  const w = useWorkspace(),
    today = dayKey(now)
  const open = w.data.tasks.filter((t) => !t.deleted_at && t.status !== 'done')
  const planned = open
    .filter((t) => inPlanner(t, now))
    .sort((a, b) => (a.due_at ?? 'z').localeCompare(b.due_at ?? 'z'))
  const pins = open.filter((t) => t.top_priority_date === today)
  const done = w.data.tasks.filter(
    (t) =>
      !t.deleted_at &&
      t.status === 'done' &&
      t.completed_at &&
      dayKey(new Date(t.completed_at)) === today,
  ).length
  const [panel, setPanel] = useState<'priorities' | 'schedule' | 'wrap' | null>(
    null,
  )
  const [blockId, setBlockId] = useState(''),
    [start, setStart] = useState('09:00'),
    [minutes, setMinutes] = useState(30)
  const [drag, setDrag] = useState<number | null>(null)
  const [pending, setPending] = useState(false)
  function update(t: Task, patch: Partial<Task>, message: string) {
    return w.save([{ table: 'tasks', row: { ...t, ...patch } }], message, [
      { table: 'tasks', row: t },
    ])
  }
  async function assign(t: Task, hhmm: string, duration: number) {
    const from = new Date(today + 'T' + hhmm)
    await update(
      t,
      {
        planned_start: from.toISOString(),
        planned_end: new Date(from.getTime() + duration * 60000).toISOString(),
      },
      'Time block saved',
    )
  }
  function tomorrow(t: Task) {
    const due = dayOffset(1, now)
    const prior = t.due_at ? new Date(t.due_at) : now
    due.setHours(prior.getHours(), prior.getMinutes(), 0, 0)
    const shift = (s: string | null) => {
      if (!s) return null
      const d = new Date(s)
      d.setFullYear(due.getFullYear(), due.getMonth(), due.getDate())
      return d
    }
    const from = shift(t.planned_start)
    const end =
      from && t.planned_start && t.planned_end
        ? new Date(
            +from + Date.parse(t.planned_end) - Date.parse(t.planned_start),
          )
        : null
    void update(
      t,
      {
        due_at: due.toISOString(),
        planned_start: from?.toISOString() ?? null,
        planned_end: end?.toISOString() ?? null,
        top_priority_date: null,
        status: 'todo',
        snoozed_until: null,
      },
      'Moved to tomorrow',
    ).catch((e) => w.report(String(e)))
  }
  const blocks = w.data.tasks
    .filter(
      (t) =>
        !t.deleted_at &&
        t.planned_start &&
        t.planned_end &&
        new Date(t.planned_start) < dayOffset(1, new Date(today + 'T00:00')) &&
        new Date(t.planned_end) > new Date(today + 'T00:00'),
    )
    .sort((a, b) => a.planned_start!.localeCompare(b.planned_start!))
  const hours = Array.from({ length: 24 }, (_, h) => h)
  function pickBlock(h: number) {
    setStart(String(h).padStart(2, '0') + ':00')
    setBlockId(open[0]?.id ?? '')
    setPanel('schedule')
  }
  return (
    <>
      <header className="page-head">
        <div>
          <div className="date-line">
            <CalendarDays size={15} />
            {now.toLocaleDateString([], {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </div>
          <h1>Today</h1>
        </div>
        <button className="primary" onClick={() => w.add()}>
          <Plus size={17} />
          New task
        </button>
      </header>
      <section className="day-summary">
        <div>
          <div className="summary-label">
            <Sun size={17} />
            Daily overview
          </div>
          <h2>
            {planned.length} {planned.length === 1 ? 'task' : 'tasks'} on your
            plan
          </h2>
          <div className="progress">
            <i
              style={{
                width:
                  (done + planned.length
                    ? (100 * done) / (done + planned.length)
                    : 0) + '%',
              }}
            />
          </div>
          <p>{done} completed today</p>
        </div>
        <div className="sun-art" aria-hidden="true">
          <i />
          <b />
          <span />
        </div>
      </section>
      <div className="planner-grid">
        <div className="stack">
          <section className="card">
            <header className="section-head">
              <h2>
                <Flag size={19} />
                Top priorities
              </h2>
              <span className="count">{pins.length} / 3</span>
            </header>
            {pins.map((t, i) => (
              <div className="pin" key={t.id}>
                <span>{i + 1}</span>
                <button onClick={() => w.edit(t)}>{t.title}</button>
                <button
                  className="icon"
                  aria-label={'Unpin ' + t.title}
                  onClick={() =>
                    void update(
                      t,
                      { top_priority_date: null },
                      'Priority removed',
                    ).catch((e) => w.report(String(e)))
                  }
                >
                  <X size={15} />
                </button>
              </div>
            ))}
            {pins.length < 3 && (
              <button
                className="add-pin"
                onClick={() => setPanel('priorities')}
              >
                <Plus size={17} />
                Choose a priority
              </button>
            )}
          </section>
          <section className="card">
            <header className="section-head">
              <h2>
                <ListTodo size={19} />
                Today's tasks
              </h2>
              <span className="count">{planned.length}</span>
            </header>
            {planned.map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
            {!planned.length && (
              <div className="inline-empty">
                <Check size={21} />
                <p>No tasks due today</p>
              </div>
            )}
            <button
              className="quiet"
              onClick={() => w.edit(newToday(w.owner, now))}
            >
              <Plus size={16} />
              Add to today
            </button>
          </section>
          <TodayGoals />
          <button className="wrap-link" onClick={() => setPanel('wrap')}>
            <Sunset size={21} />
            End-of-day wrap-up
            <ArrowRight size={16} />
          </button>
        </div>
        <section className="card timeline">
          <header className="section-head">
            <h2>
              <Clock3 size={19} />
              Day timeline
            </h2>
            <button
              className="icon"
              aria-label="Add time block"
              onClick={() => pickBlock(now.getHours())}
            >
              <Plus size={19} />
            </button>
          </header>
          <p className="timeline-hint">
            Drop a task or tap an hour to plan it.
          </p>
          <div
            className="hours"
            ref={(el) => {
              if (el && !el.dataset.positioned) {
                el.scrollTop =
                  Math.max(0, Math.min(17, now.getHours() - 1)) * 54
                el.dataset.positioned = 'true'
              }
            }}
          >
            {hours.map((h) => (
              <div
                key={h}
                className={'hour ' + (drag === h ? 'drag' : '')}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDrag(h)
                }}
                onDragLeave={() => setDrag(null)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDrag(null)
                  const t = open.find(
                    (r) => r.id === e.dataTransfer.getData('text/pace-task'),
                  )
                  if (t)
                    void assign(
                      t,
                      String(h).padStart(2, '0') + ':00',
                      30,
                    ).catch((err) => w.report(String(err)))
                }}
              >
                <button
                  className="hour-label"
                  onClick={() => pickBlock(h)}
                  aria-label={'Plan task at ' + h + ':00'}
                >
                  {h % 12 || 12} {h < 12 ? 'AM' : 'PM'}
                </button>
                <div className="time-slot">
                  {blocks
                    .filter(
                      (t) =>
                        Math.max(
                          0,
                          dayKey(new Date(t.planned_start!)) < today
                            ? 0
                            : new Date(t.planned_start!).getHours(),
                        ) === h,
                    )
                    .map((t) => (
                      <button
                        className="block"
                        key={t.id}
                        onClick={() => w.edit(t)}
                      >
                        <strong>{t.title}</strong>
                        <small>
                          {timeLabel(t.planned_start!)} –{' '}
                          {timeLabel(t.planned_end!)}
                        </small>
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      {panel === 'priorities' && (
        <Dialog title="Choose a top priority" close={() => setPanel(null)}>
          <div className="picker">
            {open
              .filter((t) => t.top_priority_date !== today)
              .map((t) => (
                <button
                  disabled={pending || pins.length >= 3}
                  key={t.id}
                  onClick={async () => {
                    setPending(true)
                    try {
                      await update(
                        t,
                        { top_priority_date: today },
                        'Priority added',
                      )
                      setPanel(null)
                    } catch (e) {
                      w.report(String(e))
                    } finally {
                      setPending(false)
                    }
                  }}
                >
                  <Flag size={16} />
                  {t.title}
                </button>
              ))}
            {!open.length && (
              <button
                onClick={() => {
                  setPanel(null)
                  w.add()
                }}
              >
                Add your first task
              </button>
            )}
          </div>
        </Dialog>
      )}
      {panel === 'schedule' && (
        <Dialog title="Plan a time block" close={() => setPanel(null)}>
          {open.length ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const t = open.find((r) => r.id === blockId)
                if (!t) return
                setPending(true)
                try {
                  await assign(t, start, minutes)
                  setPanel(null)
                } catch (err) {
                  w.report(String(err))
                } finally {
                  setPending(false)
                }
              }}
            >
              <label>
                Task
                <select
                  required
                  value={blockId}
                  onChange={(e) => setBlockId(e.target.value)}
                >
                  {open.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className="fields">
                <label>
                  Starts
                  <input
                    required
                    type="time"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
                <label>
                  Minutes
                  <input
                    type="number"
                    required
                    min={1}
                    max={1440}
                    value={minutes}
                    onChange={(e) => setMinutes(Number(e.target.value))}
                  />
                </label>
              </div>
              <button className="primary" disabled={pending}>
                Save block
              </button>
            </form>
          ) : (
            <button
              onClick={() => {
                setPanel(null)
                w.add()
              }}
            >
              Add a task to schedule
            </button>
          )}
        </Dialog>
      )}
      {panel === 'wrap' && (
        <Dialog title="End-of-day wrap-up" close={() => setPanel(null)}>
          {planned.length ? (
            planned.map((t) => (
              <div className="wrap-row" key={t.id}>
                <strong>{t.title}</strong>
                <button onClick={() => w.finish(t)}>Done</button>
                <button onClick={() => tomorrow(t)}>Tomorrow</button>
              </div>
            ))
          ) : (
            <p>All clear for today.</p>
          )}
        </Dialog>
      )}
    </>
  )
}
function newToday(owner: string, now: Date) {
  return { ...newTask(owner), due_at: now.toISOString() }
}
