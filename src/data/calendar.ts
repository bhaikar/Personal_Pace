import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { openDB } from 'idb'
import { z } from 'zod'
import { backend } from './client'
import { online } from './mobile'

const time = z.iso.datetime({ offset: true })
export const sourceFields = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((s) => !s.includes('://')),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
})
const source = sourceFields.extend({
  id: z.uuid(),
  enabled: z.boolean(),
  masked_host: z.string().max(300),
  last_error: z.string().nullable(),
  last_synced_at: time.nullable(),
  updated_at: time,
})
const event = z.object({
  id: z.uuid(),
  source_id: z.uuid(),
  title: z.string(),
  start_at: time,
  end_at: time,
  all_day: z.boolean(),
  location: z.string().nullable(),
  notes_snippet: z.string().nullable(),
  status: z.string(),
})
export type CalendarSource = z.infer<typeof source>
export type CalendarEvent = z.infer<typeof event>
const snapshot = z.object({ sources: z.array(source), events: z.array(event) })
type Snapshot = z.infer<typeof snapshot>
const blank: Snapshot = { sources: [], events: [] }
export function calendarMetadata(sources: CalendarSource[]) {
  return sources.map(({ id, name, color, enabled, last_synced_at }) => ({
    id,
    name,
    color,
    enabled,
    last_synced_at,
  }))
}
export function lastUpdated(sources: CalendarSource[]) {
  const latest = Math.max(
    0,
    ...sources.map((s) => (s.last_synced_at ? Date.parse(s.last_synced_at) : 0))
  )
  return latest
    ? 'Last updated ' + new Date(latest).toLocaleString()
    : 'Not synced yet'
}
const messages: Record<string, string> = {
  invalid_link: 'Invalid or private link. Check the secret ICS address.',
  invalid_input: 'Check the name, color and calendar link.',
  too_large: 'This feed exceeds 5 MB.',
  unreachable: 'Calendar unreachable. Try again later.',
  too_complex: 'Too many occurrences. Use a smaller calendar.',
  rate_limited: 'Too many requests. Try again in a minute.',
  unauthorized: 'Sign in again to refresh Calendar.',
  changed: 'The calendar changed on another device. Refresh again.',
  unavailable:
    'Calendar unavailable. Check your connection and Supabase setup.',
  offline: 'Reconnect to change or refresh calendars.',
  setup: 'Calendar needs Supabase setup. See Integrations in the README.',
}
export const calendarMessage = (code: string) =>
  Object.hasOwn(messages, code) ? messages[code] : messages.unavailable
const cache = () =>
  openDB('pace-calendar', 1, {
    upgrade(db) {
      db.createObjectStore('owners')
    },
  })
async function load(owner: string, previous: Snapshot): Promise<Snapshot> {
  const db = backend()
  const result = await db
    .from('calendar_sources')
    .select('*')
    .eq('user_id', owner)
    .is('deleted_at', null)
    .order('id')
  if (result.error)
    throw Error(
      ['PGRST205', '42P01'].includes(result.error.code)
        ? 'setup'
        : 'unavailable'
    )
  const sources = source.array().parse(result.data)
  const events: CalendarEvent[] = []
  for (const s of sources) {
    if (!s.enabled) continue
    if (
      previous.sources.some(
        (p) => p.enabled && p.id === s.id && p.updated_at === s.updated_at
      )
    ) {
      events.push(...previous.events.filter((e) => e.source_id === s.id))
      continue
    }
    for (let i = 0; i < 2000; i += 250) {
      const page = await db
        .from('calendar_events')
        .select(
          'id,source_id,title,start_at,end_at,all_day,location,notes_snippet,status'
        )
        .eq('user_id', owner)
        .eq('source_id', s.id)
        .order('id')
        .range(i, i + 249)
      if (page.error) throw Error('unavailable')
      events.push(...event.array().parse(page.data))
      if (page.data.length < 250) break
    }
  }
  return { sources, events }
}

type Command =
  | { action: 'add'; body: { url: string; name: string; color: string } }
  | { action: 'remove'; body: { id: string } | { all: true } }
  | {
      action: 'sync'
      body: {
        id: string
        patch?: Partial<Pick<CalendarSource, 'name' | 'color' | 'enabled'>>
      }
    }
