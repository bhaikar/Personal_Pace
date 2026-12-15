import { itemColors } from '../app/itemColors'
import { ArrowDown, ArrowUp, Pin, Trash2 } from 'lucide-react'
export function Move({
  index,
  count,
  move,
}: {
  index: number
  count: number
  move: (to: number) => void
}) {
  return (
    <>
      <button
        className="icon"
        disabled={!index}
        aria-label="Move up"
        onClick={() => move(index - 1)}
      >
        <ArrowUp size={17} />
      </button>
      <button
        className="icon"
        disabled={index === count - 1}
        aria-label="Move down"
        onClick={() => move(index + 1)}
      >
        <ArrowDown size={17} />
      </button>
    </>
  )
}
export function Colors({
  value,
  change,
}: {
  value: string | null
  change: (color: string | null) => void
}) {
  return (
    <div className="tool-row">
      <label className="tool-row">
        Color
        <input
          type="color"
          value={value ?? itemColors.note}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      {value && <button onClick={() => change(null)}>Clear color</button>}
    </div>
  )
}
export function PinDelete({
  pinned,
  toggle,
  remove,
}: {
  pinned: boolean
  toggle: () => void
  remove: () => void
}) {
  return (
    <>
      <button aria-pressed={pinned} onClick={toggle}>
        <Pin size={17} />
        {pinned ? 'Unpin' : 'Pin'}
      </button>
      <button aria-label="Delete" className="icon" onClick={remove}>
        <Trash2 size={17} />
      </button>
    </>
  )
}
