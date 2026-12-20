import { createClient } from 'npm:@supabase/supabase-js@2.99.1'
import { z } from 'npm:zod@4.3.6'

export class Failure extends Error {
  constructor(
    readonly code:
      | 'invalid_link'
      | 'invalid_input'
      | 'too_large'
      | 'unreachable'
      | 'rate_limited'
      | 'unauthorized'
      | 'unavailable'
      | 'changed'
      | 'too_complex',
    readonly status = 400,
  ) {
    super(code)
  }
}
export const origins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://localhost',
]
export function allowed(origin: string, production?: string) {
  return origins.includes(origin) ||
    (!!production && production.startsWith('https://') && production === origin)
}
const admin = () =>
  createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  )
export type Db = ReturnType<typeof admin>
export function check(error: unknown) {
  if (error) throw new Failure('unavailable', 503)
}
export function serve<T>(
  operation: string,
  schema: z.ZodType<T>,
  execute: (db: Db, owner: string, body: T) => Promise<void>,
) {
  Deno.serve(async (req) => {
    const origin = req.headers.get('origin') ?? ''
    if (!allowed(origin, Deno.env.get('PACE_WEB_ORIGIN'))) {
      return new Response(null, { status: 403 })
    }
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Vary': 'Origin',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers':
        'authorization, x-client-info, apikey, content-type',
      'Cache-Control': 'no-store',
    }
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers })
    }
    try {
      if (
        req.method !== 'POST' ||
        !req.headers.get('content-type')?.startsWith('application/json')
      ) throw new Failure('invalid_input')
      const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)
        ?.[1]
      if (!token) throw new Failure('unauthorized', 401)
      const db = admin()
      const auth = await db.auth.getUser(token)
      const owner = auth.data.user?.id
      if (auth.error || !owner) throw new Failure('unauthorized', 401)
      const limited = await db.rpc('pace_calendar_limit', {
        p_owner: owner,
        p_op: operation,
      })
      check(limited.error)
      if (limited.data !== true) throw new Failure('rate_limited', 429)
      const reader = req.body?.getReader()
      if (!reader) throw new Failure('invalid_input')
      const decoder = new TextDecoder()
      let raw = '', size = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > 16384) {
          await reader.cancel()
          throw new Failure('invalid_input')
        }
        raw += decoder.decode(value, { stream: true })
      }
      let input: unknown
      try {
        input = JSON.parse(raw + decoder.decode())
      } catch {
        throw new Failure('invalid_input')
      }
      const parsed = schema.safeParse(input)
      if (!parsed.success) throw new Failure('invalid_input')
      await execute(db, owner, parsed.data)
      return Response.json({ ok: true }, { headers })
    } catch (e) {
      const failure = e instanceof Failure ? e : new Failure('unavailable', 503)
      return Response.json({ code: failure.code }, {
        status: failure.status,
        headers,
      })
    }
  })
}
