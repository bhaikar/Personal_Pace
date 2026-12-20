import { z } from 'npm:zod@4.3.6'
import { serve } from '../_shared/security.ts'
import { fields, sync } from '../_shared/calendar.ts'
import { feedUrl } from '../_shared/safeFetch.ts'
import { seal } from '../_shared/vault.ts'
serve(
  'calendar-add',
  z.strictObject({ ...fields, url: z.string().trim().min(1).max(8192) }),
  async (db, owner, { name, color, url }) => {
    const feed = feedUrl(url)
    const id = crypto.randomUUID()
    const url_encrypted = await seal(feed.href, owner + ':' + id)
    await sync(db, owner, id, feed.href, null, {
      name,
      color,
      url_encrypted,
      masked_host: feed.hostname + '/…',
    })
  },
)
