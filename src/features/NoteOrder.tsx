import { useRef, useState, type PointerEvent } from 'react'
import { GripVertical } from 'lucide-react'
import { Dialog } from '../app/Dialog'
import { useWorkspace } from '../app/workspace'
import { preference } from '../data/preferences'
import { widgetNotes } from '../lib/noteWidget'
import { reorder } from '../lib/clocks'
import './noteOrder.css'
import { Move } from './ToolControls'

export function NoteOrder({ close }: { close: () => void }) {
  const { data, owner, save, report } = useWorkspace()
  const notes = widgetNotes(data)
  const list = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: string; to: number } | null>(null)
  const from = notes.findIndex((n) => n.id === drag?.id)
  const rows = drag && from >= 0 ? reorder(notes, from, drag.to) : notes

  function move(index: number, to: number) {
    if (index < 0 || to < 0 || to >= notes.length || index === to) return
    const noteWidgetOrder = reorder(notes, index, to).map((n) => n.id)
    void save([preference(owner, { noteWidgetOrder })]).catch((e) =>
      report(String(e))
    )
  }

  function position(e: PointerEvent) {
    const box = list.current!
    const rect = box.getBoundingClientRect()
    if (e.clientY < rect.top + 20) box.scrollTop -= 14
    if (e.clientY > rect.bottom - 20) box.scrollTop += 14
    const first = box.firstElementChild!.getBoundingClientRect()
    return Math.max(
      0,
      Math.min(
        notes.length - 1,
        Math.floor((e.clientY - first.top) / first.height)
      )
    )
  }

  return (
    <Dialog title="Widget order" close={close}>
      <div className="tool-stack">
        <p>
          Drag to reorder. The first three unpinned notes appear on your home
          screen.
        </p>
        <div
          className="note-order"
          ref={list}
          onPointerMove={(e) => {
            if (drag && e.isPrimary && notes.length)
              setDrag({ ...drag, to: position(e) })
          }}
          onPointerUp={(e) => {
            if (!drag || !e.isPrimary) return
            if (notes.length) move(from, position(e))
            setDrag(null)
          }}
          onLostPointerCapture={() => setDrag(null)}
          onPointerCancel={() => setDrag(null)}
        >
          {rows.map((note, index) => (
            <div
              className="note-position"
              key={note.id}
              data-dragging={drag?.id === note.id}
              data-visible={index < 3}
            >
              <button
                className="icon note-grip"
                aria-label={'Drag ' + (note.title || 'Untitled')}
                onPointerDown={(e) => {
                  if (!e.isPrimary || e.button !== 0) return
                  list.current!.setPointerCapture(e.pointerId)
                  setDrag({ id: note.id, to: index })
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
                  e.preventDefault()
                  move(index, index + (e.key === 'ArrowUp' ? -1 : 1))
                }}
              >
                <GripVertical size={20} />
              </button>
              <b>{index + 1}</b>
              <span>
                {note.title.trim() || note.content.trim() || 'Untitled'}
              </span>
              <Move
                index={index}
                count={rows.length}
                move={(to) => move(index, to)}
              />
            </div>
          ))}
        </div>
        {!notes.length && <small>No unpinned notes yet.</small>}
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </Dialog>
  )
}
