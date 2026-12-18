import { useDrops } from './Deposits'
import { CheckIn } from './GoalDetail'
import { goalAmount, streak, entriesFor } from '../../lib/goals'
import { SegmentedControl, ProgressBar } from '../../app/ui'
import { Tile, Button } from '../../app/ui'
import { itemColors } from '../../app/itemColors'
import { useState } from 'react'
import { isNative } from '../../platform'
import { pinJar } from '../../app/WidgetSync'
import { ArrowLeft, Plus } from 'lucide-react'
import { Dialog } from '../../app/Dialog'
import { useWorkspace } from '../../app/workspace'
import { goalSchema, type Goal } from '../../data/model'
import { progress } from '../../lib/goals'
import { dayKey } from '../../lib/tasks'
import './goals.css'
import { GoalDetail } from './GoalDetail'
import { Jar } from './Jar'
function GoalForm({ goal, close }: { goal: Goal; close: () => void }) {
  const w = useWorkspace(),
    [draft, set] = useState(goal),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  return (
    <Dialog
      title={
        w.data.goals.some((g) => g.id === goal.id) ? 'Edit goal' : 'New goal'
      }
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          try {
            const row = goalSchema.parse(draft)
            await w.save([{ table: 'goals', row }], 'Goal saved')
            close()
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err))
          } finally {
            setBusy(false)
          }
        }}
      >
        <label>
          Title
          <input
            autoFocus
            required
            maxLength={300}
            value={draft.title}
            onChange={(e) => set({ ...draft, title: e.target.value })}
          />
        </label>
        <label>
          Description
          <textarea
            value={draft.description ?? ''}
            onChange={(e) => set({ ...draft, description: e.target.value })}
          />
        </label>
        <div className="fields">
          <label>
            Target
            <input
              type="number"
              required
              step="any"
              min="0.000000001"
              value={draft.target_value || ''}
              onChange={(e) =>
                set({ ...draft, target_value: e.target.valueAsNumber || 0 })
              }
            />
          </label>
          <label>
            Unit
            <input
              placeholder="e.g. pages, ₹, $"
              value={draft.unit ?? ''}
              onChange={(e) => set({ ...draft, unit: e.target.value })}
            />
          </label>
        </div>
        <div className="fields">
          <label>
            Start date
            <input
              type="date"
              required
              value={draft.start_date}
              onChange={(e) => set({ ...draft, start_date: e.target.value })}
            />
          </label>
          <label>
            Deadline
            <input
              type="date"
              min={draft.start_date}
              value={draft.target_date ?? ''}
              onChange={(e) =>
                set({ ...draft, target_date: e.target.value || null })
              }
            />
          </label>
        </div>
        <label>
          Jar color
          <input
            type="color"
            value={draft.color}
            onChange={(e) => set({ ...draft, color: e.target.value })}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          Save goal
        </button>
      </form>
    </Dialog>
  )
}
export function Goals({ initialGoal = '' }: { initialGoal?: string }) {
  const w = useWorkspace(),
    [selected, select] = useState(initialGoal),
    [draft, setDraft] = useState<Goal | null>(null)
  const goals = w.data.goals.filter((g) => !g.deleted_at),
    goal = goals.find((g) => g.id === selected)
  const [status, setStatus] = useState<'Active' | 'Completed' | 'Archived'>(
      'Active'
    ),
    [highlighted, highlight] = useState('')
  const drops = useDrops()
  const group = goals.filter(
    (g) =>
      g.status === status.toLowerCase() ||
      (status === 'Active' && g.status === 'completed' && drops.has(g.id))
  )
  const featured = group.find((g) => g.id === highlighted) ?? group[0],
    amount = featured && progress(featured, w.data.goal_checkins)
  const marks = w.data.milestones
    .filter((m) => !m.deleted_at && m.goal_id === featured?.id)
    .sort((a, b) => a.target_value - b.target_value)
  function create() {
    const now = new Date().toISOString()
    setDraft({
      id: crypto.randomUUID(),
      user_id: w.owner,
      title: '',
      description: '',
      color: itemColors.goal,
      unit: '',
      target_value: 10,
      start_date: dayKey(),
      target_date: null,
      status: 'active',
      completed_at: null,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    })
  }
  return (
    <>
      {goal ? (
        <div className="split">
          <div className="master">
            {goals.map((g) => (
              <Button
                key={g.id}
                aria-pressed={g.id === goal.id}
                onClick={() => select(g.id)}
              >
                {g.title}
              </Button>
            ))}
          </div>
          <div>
            <button
              data-native-back
              className="quiet"
              onClick={() => select('')}
            >
              <ArrowLeft size={16} />
              All goals
            </button>
            <header className="page-head">
              <h1>{goal.title}</h1>
              <button onClick={() => setDraft(goal)}>Edit goal</button>
            </header>
            <GoalDetail key={goal.id} goal={goal} back={() => select('')} />
          </div>
        </div>
      ) : (
        <>
          <header className="page-head">
            <h1>Goals</h1>
            {isNative() && (
              <Button onClick={() => void pinJar(w.report)}>Add widget</Button>
            )}
            <Button className="round" aria-label="New goal" onClick={create}>
              <Plus />
            </Button>
          </header>
          <SegmentedControl
            label="Goal status"
            options={['Active', 'Completed', 'Archived'] as const}
            value={status}
            onChange={setStatus}
          />
          {featured && amount ? (
            <div className="split shelf">
              <section className="card showcase">
                <Jar
                  goal={featured}
                  rows={w.data.goal_checkins}
                  milestones={[]}
                />
                <button className="quiet" onClick={() => select(featured.id)}>
                  <b>{featured.title}</b> ›
                </button>
                <div className="balance">
                  {goalAmount(amount.value, featured.unit)}{' '}
                  <small>
                    of {goalAmount(featured.target_value, featured.unit)}
                  </small>
                </div>
                <ProgressBar
                  ratio={amount.ratio}
                  ticks={marks.map(
                    (m) => m.target_value / featured.target_value
                  )}
                />
                <div className="milestones">
                  {marks.map((m) => (
                    <small key={m.id}>
                      {Math.round(
                        (m.target_value / featured.target_value) * 100
                      )}
                      %{m.reached_at ? ' ✓' : ''}
                    </small>
                  ))}
                  <small>
                    {streak(entriesFor(featured.id, w.data.goal_checkins))}-day
                    streak
                  </small>
                </div>
                {featured.status !== 'archived' ? (
                  <CheckIn goal={featured} drop />
                ) : (
                  <Button onClick={() => select(featured.id)}>Details</Button>
                )}
              </section>
              <div className="goal-grid">
                {group.map((g) => {
                  const p = progress(g, w.data.goal_checkins)
                  return (
                    <Tile
                      heading={g.title}
                      left={goalAmount(p.value, g.unit)}
                      right={Math.round(100 * p.ratio) + '%'}
                      key={g.id}
                      aria-pressed={g === featured}
                      onClick={() =>
                        g === featured ? select(g.id) : highlight(g.id)
                      }
                    >
                      <ProgressBar ratio={p.ratio} />
                    </Tile>
                  )
                })}
              </div>
            </div>
          ) : (
            <p className="empty">No {status.toLowerCase()} goals</p>
          )}
        </>
      )}
      {draft && <GoalForm goal={draft} close={() => setDraft(null)} />}
    </>
  )
}
