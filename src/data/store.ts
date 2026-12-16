import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { pushChanges } from './push'
import { online } from './mobile'
import { backend } from './client'
import { changeSchema, empty, type Change } from './model'
import {
  enqueue,
  read,
  replay,
  tables,
  fullTables,
  visible,
  type Snapshot,
  type Transport,
} from './queue'

function revision(value: unknown) {
  return value &&
    typeof value === 'object' &&
    'revision' in value &&
    typeof value.revision === 'number'
    ? value.revision
    : -1
}
function remote(owner: string): Transport {
  return {
    push: pushChanges,
    async page(table, cursor) {
      if (fullTables.some((t) => t === table)) {
        const { data, error } = await backend()
          .from(table)
          .select('*')
          .eq('user_id', owner)
          .order(table === 'user_settings' ? 'user_id' : 'id')
          .range(cursor, cursor + 249)
        if (error) throw new Error(error.message)
        return {
          cursor: cursor + data.length,
          changes: data.map((row: unknown) =>
            changeSchema.parse({ table, row }),
          ),
        }
      }
      const { data, error } = await backend()
        .from(table)
        .select('*')
        .eq('user_id', owner)
        .gt('change_seq', cursor)
        .order('change_seq')
        .limit(250)
      if (error) throw new Error(error.message)
      const rows = z
        .array(
          z.object({ change_seq: z.number().int().positive() }).passthrough(),
        )
        .parse(data)
      return {
        cursor: rows.at(-1)?.change_seq ?? cursor,
        changes: rows.map((row) => changeSchema.parse({ table, row })),
      }
    },
  }
}
export function useStore(owner: string) {
  const qc = useQueryClient(),
    request = useRef(() => {}),
    bus = useRef<BroadcastChannel | null>(null)
  const [state, setState] = useState(online() ? 'Syncing' : 'Offline'),
    [error, setError] = useState('')
  const realtimeVersion = useRef(0)
  const [live, setLive] = useState(false)
  const publish = useCallback(
    (snapshot: Snapshot) => {
      qc.setQueryData<Snapshot>(['workspace', owner], (old) =>
        old && old.revision > snapshot.revision ? old : snapshot,
      )
    },
    [owner, qc],
  )
  const query = useQuery<Snapshot>({
    queryKey: ['workspace', owner],
    queryFn: () => read(owner),
    networkMode: 'always',
    staleTime: Infinity,
    structuralSharing: (old, incoming) =>
      revision(old) > revision(incoming) ? old : incoming,
  })
  useEffect(() => {
    let closed = false,
      busy = false,
      again = false
    const transport = remote(owner)
    async function sync() {
      if (closed) return
      if (!online()) {
        setState('Offline')
        return
      }
      if (busy) {
        again = true
        return
      }
      busy = true
      setState('Syncing')
      try {
        const run = async () => {
          if (!closed) {
            const snapshot = await replay(owner, transport)
            if (!closed) {
              publish(snapshot)
              if (snapshot.pending.length) again = true
            }
          }
        }
        if (navigator.locks)
          await navigator.locks.request('pace-sync-' + owner, run)
        else await run()
        if (!closed) {
          setState(online() ? 'Synced' : 'Offline')
          setError('')
        }
      } catch (e) {
        if (!closed) {
          setState('Offline')
          setError(
            e instanceof Error
              ? e.message
              : 'Sync unavailable. Changes are saved on this device.',
          )
        }
      } finally {
        busy = false
        if (again && !closed) {
          again = false
          void sync()
        }
      }
    }
    const refresh = () => {
      void sync()
    }
    request.current = refresh
    const broadcast =
      typeof BroadcastChannel === 'undefined'
        ? null
        : new BroadcastChannel('pace-' + owner)
    bus.current = broadcast
    if (broadcast)
      broadcast.onmessage = () => {
        void read(owner).then((s) => {
          if (!closed) publish(s)
        })
        refresh()
      }
    let channel = backend().channel('pace-' + owner)
    for (const table of tables)
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: 'user_id=eq.' + owner },
        () => {
          realtimeVersion.current++
          refresh()
        },
      )
    channel.subscribe((status) => {
      if (closed) return
      setLive(status === 'SUBSCRIBED')
      if (status === 'SUBSCRIBED') refresh()
    })
    const offline = () => setState('Offline')
    const foreground = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    window.addEventListener('online', refresh)
    window.addEventListener('offline', offline)
    document.addEventListener('visibilitychange', foreground)
    const timer = setInterval(refresh, 30000)
    refresh()
    return () => {
      closed = true
      request.current = () => {}
      bus.current = null
      broadcast?.close()
      void backend().removeChannel(channel)
      clearInterval(timer)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', offline)
      document.removeEventListener('visibilitychange', foreground)
    }
  }, [owner, publish])
  const mutation = useMutation({
    networkMode: 'always',
    mutationFn: (changes: Change[]) => enqueue(owner, changes),
    onSuccess: (snapshot) => {
      publish(snapshot)
      bus.current?.postMessage('queued')
      request.current()
    },
  })
  const snapshot = query.data
  return {
    data: snapshot ? visible(snapshot) : empty(),
    realtimeVersion: realtimeVersion.current,
    ready: snapshot !== undefined,
    save: mutation.mutateAsync,
    status: state === 'Synced' && snapshot?.pending.length ? 'Syncing' : state,
    error: error || query.error?.message,
    live,
  }
}
