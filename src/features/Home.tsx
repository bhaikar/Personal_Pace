import { isNative } from '../platform'
import { NowPlayingCard } from './music/Music'
import { UpNext } from './calendar/UpNext'
import { noteCards } from '../lib/noteWidget'
import { HeroCard } from '../app/ui'
import { dailyFocusTarget } from '../data/model'
import { display, start, toggle, timeText, defaults } from '../lib/timers'
import { studyTotals } from '../lib/study'
import { pace, progress } from '../lib/goals'
import { Panel, Stat } from '../app/ui'
import { useState } from 'react'
import {
  CalendarDays,
  ChevronRight,
  SlidersHorizontal,
  Plus,
  BookOpen,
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
import { Clocks, LocalClock } from './Clocks'
import { Readout } from './Focus'
import { MiniList } from './Checklists'
import { StudySummary } from './Study'
import { HomeWeather } from './Weather'
import { Move } from './ToolControls'
type Widget = (typeof widgets)[number]
const icons = {
  Today: CalendarDays,
  Goals: Target,
  Clocks: Clock,
  Timers: Timer,
  Study: BookOpen,
  Checklists: ClipboardList,
  Notes: NotebookPen,
}
function TimersWidget() {
  const { runs } = useTimers()
  return runs.length ? (
    runs
      .filter((r) => r.kind !== 'pomodoro')
      .map((r) => <Readout run={r} key={r.id} />)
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
    case 'Clocks':
      return <Clocks compact />
    case 'Timers':
      return <TimersWidget />
    case 'Study':
      return <StudySummary now={now} />
    case 'Notes': {
      const cards = noteCards(data)
      return cards.length ? (
        cards.map((n) => (
          <div
            key={n.id}
            style={{
              borderLeft: '1px solid ' + (n.color ?? 'var(--line)'),
              paddingLeft: 12,
            }}
          >
            <h3>{n.title || 'Untitled'}</h3>
            <p className="excerpt">{n.excerpt}</p>
          </div>
        ))
      ) : (
        <small>Only unpinned notes appear here.</small>
      )
    }
    case 'Checklists': {
      const lists = data.checklists.filter(
        (l) => l.pinned && !l.archived && !l.deleted_at
      )
      return lists.length ? (
        lists.map((l) => <MiniList key={l.id} list={l} />)
      ) : (
        <small>Pin a checklist for quick access.</small>
      )
    }
  }
}
export function Home({ now, go }: { now: Date; go: (page: Widget | 'Calendar' | 'Now Playing') => void }) {
  const { data, owner, save, add } = useWorkspace()
  const [editing, set] = useState(false)
  const priority = data.tasks.find(
    (t) =>
      !t.deleted_at &&
      t.status !== 'done' &&
      inPlanner(t, now) &&
      t.top_priority_date === dayKey(now)
  )
  const storedLayout =
    data.user_settings[0]?.settings.layout ??
    widgets.map((name) => ({ name, show: true }))
  // Keep the legacy Weather slot intact for older clients and backup validation.
  const layout = storedLayout.filter(
    (w): w is typeof w & { name: Exclude<Widget, 'Weather'> } =>
      w.name !== 'Weather'
  )
  function change(items: typeof layout) {
    const next: typeof storedLayout = [...items]
    const index = storedLayout.findIndex((w) => w.name === 'Weather')
    next.splice(index, 0, storedLayout[index])
    void save([preference(owner, { layout: next })])
  }
  const { runs, put, now: clock } = useTimers()
  const prefs = data.user_settings[0]?.settings
  const remaining = data.tasks.filter((t) => inPlanner(t, now))
  const time = (t: (typeof remaining)[number]) => t.planned_start ?? t.due_at
  const next =
    remaining
      .filter((t) => Date.parse(time(t) ?? '') >= now.getTime())
      .sort((a, b) => Date.parse(time(a)!) - Date.parse(time(b)!))[0] ??
    priority ??
    remaining[0]
  const done = data.tasks.filter(
    (t) =>
      !t.deleted_at &&
      t.status === 'done' &&
      t.completed_at &&
      dayKey(new Date(t.completed_at)) === dayKey(now)
  ).length
  const total = done + remaining.length
  const study = Math.floor(studyTotals(data.study_sessions, now).week / 60)
  const target = data.study_subjects.reduce(
    (n, s) =>
      n + (s.archived || s.deleted_at ? 0 : s.weekly_target_minutes ?? 0),
    0
  )
  const duration = (v: number) => Math.floor(v / 60) + 'h ' + (v % 60) + 'm'
  const goals = data.goals.filter(
    (g) => !g.deleted_at && g.status === 'active' && g.target_date
  )
  const good = goals.filter(
    (g) => pace(g, progress(g, data.goal_checkins).ratio, now) !== 'Behind'
  ).length
  const focus = Math.round(
    data.focus_sessions.reduce(
      (n, r) =>
        n +
        (!r.deleted_at && dayKey(new Date(r.started_at)) === dayKey(now)
          ? r.duration_seconds
          : 0),
      0
    ) / 60
  )
  const limit = dailyFocusTarget(prefs)
  const config = prefs?.pomodoro ?? defaults,
    run = runs.find((r) => r.kind === 'pomodoro')
  const begin = () =>
    put(
      start('pomodoro', next?.title ?? 'Pomodoro', 0, {
        task: next?.id,
        config,
      })
    )
  const shown = (name: Widget) => layout.some((w) => w.show && w.name === name)
  return (
    <>
      <header className="home-header">
        <div>
          <div className="path">~/pace/home</div>
          <h1>Today</h1>
        </div>
        <div className="home-strip">
          <LocalClock open={() => go('Clocks')} />
          <HomeWeather place={prefs?.location} open={() => go('Weather')} />
        </div>
      </header>
      <div className="home-grid">
        {shown('Today') && (
          <HeroCard>
            <div>Today's focus</div>
            <div className="hero-count">
              <strong>{remaining.length}</strong> tasks left
            </div>
            <div className="next">
              <button onClick={() => go('Today')}>
                <small>
                  next{' '}
                  {next &&
                    time(next) &&
                    ' · ' +
                      new Date(time(next)!).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                </small>
                <b>{next?.title ?? 'Nothing scheduled'}</b>
              </button>
              <button
                className="on-hero"
                disabled={!run && !next}
                onClick={() => (run ? go('Timers') : begin())}
              >
                {run ? 'View' : 'Start'}
              </button>
            </div>
          </HeroCard>
        )}
        <div className="home-stats">
          {shown('Today') && (
            <button className="card" onClick={() => go('Today')}>
              <Stat
                label="Tasks done"
                subtitle={Math.round((done / (total || 1)) * 100) + '% today'}
                value={
                  <>
                    {done}
                    <small> / {total}</small>
                  </>
                }
                ratio={done / (total || 1)}
              />
            </button>
          )}
          {shown('Study') && (
            <button className="card" onClick={() => go('Study')}>
              <Stat
                label="Study"
                subtitle={target ? 'of ' + duration(target) : 'this week'}
                value={duration(study)}
                ratio={target ? study / target : undefined}
              />
            </button>
          )}
          {shown('Goals') && (
            <button className="card" onClick={() => go('Goals')}>
              <Stat
                label="Goals on pace"
                subtitle="with deadlines"
                value={
                  <>
                    {good}
                    <small> / {goals.length}</small>
                  </>
                }
                ratio={good / (goals.length || 1)}
              />
            </button>
          )}
          {shown('Timers') && (
            <button className="card" onClick={() => go('Timers')}>
              <Stat
                label="Focus"
                subtitle={limit ? 'of ' + limit + ' min' : 'today'}
                value={
                  <>
                    {focus}
                    <small> min</small>
                  </>
                }
                ratio={limit ? focus / limit : undefined}
              />
            </button>
          )}
        </div>
        {shown('Timers') && (
          <section className="card pomo">
            <div>
              <small>
                pomodoro · {((run?.completed ?? 0) % config.interval) + 1} of{' '}
                {config.interval}
              </small>
              <div>
                {timeText(
                  run
                    ? Math.ceil(display(run, clock) / 1000)
                    : config.focus * 60
                )}
              </div>
            </div>
            <button
              className="primary"
              onClick={() => (run ? put(toggle(run, Date.now())) : begin())}
            >
              {run ? (run.end === null ? 'Resume' : 'Pause') : 'Start'}
            </button>
          </section>
        )}
      </div>
      <div className="tool-row home-actions">
        <button onClick={() => add()}>
          <Plus size={16} /> Add
        </button>
        <button aria-label="Edit widgets" onClick={() => set(true)}>
          <SlidersHorizontal size={16} /> Widgets
        </button>
      </div>
      <div className="tools-grid dashboard">
        {isNative() && <NowPlayingCard open={() => go('Now Playing')} />}
        <UpNext now={now} open={() => go('Calendar')} />
        {layout
          .filter(
            (w) =>
              w.show &&
              w.name !== 'Study' &&
              (w.name !== 'Timers' || runs.some((r) => r.kind !== 'pomodoro'))
          )
          .map(({ name }) => {
            const Icon = icons[name]
            return (
              <Panel
                key={name}
                className="tool-stack"
                caption={
                  <button className="widget-link" onClick={() => go(name)}>
                    <Icon size={20} />
                    {name}
                    <ChevronRight size={18} />
                  </button>
                }
              >
                <WidgetBody name={name} now={now} />
              </Panel>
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
                          item.name === w.name ? { ...w, show: !w.show } : item
                        )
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
