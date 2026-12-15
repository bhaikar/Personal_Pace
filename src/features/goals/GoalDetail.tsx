import { Bar } from '../../app/ui'
import { useState } from 'react'
import { useWorkspace } from '../../app/workspace'
import { Dialog } from '../../app/Dialog'
import {
  checkinSchema,
  milestoneSchema,
  type Goal,
  type Milestone,
} from '../../data/model'
import { Coins, Plus } from 'lucide-react'
import { entriesFor, goalAmount, pace, progress, streak } from '../../lib/goals'
import { dayKey, timeLabel } from '../../lib/tasks'
import { Jar } from './Jar'
export function CheckIn({
  goal,
  drop = false,
  custom = false,
}: {
  goal: Goal
  drop?: boolean
  custom?: boolean
}) {
  const w = useWorkspace(),
    [open, setOpen] = useState(false),
    [value, setValue] = useState('1'),
    [note, setNote] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function add(amount: number, memo: string) {
    setBusy(true)
    try {
      const at = new Date().toISOString()
      const row = checkinSchema.parse({
        id: crypto.randomUUID(),
        user_id: w.owner,
        goal_id: goal.id,
        task_id: null,
        value: amount,
        note: memo.trim() || null,
        checked_at: at,
        updated_at: at,
        deleted_at: null,
      })
      await w.save([{ table: 'goal_checkins', row }], 'Check-in added', [
        { table: 'goal_checkins', row: { ...row, deleted_at: at } },
      ])
      setOpen(false)
      setValue('1')
      setNote('')
      setError('')
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setError(msg)
      w.report(msg)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="check-actions">
      <button
        disabled={busy}
        className="primary"
        aria-label={drop ? 'Drop a coin' : 'Check in to ' + goal.title}
        onClick={() => void add(1, '')}
      >
        {drop ? (
          'Drop a coin'
        ) : (
          <>
            <Coins size={18} aria-hidden="true" /> Check in
          </>
        )}
      </button>
      {custom && (
        <button
          className="secondary"
          aria-label="Custom check-in"
          onClick={() => setOpen(true)}
        >
          <Plus size={20} aria-hidden="true" />
        </button>
      )}
      {open && (
        <Dialog title="Custom check-in" close={() => setOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void add(Number(value), note)
            }}
          >
            <label>
              Amount {goal.unit && '(' + goal.unit + ')'}
              <input
                required
                autoFocus
                type="number"
                inputMode="decimal"
                step="any"
                min="0.000000001"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <label>
              Note
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              Save check-in
            </button>
          </form>
        </Dialog>
      )}
    </div>
  )
}
export function GoalDetail({ goal, back }: { goal: Goal; back: () => void }) {
  const w = useWorkspace(),
    entries = entriesFor(goal.id, w.data.goal_checkins).sort(
      (a, b) => Date.parse(b.checked_at) - Date.parse(a.checked_at)
    )
  const { value, ratio } = progress(goal, entries),
    rate = pace(goal, ratio)
  const milestones = w.data.milestones
    .filter((m) => m.goal_id === goal.id && !m.deleted_at)
    .sort((a, b) => a.target_value - b.target_value)
  const [draft, setDraft] = useState<Milestone | null>(null),
    [error, setError] = useState('')
  const taskNames = new Map(
    w.data.tasks.filter((t) => !t.deleted_at).map((t) => [t.id, t.title])
  )
  const history = new Map<string, typeof entries>()
  for (const entry of entries) {
    const key = dayKey(new Date(entry.checked_at))
    const group = history.get(key)
    if (group) group.push(entry)
    else history.set(key, [entry])
  }
  function addMilestone() {
    setError('')
    setDraft({
      id: crypto.randomUUID(),
      goal_id: goal.id,
      user_id: w.owner,
      title: '',
      target_value: goal.target_value,
      reached_at: null,
      deleted_at: null,
      updated_at: new Date().toISOString(),
    })
  }
  function update(patch: Partial<Goal>, message: string) {
    void w
      .save([{ table: 'goals', row: { ...goal, ...patch } }], message, [
        { table: 'goals', row: goal },
      ])
      .then(() => {
        if (patch.deleted_at) back()
      })
      .catch((e) => w.report(String(e)))
  }
  return (
    <div className="goal-detail">
      <section className="card goal-summary">
        <Jar goal={goal} rows={entries} milestones={milestones} />
        <div>
          <h2>
            {goalAmount(value, goal.unit)} /{' '}
            {goalAmount(goal.target_value, goal.unit)}
          </h2>
          <p>
            <Bar ratio={ratio} /> · {goal.status}
          </p>
          <p>{goal.description}</p>
          <p>
            {streak(entries)} day streak{rate ? ' · ' + rate : ''}
          </p>
          {goal.target_date && <p>Due {goal.target_date}</p>}
          {goal.status !== 'archived' && <CheckIn goal={goal} custom />}
        </div>
      </section>
      <section className="card">
        <header className="section-head">
          <h2>Milestones</h2>
          <button onClick={addMilestone}>Add milestone</button>
        </header>
        {milestones.map((m) => (
          <div className="goal-line" key={m.id}>
            <span>
              {m.reached_at ? '✓ ' : ''}
              {m.title} · {goalAmount(m.target_value, goal.unit)}
            </span>
            <button
              onClick={() => {
                setError('')
                setDraft(m)
              }}
            >
              Edit
            </button>
            <button
              onClick={() =>
                void w
                  .save(
                    [
                      {
                        table: 'milestones',
                        row: { ...m, deleted_at: new Date().toISOString() },
                      },
                    ],
                    'Milestone deleted',
                    [{ table: 'milestones', row: m }]
                  )
                  .catch((e) => w.report(String(e)))
              }
            >
              Delete
            </button>
          </div>
        ))}
      </section>
      <section className="card">
        <h2>Check-in history</h2>
        {!history.size && <p>No check-ins yet.</p>}
        {[...history].map(([date, rows]) => (
          <section key={date}>
            <h3>{date}</h3>
            {rows.map((row) => (
              <div key={row.id} className="goal-line">
                <span>
                  <strong>+{goalAmount(row.value, goal.unit)}</strong> ·{' '}
                  {timeLabel(row.checked_at)}
                  {row.task_id && (
                    <p>Task · {taskNames.get(row.task_id) ?? 'Deleted task'}</p>
                  )}
                  {row.note && <p>{row.note}</p>}
                </span>
                <button
                  onClick={() =>
                    void w
                      .save(
                        [
                          {
                            table: 'goal_checkins',
                            row: {
                              ...row,
                              deleted_at: new Date().toISOString(),
                            },
                          },
                        ],
                        'Check-in deleted',
                        [{ table: 'goal_checkins', row }]
                      )
                      .catch((e) => w.report(String(e)))
                  }
                >
                  Delete
                </button>
              </div>
            ))}
          </section>
        ))}
      </section>
      <div className="check-actions">
        {goal.status !== 'active' && (
          <button
            onClick={() =>
              update({ status: 'active', completed_at: null }, 'Goal reopened')
            }
          >
            Reopen goal
          </button>
        )}
        {goal.status !== 'archived' && (
          <button
            onClick={() => update({ status: 'archived' }, 'Goal archived')}
          >
            Archive goal
          </button>
        )}
        <button
          className="danger"
          onClick={() =>
            update({ deleted_at: new Date().toISOString() }, 'Goal deleted')
          }
        >
          Delete goal
        </button>
      </div>
      {draft && (
        <Dialog title="Milestone" close={() => setDraft(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                await w.save(
                  [{ table: 'milestones', row: milestoneSchema.parse(draft) }],
                  'Milestone saved'
                )
                setDraft(null)
              } catch (err) {
                setError(String(err))
              }
            }}
          >
            <label>
              Name
              <input
                required
                autoFocus
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              Target value
              <input
                type="number"
                required
                min="0.000000001"
                step="any"
                value={draft.target_value || ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    target_value: e.target.valueAsNumber || 0,
                  })
                }
              />
            </label>
            <div className="pills">
              {[25, 50, 75, 100].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      title: draft.title || n + '%',
                      target_value: (goal.target_value * n) / 100,
                    })
                  }
                >
                  {n}%
                </button>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="primary">Save milestone</button>
          </form>
        </Dialog>
      )}
    </div>
  )
}
