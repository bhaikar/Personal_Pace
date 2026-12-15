import { MasterDetail, Tabs, Bar } from '../app/ui'
import { useRef, useState } from 'react'
import { GripVertical, Trash2 } from 'lucide-react'
import { useWorkspace } from '../app/workspace'
import { fresh, type Checklist, type Item, type Change } from '../data/model'
import { ordered, reposition } from '../lib/editing'
import { Colors, PinDelete, Move } from './ToolControls'

export function MiniList({ list }: { list: Checklist }) {
  const { data, save } = useWorkspace()
  const rows = ordered(data.checklist_items, list.id)
  return (
    <div className="tool-stack">
      <h3>{list.title}</h3>
      <Progress items={rows} />
      {rows.slice(0, 4).map((r) => (
        <label key={r.id} className="tool-row">
          <input
            type="checkbox"
            checked={r.done}
            onChange={() =>
              void save([
                { table: 'checklist_items', row: { ...r, done: !r.done } },
              ])
            }
          />
          {r.text}
        </label>
      ))}
    </div>
  )
}
function Progress({ items }: { items: Item[] }) {
  const done = items.filter((i) => i.done).length
  return (
    <div>
      <small>
        {done} of {items.length} done
      </small>
      <div>
        <Bar ratio={done / (items.length || 1)} />
      </div>
    </div>
  )
}
function ListCard({ list }: { list: Checklist }) {
  const { data, save, report } = useWorkspace(),
    [text, type] = useState(''),
    drag = useRef('')
  const items = ordered(data.checklist_items, list.id)
  const edit = (patch: Partial<Checklist>) =>
    save([{ table: 'checklists', row: { ...list, ...patch } }])
  function change(rows: Item[], message?: string) {
    const changes = (arr: Item[]): Change[] =>
      arr.map((row) => ({ table: 'checklist_items', row }))
    return save(
      changes(rows),
      message,
      message
        ? changes(items.filter((i) => rows.some((r) => r.id === i.id)))
        : undefined
    ).catch((e) => report(String(e)))
  }
  function duplicate() {
    const copy = {
      ...list,
      id: crypto.randomUUID(),
      title: list.title + ' (copy)',
      archived: false,
      pinned: false,
      created_at: new Date().toISOString(),
    }
    void save(
      [
        { table: 'checklists', row: copy },
        ...items.map((i) => ({
          table: 'checklist_items' as const,
          row: { ...i, id: crypto.randomUUID(), checklist_id: copy.id },
        })),
      ],
      'List duplicated'
    )
  }
  return (
    <article
      className="card tool-stack"
      style={{ borderTopColor: list.color ?? undefined, borderTopWidth: 1 }}
    >
      <input
        className="font-semibold"
        aria-label="Checklist title"
        key={list.title}
        defaultValue={list.title}
        onBlur={(e) => {
          const title = e.target.value.trim()
          if (!title) e.target.value = list.title
          else if (title !== list.title) void edit({ title })
        }}
      />
      <Progress items={items} />
      {items.map((item, i) => {
        const move = (from: number, to: number) => {
          const changes = reposition(items, from, to)
          if (changes.length) void change(changes)
        }
        return (
          <div
            className="tool-item"
            key={item.id}
            data-item={item.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              move(
                items.findIndex((r) => r.id === drag.current),
                i
              )
              drag.current = ''
            }}
          >
            <div className="tool-row">
              <button
                className="icon"
                aria-label="Drag to reorder"
                style={{ touchAction: 'none', cursor: 'grab' }}
                draggable
                onDragStart={(e) => {
                  drag.current = item.id
                  e.dataTransfer.setData('text/plain', item.id)
                }}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch')
                    e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerUp={(e) => {
                  if (e.pointerType === 'touch') {
                    const target = document
                      .elementFromPoint(e.clientX, e.clientY)
                      ?.closest<HTMLElement>('[data-item]')
                    move(
                      i,
                      items.findIndex((r) => r.id === target?.dataset.item)
                    )
                  }
                }}
              >
                <GripVertical size={18} />
              </button>
              <label style={{ padding: '10px 4px' }}>
                <input
                  type="checkbox"
                  aria-label={'Check ' + item.text}
                  checked={item.done}
                  onChange={() => void change([{ ...item, done: !item.done }])}
                />
              </label>
              <input
                className="grow"
                aria-label="Item text"
                style={{
                  textDecoration: item.done ? 'line-through' : undefined,
                }}
                key={item.text}
                defaultValue={item.text}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                }}
                onBlur={(e) => {
                  const text = e.target.value.trim()
                  if (!text) e.target.value = item.text
                  else if (text !== item.text) void change([{ ...item, text }])
                }}
              />
              <details>
                <summary aria-label="Item actions" style={{ padding: '12px' }}>
                  •••
                </summary>
                <Move
                  index={i}
                  count={items.length}
                  move={(to) => move(i, to)}
                />
                <button
                  className="icon"
                  aria-label="Remove item"
                  onClick={() =>
                    void change(
                      [{ ...item, deleted_at: new Date().toISOString() }],
                      'Item removed'
                    )
                  }
                >
                  <Trash2 size={17} />
                </button>
              </details>
            </div>
          </div>
        )
      })}
      <form
        className="tool-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) {
            void change([
              {
                ...fresh(list.user_id),
                text: text.trim(),
                done: false,
                checklist_id: list.id,
                position: (items.at(-1)?.position ?? 0) + 1,
              },
            ])
            type('')
          }
        }}
      >
        <input
          placeholder="Next item"
          className="grow"
          value={text}
          onChange={(e) => type(e.target.value)}
        />
        <button className="primary">Add</button>
      </form>
      <div className="tool-row">
        <PinDelete
          pinned={list.pinned}
          toggle={() => void edit({ pinned: !list.pinned })}
          remove={() =>
            void save(
              [
                {
                  table: 'checklists',
                  row: { ...list, deleted_at: new Date().toISOString() },
                },
              ],
              'List deleted',
              [{ table: 'checklists', row: list }]
            )
          }
        />
        <details>
          <summary style={{ padding: 12 }}>List actions</summary>
          <div className="tool-row">
            <Colors
              value={list.color}
              change={(color) => void edit({ color })}
            />
            <button
              disabled={!items.some((i) => i.done)}
              onClick={() =>
                void change(
                  items
                    .filter((i) => i.done)
                    .map((i) => ({ ...i, done: false })),
                  'Items unchecked'
                )
              }
            >
              Uncheck all
            </button>
            <button
              disabled={!items.some((i) => i.done)}
              onClick={() =>
                void change(
                  items
                    .filter((i) => i.done)
                    .map((i) => ({
                      ...i,
                      deleted_at: new Date().toISOString(),
                    })),
                  'Completed items cleared'
                )
              }
            >
              Clear completed
            </button>
            <button onClick={duplicate}>Duplicate</button>
            <button onClick={() => void edit({ archived: !list.archived })}>
              {list.archived ? 'Restore' : 'Archive'}
            </button>
          </div>
        </details>
      </div>
    </article>
  )
}
export function Checklists() {
  const { data, owner, save } = useWorkspace(),
    [archived, toggle] = useState(false),
    [title, set] = useState('')
  const lists = data.checklists
    .filter((l) => !l.deleted_at && l.archived === archived)
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.created_at.localeCompare(a.created_at)
    )
  return (
    <div className="tool-stack">
      <h1>Checklists</h1>
      <form
        className="tool-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          void save([
            {
              table: 'checklists',
              row: {
                ...fresh(owner),
                title: title.trim(),
                created_at: new Date().toISOString(),
                color: null,
                pinned: false,
                archived: false,
              },
            },
          ])
          set('')
          toggle(false)
        }}
      >
        <input
          className="grow"
          placeholder="New checklist title"
          value={title}
          onChange={(e) => set(e.target.value)}
        />
        <button className="primary">Create list</button>
      </form>
      <Tabs label="Lists">
        <button aria-pressed={!archived} onClick={() => toggle(false)}>
          Active
        </button>
        <button aria-pressed={archived} onClick={() => toggle(true)}>
          Archived
        </button>
      </Tabs>
      <div>
        <MasterDetail
          items={lists}
          label={(list) => list.title}
          render={(list) => <ListCard key={list.id} list={list} />}
        />
        {!lists.length && (
          <p className="empty">
            {archived
              ? 'No archived lists.'
              : 'Create a reusable checklist for shopping, packing or a routine.'}
          </p>
        )}
      </div>
    </div>
  )
}
