import type { Data, Note } from '../data/model'

export function widgetNotes(data: Data): Note[] {
  const ids = data.user_settings[0]?.settings.noteWidgetOrder ?? []
  const rank = new Map(ids.map((id, index) => [id, index]))
  return data.notes
    .filter((n) => !n.pinned && !n.deleted_at)
    .sort(
      (a, b) =>
        (rank.get(a.id) ?? ids.length) - (rank.get(b.id) ?? ids.length) ||
        Date.parse(b.created_at) - Date.parse(a.created_at) ||
        a.id.localeCompare(b.id)
    )
}

const line = (s: string) =>
  Array.from(s.trim().slice(0, 256).replace(/\s+/g, ' ')).slice(0, 72).join('')

export function noteCards(data: Data) {
  return widgetNotes(data)
    .slice(0, 3)
    .map((n) => ({
      id: n.id,
      title: line(n.title) || 'Untitled',
      excerpt: line(n.content),
      color: n.color,
    }))
}
