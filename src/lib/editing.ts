import type { Note, Item } from '../data/model'
export function noteChanged(a: Note, b: Note) {
  return (
    a.title !== b.title ||
    a.content !== b.content ||
    a.color !== b.color ||
    a.pinned !== b.pinned ||
    !!a.deleted_at !== !!b.deleted_at
  )
}
export function conflicted(remote: Note, base: Note, own: Note[]) {
  return noteChanged(remote, base) && !own.some((n) => !noteChanged(remote, n))
}
export function ordered(items: Item[], id: string) {
  return items
    .filter((i) => !i.deleted_at && i.checklist_id === id)
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
}
export function reposition(items: Item[], from: number, to: number) {
  if (from === to || !items[from] || !items[to]) return []
  const result = [...items]
  result.splice(to, 0, ...result.splice(from, 1))
  const left = result[to - 1]?.position,
    right = result[to + 1]?.position
  const position =
    left === undefined
      ? right - 1
      : right === undefined
        ? left + 1
        : left / 2 + right / 2
  if (
    !Number.isFinite(position) ||
    (left !== undefined && left >= position) ||
    (right !== undefined && right <= position)
  )
    return result.map((item, position) => ({ ...item, position }))
  return [{ ...items[from], position }]
}
