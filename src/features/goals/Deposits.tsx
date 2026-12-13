import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Data } from '../../data/model'
import { newDeposits, progress } from '../../lib/goals'
import { burstSize, pile } from '../../lib/coins'

type Drop = { id: string; count: number; previousCount: number; shine: boolean }
const Deposits = createContext(new Map<string, Drop>())
export function useDrop(goalId: string) {
  return useContext(Deposits).get(goalId)
}

// Keep the event above the shelf sections so the final coin follows a jar
// from Active to Completed. A sync acknowledgement must not interrupt a drop.
export function DepositEffects({
  data,
  children,
}: {
  data: Data
  children: ReactNode
}) {
  const previous = useRef(data)
  const [drops, setDrops] = useState(new Map<string, Drop>())
  useLayoutEffect(() => {
    const old = previous.current
    previous.current = data
    const added = newDeposits(old, data)
    if (!added.size) return
    const events = new Map<string, Drop>()
    for (const [id, rows] of added) {
      const completed =
        data.goals.some((g) => g.id === id && g.status === 'completed') &&
        old.goals.some((g) => g.id === id && g.status === 'active')
      const reached = data.milestones.some(
        (m) =>
          m.goal_id === id &&
          !m.deleted_at &&
          m.reached_at &&
          old.milestones.some((p) => p.id === m.id && !p.reached_at),
      )
      const goal = old.goals.find((g) => g.id === id)
      if (!goal) continue
      const previousCount = pile(progress(goal, old.goal_checkins).ratio).length
      events.set(id, {
        previousCount,
        id: crypto.randomUUID(),
        count: burstSize(rows.map((r) => r.value)),
        shine: completed || reached,
      })
    }
    setDrops(events)
  }, [data])
  useLayoutEffect(() => {
    if (!drops.size) return
    const timer = window.setTimeout(() => setDrops(new Map()), 1500)
    return () => window.clearTimeout(timer)
  }, [drops])
  return <Deposits.Provider value={drops}>{children}</Deposits.Provider>
}
