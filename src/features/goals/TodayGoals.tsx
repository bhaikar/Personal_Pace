import { Target } from 'lucide-react'
import { useWorkspace } from '../../app/workspace'
import { progress, goalAmount } from '../../lib/goals'
import { useDrops } from './Deposits'
import { Jar } from './Jar'
import { CheckIn } from './GoalDetail'
export function TodayGoals() {
  const { data } = useWorkspace()
  const drops = useDrops()
  // Keep the final drop visible before the completed jar leaves Today.
  const goals = data.goals.filter(
    (g) =>
      !g.deleted_at &&
      (g.status === 'active' || (g.status === 'completed' && drops.has(g.id))),
  )
  return (
    <section className="card today-goals">
      <header className="section-head">
        <h2>
          <Target size={19} /> Goals
        </h2>
        <span className="count">{goals.length}</span>
      </header>
      {goals.length ? (
        goals.map((goal) => {
          const { value, ratio } = progress(goal, data.goal_checkins)
          return (
            <div key={goal.id} className="goal-line">
              <Jar
                small
                compact
                goal={goal}
                rows={data.goal_checkins}
                milestones={data.milestones}
              />
              <span>
                <strong>{goal.title}</strong>
                <small>
                  {goalAmount(value, goal.unit)} · {Math.round(ratio * 100)}%
                </small>
              </span>
              {goal.status === 'active' ? (
                <CheckIn goal={goal} />
              ) : (
                <strong>Completed</strong>
              )}
            </div>
          )
        })
      ) : (
        <p>No active goals.</p>
      )}
    </section>
  )
}