async function invoke({ action, body }: Command) {
  const { data, error } = await backend().functions.invoke(
    'calendar-' + action,
    { body }
  )
  if (!error && data?.ok === true) return
  let code = 'unavailable'
  if (error?.context instanceof Response) {
    const result: unknown = await error.context.json().catch(() => null)
    code = z.object({ code: z.string() }).safeParse(result).data?.code ?? code
  }
  throw Error(code)
}
type Run = (cmd?: Command | 'read') => Promise<boolean>
export function useCalendarStore(owner: string) {
  const qc = useQueryClient()
  const key = ['calendar', owner]
  const { data = blank } = useQuery<Snapshot>({
    queryKey: key,
    queryFn: async () => blank,
    enabled: false,
  })
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [offline, setOffline] = useState(!online())
  const run = useRef<Run>(async () => false)
  useEffect(() => {
    const key = ['calendar', owner]
    let closed = false,
      active = false,
      again = false,
      last = 0,
      ready = false
    let previous = blank
    const db = cache()
    async function publish(next: Snapshot) {
      if (closed) return
      previous = next
      qc.setQueryData(key, next)
      const connection = await db
      if (closed) return
      if (next.sources.length) await connection.put('owners', next, owner)
      else await connection.delete('owners', owner)
    }
    const execute: Run = async (cmd) => {
      if (closed || !ready) return false
      if (active) {
        if (cmd === 'read') again = true
        return false
      }
      if (!online()) {
        setOffline(true)
        if (cmd !== 'read') setError(messages.offline)
        return false
      }
      active = true
      setOffline(false)
      if (cmd !== 'read') {
        setBusy(true)
        setError('')
      }
      try {
        let failure = ''
        if (!cmd) {
          last = Date.now()
          await publish(await load(owner, previous))
          for (const s of previous.sources) {
            if (!s.enabled || closed || document.hidden) continue
            try {
              await invoke({ action: 'sync', body: { id: s.id } })
            } catch (e) {
              failure = e instanceof Error ? e.message : 'unavailable'
            }
          }
          if (!previous.sources.length) return true
        } else if (cmd !== 'read') {
          try {
            await invoke(cmd)
          } catch (e) {
            failure = e instanceof Error ? e.message : 'unavailable'
          }
          if (cmd.action === 'remove' && !failure) {
            const target = 'id' in cmd.body ? cmd.body.id : null
            await publish({
              sources: previous.sources.filter(
                (s) => target && s.id !== target
              ),
              events: previous.events.filter(
                (e) => target && e.source_id !== target
              ),
            })
          }
        }
        await publish(await load(owner, previous))
        if (failure) throw Error(failure)
        return true
      } catch (e) {
        if (!closed)
          setError(
            calendarMessage(e instanceof Error ? e.message : 'unavailable')
          )
        return false
      } finally {
        active = false
        if (!closed) setBusy(false)
        if (again) {
          again = false
          void execute('read')
        }
      }
    }
    run.current = execute
    const foreground = () => {
      setOffline(!online())
      if (!document.hidden && online())
        void execute(Date.now() - last > 3000 ? undefined : 'read')
    }
    const lost = () => setOffline(true)
    let debounce: ReturnType<typeof setTimeout>
    const read = () => {
      clearTimeout(debounce)
      debounce = setTimeout(() => void execute('read'), 500)
    }
    const channel = backend().channel('calendar-' + owner)
    for (const table of ['calendar_sources', 'calendar_events']) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: 'user_id=eq.' + owner },
        read
      )
    }
    // DELETE payloads do not reliably include user_id. Only invalidate and re-read through RLS.
    channel.on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'calendar_sources' },
      read
    )
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') read()
    })
    void db
      .then((c) => c.get('owners', owner))
      .then((raw) => {
        if (closed) return
        previous = snapshot.safeParse(raw).data ?? blank
        qc.setQueryData(key, previous)
      })
      .catch(() => {})
      .finally(() => {
        if (!closed) {
          ready = true
          foreground()
        }
      })
    const timer = setInterval(() => {
      if (!document.hidden && Date.now() - last >= 900000) foreground()
    }, 15000)
    document.addEventListener('visibilitychange', foreground)
    window.addEventListener('online', foreground)
    window.addEventListener('offline', lost)
    return () => {
      closed = true
      clearTimeout(debounce)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', foreground)
      window.removeEventListener('online', foreground)
      window.removeEventListener('offline', lost)
      void backend().removeChannel(channel)
      void db.then((c) => c.close()).catch(() => {})
    }
  }, [owner, qc])
  return {
    ...data,
    error,
    busy,
    offline,
    run: (cmd?: Command) => run.current(cmd),
  }
}
export const CalendarContext = createContext<ReturnType<
  typeof useCalendarStore
> | null>(null)
export function useCalendar() {
  const calendar = useContext(CalendarContext)
  if (!calendar) throw Error('Calendar unavailable.')
  return calendar
}
