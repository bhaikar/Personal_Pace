import { z } from 'npm:zod@4.3.6'
import { check, Failure, serve } from '../_shared/security.ts'
import { fields, sync } from '../_shared/calendar.ts'
import { unseal } from '../_shared/vault.ts'
serve(
  'calendar-sync',
  z.strictObject({
    id: z.uuid(),
    patch: z.strictObject({ ...fields, enabled: z.boolean() }).partial()
      .optional(),
  }),
  async (db, owner, { id, patch }) => {
    const source = () =>
      db.from('calendar_sources').update(patch ?? {}).eq('id', id).eq(
        'user_id',
        owner,
      )
    if (patch) {
      check((await source()).error)
      if (!patch.enabled) return
    }
    const current = await db.from('calendar_sources').select(
      'enabled,updated_at',
    ).eq('user_id', owner).eq('id', id).single()
    check(current.error)
    if (!current.data?.enabled) return
    const revision = current.data.updated_at
    try {
      const secret = await db.from('calendar_source_secrets').select(
        'url_encrypted',
      ).eq('user_id', owner).eq('source_id', id).single()
      check(secret.error)
      const url = await unseal(secret.data!.url_encrypted, owner + ':' + id)
      await sync(db, owner, id, url, revision)
    } catch (e) {
      const failure = e instanceof Failure ? e : new Failure('unavailable', 503)
      await db.from('calendar_sources').update({ last_error: failure.code }).eq(
        'id',
        id,
      ).eq('user_id', owner).eq('updated_at', revision)
      throw failure
    }
  },
)
