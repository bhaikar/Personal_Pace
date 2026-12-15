import { backend } from './client'
import { settingsRow, type Change } from './model'
import { combine } from './preferences'

async function writeSettings(
  patch: Extract<Change, { table: 'user_settings' }>['row'],
) {
  const table = () => backend().from('user_settings')
  const user_id = patch.user_id
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data, error } = await table()
      .select('*')
      .eq('user_id', user_id)
      .maybeSingle()
    if (error) throw new Error(error.message)
    const old = data ? settingsRow.parse(data) : undefined
    const { settings, updated_at } = combine(old, patch)
    if (!old) {
      const result = await table().insert({ user_id, settings, updated_at })
      if (result.error?.code === '23505') continue
      if (result.error) throw new Error(result.error.message)
      return
    }
    if (
      JSON.stringify(settings._stamps) === JSON.stringify(old.settings._stamps)
    )
      return
    const result = await table()
      .update({ settings, updated_at })
      .eq('user_id', user_id)
      .eq('updated_at', old.updated_at)
      .select('user_id')
    if (result.error) throw new Error(result.error.message)
    if (result.data.length) return
  }
  throw new Error('Settings changed during sync. Retrying shortly.')
}

export async function pushChanges(changes: Change[]) {
  const original: Change[] = []
  const tools: Change[] = []
  for (const c of changes) {
    switch (c.table) {
      case 'notes':
      case 'checklists':
      case 'checklist_items':
      case 'study_subjects':
      case 'study_sessions':
      case 'user_settings':
        tools.push(c)
        break
      default:
        original.push(c)
    }
  }
  if (original.length) {
    const { error } = await backend().rpc('pace_apply', { changes: original })
    if (error) throw new Error(error.message)
  }
  // Send parents before children. A replay after a partial failure is safe.
  for (const { table, row } of tools) {
    if (table === 'user_settings') {
      await writeSettings(row)
      continue
    }
    const db = () => backend().from(table)
    const { data, error } = await db()
      .upsert<Record<string,unknown>>(row, { onConflict: 'id', ignoreDuplicates: true })
      .select('id')
    if (error) throw new Error(error.message)
    if (data.length) continue
    const result = await db()
      .update<Record<string,unknown>>(row)
      .eq('id', row.id)
      .eq('user_id', row.user_id)
      .lt('updated_at', row.updated_at)
    if (result.error) throw new Error(result.error.message)
  }
}
