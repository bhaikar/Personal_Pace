import { expect, it } from 'vitest'
import { empty, fresh, settingsSchema } from '../src/data/model'
import { preference, combine } from '../src/data/preferences'
import { widgetNotes, noteCards } from '../src/lib/noteWidget'
import { widgetSnapshot, widgetRoute } from '../src/lib/widgets'
import { reorder } from '../src/lib/clocks'

const owner = crypto.randomUUID()
function setup() {
  const data = empty()
  data.notes = ['First', 'Second', 'Third', 'Fourth', 'Private', 'Removed'].map(
    (title, i) => ({
      ...fresh(owner),
      title,
      content: title + ' body',
      created_at: new Date(2026, 1, 10 - i).toISOString(),
      pinned: i === 4,
      deleted_at: i === 5 ? new Date().toISOString() : null,
      color: null,
    })
  )
  return data
}

it('keeps pinned and deleted notes out of the three slots and stale routes', () => {
  const data = setup()
  const visible = data.notes[0]
  expect(widgetRoute('note/' + visible.id, data)).toEqual({
    page: 'Notes',
    id: visible.id,
    order: false,
  })
  visible.pinned = true
  const snapshot = widgetSnapshot(data, new Date())
  expect(snapshot.notes.map((n) => n.title)).toEqual([
    'Second',
    'Third',
    'Fourth',
  ])
  expect(JSON.stringify(snapshot)).not.toMatch(
    /First|Private|Removed|user_id|created_at/
  )
  expect(widgetRoute('note/' + visible.id, data)).toEqual({
    page: 'Notes',
    id: '',
    order: false,
  })
  expect(widgetRoute('notes-order', data)).toEqual({
    page: 'Notes',
    id: '',
    order: true,
  })
  expect(widgetRoute('note/bad/path', data).page).toBe('Home')
  data.notes.forEach((n) => {
    n.pinned = true
  })
  expect(noteCards(data)).toEqual([])
})

it('moves in both directions and retains manual order across edits and synced preferences', () => {
  const data = setup()
  const ids = widgetNotes(data).map((n) => n.id)
  const order = reorder(reorder(ids, 3, 0), 1, 3)
  const change = preference(owner, { noteWidgetOrder: order, theme: 'dark' })
  if (change.table !== 'user_settings') throw Error('Expected preference')
  data.user_settings = [combine(undefined, change.row)]
  data.notes[0].updated_at = new Date().toISOString()
  data.notes.reverse()
  expect(noteCards(data).map((n) => n.title)).toEqual([
    'Fourth',
    'Second',
    'Third',
  ])
  data.notes.find((n) => n.title === 'Second')!.pinned = true
  expect(noteCards(data).map((n) => n.title)).toEqual([
    'Fourth',
    'Third',
    'First',
  ])
  expect(
    settingsSchema.safeParse({ noteWidgetOrder: [ids[0], ids[0]] }).success
  ).toBe(false)
})

it('bounds previews and omits all fields outside the display allowlist', () => {
  const data = setup()
  data.notes[0].content = 'long\n' + 'x'.repeat(1000)
  const card = noteCards(data)[0]
  expect(Object.keys(card).sort()).toEqual(['color', 'excerpt', 'id', 'title'])
  expect(card.excerpt).toHaveLength(72)
  expect(card.excerpt).not.toContain('\n')
})
