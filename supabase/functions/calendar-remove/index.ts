import { z } from 'npm:zod@4.3.6'
import { check, serve } from '../_shared/security.ts'
serve(
  'calendar-remove',
  z.union([
    z.strictObject({ id: z.uuid() }),
    z.strictObject({ all: z.literal(true) }),
  ]),
  async (db, owner, body) => {
    let query = db.from('calendar_sources').delete().eq('user_id', owner)
    if ('id' in body) query = query.eq('id', body.id)
    check((await query).error)
  },
)
