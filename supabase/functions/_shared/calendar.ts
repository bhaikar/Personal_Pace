import { z } from 'npm:zod@4.3.6'
import { check, type Db, Failure } from './security.ts'
import { parseCalendar } from './ics.ts'
import { fetchFeed } from './safeFetch.ts'
export const fields = {
  name: z.string().trim().min(1).max(80).refine((s) => !s.includes('://')),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
}
export async function sync(
  db: Db,
  owner: string,
  id: string,
  url: string,
  revision: string | null,
  source?: {
    name: string
    color: string
    masked_host: string
    url_encrypted: string
  },
) {
  const events = await parseCalendar(await fetchFeed(url))
  const result = await db.rpc('pace_calendar_commit', {
    p_owner: owner,
    p_source: id,
    p_revision: revision,
    p_events: events,
    p_new: source ?? null,
  })
  check(result.error)
  if (!result.data) throw new Failure('changed', 409)
}
