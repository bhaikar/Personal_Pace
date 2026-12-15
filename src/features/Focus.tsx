import { Panel, Input, Bar } from '../app/ui'
import { useState, useEffect } from 'react'
import { useWorkspace } from '../app/workspace'
import { useTimers } from '../app/TimerProvider'
import { allowExact, permissions, refreshAlerts, useAwake } from '../app/alerts'
import {
  countingUp,
  defaults,
  display,
  start,
  timeText,
  toggle,
  type Run,
} from '../lib/timers'
import { pomodoroSchema, presetSchema } from '../data/model'
import { preference } from '../data/preferences'
import { isNative } from '../platform'

export function Readout({ run }: { run: Run }) {
  const { now } = useTimers()
  const seconds = (countingUp(run) ? Math.floor : Math.ceil)(
    display(run, now) / 1000
  )
  return (
    <div className="readout">
      <small>
        {run.label}
        {run.kind === 'pomodoro' &&
          ' · ' + run.phase + ' · ' + run.completed + ' completed'}
        {run.end === null ? ' · paused' : ''}
      </small>
      <strong>{timeText(seconds)}</strong>
      {!countingUp(run) && run.duration > 0 && (
        <Bar ratio={1 - display(run, now) / run.duration} />
      )}
    </div>
  )
}
export function Running({ run }: { run: Run }) {
  const { put, stop } = useTimers()
  const log = !!(run.task || run.subject) && run.phase === 'focus'
  const elapsed = countingUp(run)
    ? display(run, Date.now())
    : run.duration - display(run, Date.now())
  return (
    <div className="tool-stack">
      <Readout run={run} />
      <div className="tool-row">
        <button onClick={() => put(toggle(run, Date.now()))}>
          {run.end === null ? 'Resume' : 'Pause'}
        </button>
        {log && (
          <button
            className="primary"
            disabled={elapsed < 1000}
            onClick={() => stop(run, true)}
          >
            {run.subject ? 'Save session' : 'Finish and log'}
          </button>
        )}
        {run.kind === 'countdown' && (
          <button
            onClick={() =>
              put({
                ...run,
                duration: run.duration + 60000,
                remaining: run.remaining + 60000,
                end: run.end === null ? null : run.end + 60000,
              })
            }
          >
            +1 min
          </button>
        )}
        <button onClick={() => stop(run)}>
          {run.kind === 'watch' ? 'Reset' : log ? 'Discard' : 'Stop'}
        </button>
      </div>
    </div>
  )
}
export function Focus({ visible }: { visible: boolean }) {
  const { data } = useWorkspace(),
    { runs, put } = useTimers(),
    [chosen, choose] = useState('')
  const current = runs.find((r) => r.kind === 'pomodoro')
  const tasks = data.tasks.filter((t) => !t.deleted_at && t.status !== 'done')
  const task = tasks.find((t) => t.id === chosen) ?? tasks[0]
  const config = data.user_settings[0]?.settings.pomodoro ?? defaults
  useAwake(visible && !!current)
  if (!visible) return null
  return (
    <section className="card focus-card tool-stack">
      <h2>Focus session</h2>
      {current ? (
        <Running run={current} />
      ) : (
        <>
          <select
            aria-label="Focus task"
            value={task?.id ?? ''}
            onChange={(e) => choose(e.target.value)}
          >
            {!task && <option value="">Add a task to start</option>}
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <button
            className="primary"
            disabled={!task}
            onClick={() =>
              put(start('pomodoro', task.title, 0, { task: task.id, config }))
            }
          >
            Start focus · {config.focus} min
          </button>
          <small>Adjust intervals in Timers.</small>
        </>
      )}
    </section>
  )
}
function PermissionCard() {
  const [status, set] = useState<Awaited<ReturnType<typeof permissions>>>(),
    [issue, warn] = useState('')
  const check = (ask = false) =>
    void permissions(ask)
      .then((s) => {
        set(s)
        if (ask) refreshAlerts()
      })
      .catch(() =>
        warn('Could not check permissions. Open system settings for Pace.')
      )
  useEffect(() => {
    check()
    const refresh = () => {
      if (!document.hidden) check()
    }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])
  if (status?.display === 'granted' && status.exact) return null
  return (
    <section className="card tool-stack">
      <h2>Timer alerts</h2>
      <p>
        {isNative()
          ? 'Allow notifications on Android 13+ for alerts with the screen off or app closed. Android 12+ needs Alarms & reminders access for exact timing. Without it alerts may be late.'
          : 'Keep Pace open for alerts. Allow browser notifications to see them outside this tab.'}
      </p>
      {status?.display !== 'granted' && (
        <button onClick={() => check(true)}>
          Allow notifications · {status?.display}
        </button>
      )}
      {status?.display === 'denied' && (
        <small>Enable notifications for Pace in device or site settings.</small>
      )}
      {status && !status.exact && (
        <button
          onClick={() =>
            void allowExact()
              .then(() => check())
              .catch(() => warn('Open Alarms & reminders in Android Settings.'))
          }
        >
          Allow exact alarms
        </button>
      )}
      {issue && <p role="alert">{issue}</p>}
    </section>
  )
}
function Pomodoro() {
  const { owner, data, save, report } = useWorkspace(),
    { put, runs } = useTimers()
  const config = data.user_settings[0]?.settings.pomodoro ?? defaults
  const active = runs.find((r) => r.kind === 'pomodoro')
  return (
    <Panel className="tool-stack" caption="Pomodoro">
      {!active && (
        <div className="readout">
          <strong>{timeText(config.focus * 60)}</strong>
          <Bar ratio={0} />
        </div>
      )}
      {active ? (
        <Running run={active} />
      ) : (
        <button
          className="primary"
          onClick={() => put(start('pomodoro', 'Pomodoro', 0, { config }))}
        >
          Start · {config.focus} min
        </button>
      )}
      <details>
        <summary style={{ paddingBlock: 12 }}>Intervals & auto-start</summary>
        <form
          className="tool-stack"
          key={JSON.stringify(config)}
          onSubmit={(e) => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            const parsed = pomodoroSchema.safeParse({
              focus: Number(form.get('focus')),
              short: Number(form.get('short')),
              long: Number(form.get('long')),
              interval: Number(form.get('interval')),
              autoFocus: form.has('autoFocus'),
              autoBreak: form.has('autoBreak'),
            })
            if (!parsed.success) return report('Check your interval lengths.')
            void save(
              [preference(owner, { pomodoro: parsed.data })],
              'Saved for the next Pomodoro'
            )
          }}
        >
          {(['focus', 'short', 'long', 'interval'] as const).map((k) => (
            <label key={k}>
              {
                {
                  focus: 'Focus minutes',
                  short: 'Short break minutes',
                  long: 'Long break minutes',
                  interval: 'Sessions per long break',
                }[k]
              }
              <input
                name={k}
                type="number"
                required
                min={1}
                max={{ focus: 180, short: 60, long: 120, interval: 20 }[k]}
                defaultValue={config[k]}
              />
            </label>
          ))}
          <label className="tool-row">
            <input
              name="autoBreak"
              type="checkbox"
              defaultChecked={config.autoBreak}
            />
            Auto-start breaks
          </label>
          <label className="tool-row">
            <input
              name="autoFocus"
              type="checkbox"
              defaultChecked={config.autoFocus}
            />
            Auto-start focus
          </label>
          <button>Save intervals</button>
        </form>
      </details>
    </Panel>
  )
}
export function Timers() {
  useAwake(true)
  const { data, save, owner, report } = useWorkspace(),
    { runs, put } = useTimers()
  const presets = data.user_settings[0]?.settings.presets ?? []
  const [name, set] = useState(''),
    [mins, minutes] = useState('4'),
    [secs, seconds] = useState('0')
  const watch = runs.find((r) => r.kind === 'watch')
  function create(preset: boolean) {
    const result = presetSchema.safeParse({
      name: name.trim() || 'Timer',
      seconds: Number(mins) * 60 + Number(secs),
    })
    if (
      !result.success ||
      Number(secs) >= 60 ||
      Number(secs) < 0 ||
      Number(mins) < 0
    )
      return report('Choose a duration from one second to seven days.')
    if (preset)
      void save(
        [preference(owner, { presets: [...presets, result.data] })],
        'Preset saved'
      )
    else put(start('countdown', result.data.name, result.data.seconds))
  }
  return (
    <div className="tool-stack">
      <h1>Timers</h1>
      <PermissionCard />
      <div className="tools-grid">
        <Panel className="tool-stack" caption="Countdown">
          <Input
            aria-label="Timer name"
            placeholder="Timer name"
            maxLength={100}
            value={name}
            onChange={(e) => set(e.target.value)}
          />
          <div className="tool-row">
            <label className="grow">
              Minutes
              <input
                type="number"
                min="0"
                value={mins}
                onChange={(e) => minutes(e.target.value)}
              />
            </label>
            <label className="grow">
              Seconds
              <input
                type="number"
                min="0"
                max="59"
                value={secs}
                onChange={(e) => seconds(e.target.value)}
              />
            </label>
          </div>
          <div className="tool-row">
            <button
              className="primary"
              id="command-timer"
              onClick={() => create(false)}
            >
              Start timer
            </button>
            <button onClick={() => create(true)}>Save preset</button>
          </div>
          {presets.map((p, i) => (
            <div key={i} className="tool-row">
              <button
                className="grow"
                onClick={() => put(start('countdown', p.name, p.seconds))}
              >
                {p.name} · {timeText(p.seconds)}
              </button>
              <button
                aria-label="Remove preset"
                onClick={() =>
                  void save([
                    preference(owner, {
                      presets: presets.filter((_, j) => j !== i),
                    }),
                  ])
                }
              >
                ×
              </button>
            </div>
          ))}
          {runs
            .filter((r) => r.kind === 'countdown')
            .map((r) => (
              <Running key={r.id} run={r} />
            ))}
        </Panel>
        <div className="tool-stack">
          <Panel className="tool-stack" caption="Stopwatch">
            {watch ? (
              <Running run={watch} />
            ) : (
              <button onClick={() => put(start('watch', 'Stopwatch'))}>
                Start stopwatch
              </button>
            )}
          </Panel>
          <Pomodoro />
        </div>
      </div>
    </div>
  )
}
