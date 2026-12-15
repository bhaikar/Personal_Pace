import { settingsRow, type Change, type Preferences } from './model'
type RecordRow = Extract<Change, { table: 'user_settings' }>['row']
export function preference(user_id: string, settings: Preferences): Change {
  return {
    table: 'user_settings',
    row: settingsRow.parse({
      user_id,
      settings,
      updated_at: new Date().toISOString(),
    }),
  }
}
// The row timestamp is a compare-and-swap token. Each preference also has
// its own client edit time, so delayed offline patches preserve other fields.
export function combine(
  previous: RecordRow | undefined,
  next: RecordRow,
): RecordRow {
  const current = previous?.settings ?? {}
  const settings: Preferences = { ...current }
  const stamps = { ...current._stamps }
  for (const [key, value] of Object.entries(next.settings)) {
    if (key === '_stamps' || key === '__proto__') continue
    const at = next.settings._stamps?.[key] ?? next.updated_at
    const was =
      stamps[key] ??
      (Object.hasOwn(current, key) ? previous?.updated_at : undefined)
    if (!was || Date.parse(at) > Date.parse(was)) {
      settings[key] = value
      stamps[key] = at
    }
  }
  return {
    ...next,
    settings: { ...settings, _stamps: stamps },
    updated_at:
      previous && Date.parse(previous.updated_at) > Date.parse(next.updated_at)
        ? previous.updated_at
        : next.updated_at,
  }
}
