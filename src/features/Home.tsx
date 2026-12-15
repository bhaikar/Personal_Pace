import { useState } from 'react'
import {
  CalendarDays,
  ChevronRight,
  SlidersHorizontal,
  Plus,
  BookOpen,
  CloudSun,
  Timer,
  Clock,
  ClipboardList,
  NotebookPen,
  Target,
} from 'lucide-react'
import { Dialog } from '../app/Dialog'
import { useWorkspace } from '../app/workspace'
import { useTimers } from '../app/TimerProvider'
import { widgets } from '../data/model'
import { preference } from '../data/preferences'
import { reorder } from '../lib/clocks'
import { dayKey, inPlanner } from '../lib/tasks'
import { TaskRow } from './Tasks'
import { TodayGoals } from './goals/TodayGoals'
import { Clocks } from './Clocks'
import { Readout } from './Focus'
import { MiniList } from './Checklists'
import { StudySummary } from './Study'
import { Weather } from './Weather'
import { Move } from './ToolControls'
type Widget = (typeof widgets)[number]
const icons = {
  Today: CalendarDays,
  Goals: Target,
  Weather: CloudSun,
  Clocks: Clock,
  Timers: Timer,
  Study: BookOpen,
  Checklists: ClipboardList,
  Notes: NotebookPen,
}
function TimersWidget() {
  const { runs } = useTimers()
  return runs.length ? (
    runs.map((r) => <Readout run={r} key={r.id} />)
  ) : (
    <small>No timers running</small>
  )
}
function WidgetBody({ name, now }: { name: Widget; now: Date }) {
  const { data } = useWorkspace()
  switch (name) {
    case 'Today': {
      const tasks = data.tasks.filter((t) => inPlanner(t, now))
      const top = tasks.filter((t) => t.top_priority_date === dayKey(now))
      return (
        <div>
          {!!top.length && <small>Top priorities</small>}
          {top.map((t) => (
            <TaskRow key={t.id} task={t} />
          ))}
          {tasks.length > top.length && (
            <small>Today & overdue · {tasks.length - top.length}</small>
          )}
          {tasks
            .filter((t) => !top.includes(t))
            .slice(0, 5)
            .map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
          {!tasks.length && <small>Nothing due today. Enjoy the space.</small>}
        </div>
      )
    }
    case 'Goals':
      return <TodayGoals />
    case 'Weather':
      return <Weather compact />
    case 'Clocks':
      return <Clocks compact />
    case 'Timers':
      return <TimersWidget />
    case 'Study':
      return <StudySummary now={now} />
    case 'Notes': {
      const pinned = data.notes.filter((n) => n.pinned && !n.deleted_at)
      return pinned.length ? (
        pinned.map((n) => (
          <div
            key={n.id}
            style={{
              borderLeft: '4px solid ' + (n.color ?? 'var(--line)'),
              paddingLeft: 12,
            }}
          >
            <h3>{n.title || 'Untitled'}</h3>
            <p className="excerpt">{n.content}</p>
          </div>
        ))
      ) : (
        <small>Pin a note to see it here.</small>
      )
    }
    case 'Checklists': {
      const lists = data.checklists.filter(
        (l) => l.pinned && !l.archived && !l.deleted_at,
      )
      return lists.length ? (
        lists.map((l) => <MiniList key={l.id} list={l} />)
      ) : (
        <small>Pin a checklist for quick access.</small>
      )
    }
  }
}
export function Home({ now, go }: { now: Date; go: (page: Widget) => void }) {
  const { data, owner, save, add } = useWorkspace()
  const [editing, set] = useState(false)
  const layout =
    data.user_settings[0]?.settings.layout ??
    widgets.map((name) => ({ name, show: true }))
  function change(items: typeof layout) {
    void save([preference(owner, { layout: items })])
  }
  return (
    <>
      <header className="page-head">
        <div>
          <small>
            {now.toLocaleDateString([], {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </small>
          <h1>Home</h1>
        </div>
        <div className="tool-row">
          <button
            className="icon"
            aria-label="Edit widgets"
            onClick={() => set(true)}
          >
            <SlidersHorizontal size={20} />
          </button>
          <button className="primary" onClick={() => add()}>
            <Plus size={18} />
            Add
          </button>
        </div>
      </header>
      <div className="tools-grid dashboard">
        {layout
          .filter((w) => w.show)
          .map(({ name }) => {
            const Icon = icons[name]
            return (
              <section key={name} className="card tool-stack">
                <h2>
                  <button className="widget-link" onClick={() => go(name)}>
                    <Icon size={20} />
                    {name}
                    <ChevronRight size={18} />
                  </button>
                </h2>
                <WidgetBody name={name} now={now} />
              </section>
            )
          })}
        {!layout.some((w) => w.show) && (
          <button className="card" onClick={() => set(true)}>
            Choose widgets
          </button>
        )}
      </div>
      {editing && (
        <Dialog title="Home widgets" close={() => set(false)}>
          <div className="tool-stack">
            {layout.map((w, i) => (
              <div key={w.name} className="tool-row">
                <label className="grow tool-row">
                  <input
                    type="checkbox"
                    checked={w.show}
                    onChange={() =>
                      change(
                        layout.map((item) =>
                          item.name === w.name ? { ...w, show: !w.show } : item,
                        ),
                      )
                    }
                  />
                  {w.name}
                </label>
                <Move
                  index={i}
                  count={layout.length}
                  move={(to) => change(reorder(layout, i, to))}
                />
              </div>
            ))}
            <button className="primary" onClick={() => set(false)}>
              Done
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
