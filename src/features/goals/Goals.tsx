import { Tile, Button } from '../../app/ui'
import { itemColors } from '../../app/itemColors'
import { useState } from 'react'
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
export function Goals() {
  const w = useWorkspace(),
    [selected, select] = useState(''),
    [draft, setDraft] = useState<Goal | null>(null)
  const goals = w.data.goals.filter((g) => !g.deleted_at),
    goal = goals.find((g) => g.id === selected)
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
            <button className="primary" onClick={create}>
              <Plus size={17} />
              New goal
            </button>
          </header>
          {(['active', 'completed', 'archived'] as const).map((status) => (
            <section key={status} className="goal-section">
              <h2>{status[0].toUpperCase() + status.slice(1)}</h2>
              <div className="jar-shelf">
                {goals
                  .filter((g) => g.status === status)
                  .map((g) => (
                    <Tile
                      className="jar-card"
                      heading={
                        <>
                          <i
                            className="color-dot"
                            style={{ background: g.color }}
                          />{' '}
                          {g.title}
                        </>
                      }
                      left={
                        g.target_date ? 'Due ' + g.target_date : 'No deadline'
                      }
                      right={
                        Math.round(
                          progress(g, w.data.goal_checkins).ratio * 100
                        ) + '%'
                      }
                      key={g.id}
                      onClick={() => select(g.id)}
                    >
                      <Jar
                        small
                        goal={g}
                        rows={w.data.goal_checkins}
                        milestones={w.data.milestones}
                      />
                    </Tile>
                  ))}
              </div>
              {!goals.some((g) => g.status === status) && (
                <p className="goal-empty">No {status} goals</p>
              )}
            </section>
          ))}
        </>
      )}
      {draft && <GoalForm goal={draft} close={() => setDraft(null)} />}
    </>
  )
}
