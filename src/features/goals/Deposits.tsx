import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Data } from '../../data/model'
import { achievements, newDeposits, progress } from '../../lib/goals'
import { feedback } from '../../haptics'
import { playCoin, unlockSound } from './coinSound'
import { burstSize, pile } from '../../lib/coins'

type Drop = { id: string; count: number; previousCount: number; shine: boolean }
const Deposits = createContext(new Map<string, Drop>())
export function useDrops() {
  return useContext(Deposits)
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
  useEffect(() => {
    window.addEventListener('click', unlockSound, true)
    window.addEventListener('keydown', unlockSound, true)
    return () => {
      window.removeEventListener('click', unlockSound, true)
      window.removeEventListener('keydown', unlockSound, true)
    }
  }, [])
  const previous = useRef(data)
  const [drops, setDrops] = useState(new Map<string, Drop>())
  useLayoutEffect(() => {
    const old = previous.current
    previous.current = data
    const added = newDeposits(old, data)
    const { completed, reached } = achievements(old, data)
    const shine = new Set([
      ...completed.map((g) => g.id),
      ...reached.map((m) => m.goal_id),
    ])
    if (!added.size && !shine.size) {
      if (drops.size && newDeposits(data, old).size) setDrops(new Map())
      return
    }
    const events = new Map<string, Drop>()
    for (const id of new Set([...added.keys(), ...shine])) {
      const rows = added.get(id) ?? []
      const goal = old.goals.find((g) => g.id === id)
      if (!goal) continue
      const previousCount = pile(progress(goal, old.goal_checkins).ratio).length
      events.set(id, {
        previousCount,
        id: crypto.randomUUID(),
        count: burstSize(rows.map((r) => r.value)),
        shine: shine.has(id),
      })
    }
    setDrops(events)
    feedback(completed.length > 0, reached.length > 0)
    if (added.size) playCoin()
  }, [data, drops])
  useLayoutEffect(() => {
    if (!drops.size) return
    const timer = window.setTimeout(() => setDrops(new Map()), 1500)
    return () => window.clearTimeout(timer)
  }, [drops])
  return <Deposits.Provider value={drops}>{children}</Deposits.Provider>
}
