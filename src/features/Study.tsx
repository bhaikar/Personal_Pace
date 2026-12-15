import { MasterDetail, Stat, Bar, Sparkline } from '../app/ui'
import { itemColors } from '../app/itemColors'
import { useState } from 'react'
import { Dialog } from '../app/Dialog'
import { useWorkspace } from '../app/workspace'
import { useTimers } from '../app/TimerProvider'
import { useAwake } from '../app/alerts'
import {
  fresh,
  studySchema,
  subjectSchema,
  type Subject,
  type StudySession,
} from '../data/model'
import { examDays, studyTotals, weeklyProgress, minutes } from '../lib/study'
import { defaults, start, timeText } from '../lib/timers'
import { localInput } from '../lib/tasks'
import { Running } from './Focus'

function SubjectForm({ row, close }: { row: Subject; close: () => void }) {
  const { save } = useWorkspace(),
    [error, warn] = useState('')
  return (
    <Dialog title={row.name ? 'Edit subject' : 'Add subject'} close={close}>
      <form
        className="tool-stack"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const parsed = subjectSchema.safeParse({
            ...row,
            name: f.get('name'),
            color: f.get('color'),
            weekly_target_minutes: f.get('target')
              ? Number(f.get('target'))
              : null,
            exam_date: f.get('exam') || null,
          })
          if (!parsed.success)
            return warn(
              'Enter a subject and a positive whole number for the optional target.'
            )
          void save([{ table: 'study_subjects', row: parsed.data }])
            .then(close)
            .catch((e) => warn(String(e)))
        }}
      >
        <label>
          Name
          <input name="name" required defaultValue={row.name} />
        </label>
        <label className="tool-row">
          Color
          <input
            type="color"
            name="color"
            defaultValue={row.color ?? itemColors.subject}
          />
        </label>
        <label>
          Weekly target in minutes
          <input
            type="number"
            min={1}
            name="target"
            defaultValue={row.weekly_target_minutes ?? ''}
          />
        </label>
        <label>
          Exam date
          <input type="date" name="exam" defaultValue={row.exam_date ?? ''} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">Save subject</button>
      </form>
    </Dialog>
  )
}
function SessionForm({ row, close }: { row: StudySession; close: () => void }) {
  const { data, save } = useWorkspace(),
    [error, warn] = useState('')
  return (
    <Dialog title="Study session" close={close}>
      <form
        className="tool-stack"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const date = new Date(String(f.get('date')))
          if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now())
            return warn('Choose a past start time.')
          const parsed = studySchema.safeParse({
            ...row,
            subject_id: f.get('subject') || null,
            started_at: date.toISOString(),
            duration_seconds:
              Number(f.get('minutes')) * 60 + Number(f.get('seconds')),
            note: f.get('note') || null,
          })
          if (!parsed.success)
            return warn('Enter a duration of at least one second.')
          void save(
            [{ table: 'study_sessions', row: parsed.data }],
            'Session saved'
          )
            .then(close)
            .catch((e) => warn(String(e)))
        }}
      >
        <label>
          Subject
          <select name="subject" defaultValue={row.subject_id ?? ''}>
            <option value="">General</option>
            {data.study_subjects
              .filter(
                (s) => !s.deleted_at && (!s.archived || s.id === row.subject_id)
              )
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Started
          <input
            name="date"
            type="datetime-local"
            required
            max={localInput(new Date().toISOString())}
            defaultValue={localInput(row.started_at)}
          />
        </label>
        <div className="tool-row">
          <label className="grow">
            Minutes
            <input
              name="minutes"
              type="number"
              min={0}
              required
              defaultValue={Math.floor(row.duration_seconds / 60)}
            />
          </label>
          <label className="grow">
            Seconds
            <input
              name="seconds"
              type="number"
              min={0}
              max={59}
              defaultValue={row.duration_seconds % 60}
            />
          </label>
        </div>
        <label>
          Note
          <input name="note" defaultValue={row.note ?? ''} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">Save session</button>
      </form>
    </Dialog>
  )
}
function Progress({ subject, seconds }: { subject: Subject; seconds: number }) {
  const fraction = weeklyProgress(subject, seconds)
  return (
    <div>
      <div className="section-head">
        <h3
          style={{
            borderLeft: '1px solid ' + (subject.color ?? itemColors.subject),
            paddingLeft: 8,
          }}
        >
          {subject.name}
        </h3>
        <small>
          {minutes(seconds)}
          {fraction !== null ? ' / ' + subject.weekly_target_minutes : ''} min
        </small>
      </div>
      {fraction !== null && <Bar ratio={fraction} />}
    </div>
  )
}
export function StudySummary({
  now,
  detail = false,
}: {
  now: Date
  detail?: boolean
}) {
  const { data } = useWorkspace(),
    totals = studyTotals(data.study_sessions, now)
  const max = Math.max(...totals.chart.map((d) => d.seconds), 1)
  return (
    <div className="tool-stack">
      <div className="tool-row">
        <Stat label="minutes today" value={minutes(totals.today)} />
        <Sparkline values={totals.chart.map((d) => d.seconds)} />
      </div>
      <p>
        {minutes(totals.week)} min this week · {totals.streak} day streak
      </p>
      {!detail &&
        data.study_subjects
          .filter(
            (s) => !s.deleted_at && (!s.archived || totals.bySubject.has(s.id))
          )
          .map((s) => (
            <Progress
              key={s.id}
              subject={s}
              seconds={totals.bySubject.get(s.id) ?? 0}
            />
          ))}
      {totals.bySubject.has(null) && (
        <small>
          General · {minutes(totals.bySubject.get(null)!)} min this week
        </small>
      )}
      {detail && (
        <div className="bars">
          {totals.chart.map(({ day, seconds }, i) => (
            <div key={i} className={i === 6 ? 'current' : ''}>
              <b>{minutes(seconds)}</b>
              <i style={{ height: (seconds / max) * 100 + 3 }} />
              <small>{day.toLocaleDateString([], { weekday: 'short' })}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
export function Study({ now }: { now: Date }) {
  const { owner, data, save } = useWorkspace(),
    { runs, put } = useTimers()
  const [subject, edit] = useState<Subject>(),
    [session, log] = useState<StudySession>(),
    [archive, show] = useState(false)
  const subjects = data.study_subjects.filter((s) => !s.deleted_at)
  const sessions = data.study_sessions
    .filter((r) => !r.deleted_at)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
  const active = runs.filter((r) => r.subject)
  useAwake(active.length > 0)
  const totals = studyTotals(sessions, now)
  return (
    <div className="tool-stack">
      <h1>Study Time</h1>
      <div className="tool-row">
        <button
          className="primary"
          onClick={() =>
            edit({
              ...fresh(owner),
              name: '',
              color: itemColors.subject,
              weekly_target_minutes: null,
              exam_date: null,
              archived: false,
            })
          }
        >
          Add subject
        </button>
        <button
          onClick={() =>
            log({
              ...fresh(owner),
              subject_id: subjects.find((s) => !s.archived)?.id ?? null,
              note: null,
              started_at: new Date().toISOString(),
              duration_seconds: 1500,
              source: 'manual',
            })
          }
        >
          Log session
        </button>
      </div>
      {active.map((r) => (
        <section key={r.id} className="card">
          <Running run={r} />
        </section>
      ))}
      <section className="card">
        <StudySummary now={now} detail />
      </section>
      <header className="section-head">
        <h2>Weekly progress</h2>
        <button onClick={() => show(!archive)}>
          {archive ? 'Show active' : 'Show archived'}
        </button>
      </header>
      <div>
        <MasterDetail
          items={subjects.filter((s) => s.archived === archive)}
          label={(s) => s.name}
          render={(s) => {
            const days = s.exam_date ? examDays(s.exam_date, now) : null
            return (
              <section key={s.id} className="card tool-stack">
                <Progress
                  subject={s}
                  seconds={totals.bySubject.get(s.id) ?? 0}
                />
                {days !== null && (
                  <small>
                    {days === 0
                      ? 'Exam today'
                      : days > 0
                      ? days + ' days to exam'
                      : 'Exam passed'}{' '}
                    · {s.exam_date}
                  </small>
                )}
                <div className="tool-row">
                  {!archive && (
                    <>
                      <button
                        className="primary"
                        disabled={!!active.length}
                        onClick={() =>
                          put(start('study', s.name, 0, { subject: s.id }))
                        }
                      >
                        Study timer
                      </button>
                      <button
                        disabled={
                          !!active.length ||
                          runs.some((r) => r.kind === 'pomodoro')
                        }
                        onClick={() =>
                          put(
                            start('pomodoro', s.name, 0, {
                              subject: s.id,
                              config:
                                data.user_settings[0]?.settings.pomodoro ??
                                defaults,
                            })
                          )
                        }
                      >
                        Pomodoro
                      </button>
                    </>
                  )}
                  <button onClick={() => edit(s)}>Edit</button>
                  <button
                    onClick={() =>
                      void save([
                        {
                          table: 'study_subjects',
                          row: { ...s, archived: !archive },
                        },
                      ])
                    }
                  >
                    {archive ? 'Restore' : 'Archive'}
                  </button>
                </div>
              </section>
            )
          }}
        />
        {!subjects.some((s) => s.archived === archive) && (
          <p className="empty">
            {archive
              ? 'No archived subjects.'
              : 'Add a subject to start timing your study.'}
          </p>
        )}
      </div>
      <section className="card tool-stack">
        <h2>Recent sessions</h2>
        {!sessions.length && (
          <p>Log your first session or start a subject timer.</p>
        )}
        {sessions.slice(0, 30).map((r) => (
          <div key={r.id} className="tool-row tool-item">
            <div className="grow">
              <h3>
                {subjects.find((s) => s.id === r.subject_id)?.name ?? 'General'}{' '}
                · {timeText(r.duration_seconds)}
              </h3>
              <small>
                {new Date(r.started_at).toLocaleString()} · {r.source}
              </small>
              <p>{r.note}</p>
            </div>
            <button onClick={() => log(r)}>Edit</button>
            <button
              onClick={() =>
                void save(
                  [
                    {
                      table: 'study_sessions',
                      row: { ...r, deleted_at: new Date().toISOString() },
                    },
                  ],
                  'Session deleted',
                  [{ table: 'study_sessions', row: r }]
                )
              }
            >
              Delete
            </button>
          </div>
        ))}
      </section>
      {subject && <SubjectForm row={subject} close={() => edit(undefined)} />}
      {session && <SessionForm row={session} close={() => log(undefined)} />}
    </div>
  )
}
