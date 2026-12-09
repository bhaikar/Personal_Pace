import { useWorkspace } from '../../app/workspace'
import { Jar } from './Jar'
import { CheckIn } from './GoalDetail'
export function TodayGoals() {
  const { data } = useWorkspace()
  const goals = data.goals.filter((g) => g.status === 'active' && !g.deleted_at)
  return (
    <section className="card today-goals">
      <h2>Goals</h2>
      {goals.length ? (
        goals.map((goal) => (
          <div key={goal.id} className="goal-line">
            <Jar
              small
              goal={goal}
              rows={data.goal_checkins}
              milestones={data.milestones}
            />
            <strong>{goal.title}</strong>
            <CheckIn goal={goal} />
          </div>
        ))
      ) : (
        <p>No active goals.</p>
      )}
    </section>
  )
}
