import { expect, it } from 'vitest'
import { fresh } from '../src/data/model'
import { conflicted, reposition } from '../src/lib/editing'
const base = {
  ...fresh(crypto.randomUUID()),
  title: 'A',
  content: '',
  created_at: new Date().toISOString(),
  color: null,
  pinned: false,
}
it('distinguishes autosave echoes from edits and deletion on another device', () => {
  const mine = { ...base, title: 'B' }
  expect(conflicted(mine, base, [mine])).toBe(false)
  expect(conflicted({ ...base, content: 'remote' }, base, [mine])).toBe(true)
  expect(conflicted({ ...base, deleted_at: base.created_at }, base, [])).toBe(
    true,
  )
})
it('moves one item fractionally or rebalances concurrent ties', () => {
  const items = [1, 2, 3].map((position) => ({
    ...fresh(base.user_id),
    position,
    checklist_id: base.id,
    done: false,
    text: 'a',
  }))
  expect(reposition(items, 2, 1)).toEqual([{ ...items[2], position: 1.5 }])
  expect(reposition(items, 0, 2)[0].position).toBe(4)
  items[1].position = 1
  expect(reposition(items, 2, 1).map((i) => i.position)).toEqual([0, 1, 2])
})
