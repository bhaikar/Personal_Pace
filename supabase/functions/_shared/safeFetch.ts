import { request } from 'node:https'
import { resolve4, resolve6 } from 'node:dns/promises'
import ip from 'npm:ipaddr.js@2.3.0'
import { Failure } from './security.ts'
const limit = 5 * 1024 * 1024
const invalid = () => new Failure('invalid_link')
export function feedUrl(input: string, base?: URL) {
  let url: URL
  try {
    url = new URL(
      base ? input : input.trim().replace(/^webcal:\/\//i, 'https://'),
      base,
    )
  } catch {
    throw invalid()
  }
  // Provider links use DNS names on the default HTTPS port. No literal IPs.
  if (
    url.protocol !== 'https:' || url.port || url.username || url.password ||
    url.href.length > 8192 ||
    !/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(url.hostname) ||
    /\.(localhost|local|internal|home|lan|arpa)$/.test(url.hostname)
  ) throw invalid()
  url.hash = ''
  return url
}
export function isPublic(address: string) {
  if (!ip.isValid(address) || address.includes('%')) return false
  const a = ip.parse(address)
  if (a.range() !== 'unicast') return false
  if (a.kind() === 'ipv6') {
    const bytes = a.toByteArray()
    // Only global unicast, excluding special use, documentation and transition space.
    return (bytes[0] & 224) === 32 &&
      !(bytes[0] === 32 && bytes[1] === 1 && bytes[2] < 2) &&
      !(bytes[0] === 63 && (bytes[1] & 240) === 240)
  }
  return true
}
async function query(
  resolve: (name: string) => Promise<string[]>,
  name: string,
) {
  try {
    return await resolve(name)
  } catch (e) {
    if (e instanceof Error && 'code' in e && e.code === 'ENODATA') return []
    throw e
  }
}
async function lookup(host: string) {
  return (await Promise.all([query(resolve4, host), query(resolve6, host)]))
    .flat()
}
type Reply = { redirect: string } | { body: string }
// Connect to the checked literal address, preserving TLS SNI, certificate verification and Host.
// No automatic redirects, cookies, proxy credentials or DNS re-resolution.
function read(url: URL, address: string, signal: AbortSignal): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: address,
      servername: url.hostname,
      port: 443,
      agent: false,
      signal,
      path: url.pathname + url.search,
      headers: {
        Host: url.hostname,
        Accept: 'text/calendar, */*',
        'Accept-Encoding': 'identity',
      },
    }, (res) => {
      const code = res.statusCode ?? 0
      if ([301, 302, 303, 307, 308].includes(code) && res.headers.location) {
        resolve({ redirect: res.headers.location })
        res.destroy()
        return
      }
      if (
        code !== 200 ||
        !['identity', undefined].includes(res.headers['content-encoding'])
      ) {
        reject(
          code === 429
            ? new Failure('rate_limited', 429)
            : code >= 500
            ? new Failure('unreachable')
            : invalid(),
        )
        res.destroy()
        return
      }
      const tooLarge = () => {
        reject(new Failure('too_large'))
        res.destroy()
      }
      if (Number(res.headers['content-length']) > limit) {
        tooLarge()
        return
      }
      let size = 0, text = ''
      const decoder = new TextDecoder()
      res.on('data', (chunk: Uint8Array) => {
        size += chunk.byteLength
        if (size > limit) {
          tooLarge()
          return
        }
        text += decoder.decode(chunk, { stream: true })
      })
      res.on('error', reject)
      res.on('end', () => resolve({ body: text + decoder.decode() }))
    })
    req.on('error', reject)
    req.end()
  })
}
export async function fetchFeed(input: string, dns = lookup, load = read) {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new Failure('unreachable'))
    }, 10000)
  })
  try {
    let url = feedUrl(input)
    for (let i = 0; i <= 3; i++) {
      const addresses = await Promise.race([dns(url.hostname), expired])
      if (!addresses.length) throw new Failure('unreachable')
      if (!addresses.every(isPublic)) throw invalid()
      const reply = await Promise.race([
        load(url, addresses[0], controller.signal),
        expired,
      ])
      if ('redirect' in reply) {
        url = feedUrl(reply.redirect, url)
        continue
      }
      if (new TextEncoder().encode(reply.body).byteLength > limit) {
        throw new Failure('too_large')
      }
      const text = reply.body.trim()
      if (
        !/^BEGIN:VCALENDAR\r?\n/i.test(text) || !/\nEND:VCALENDAR$/i.test(text)
      ) throw invalid()
      return text
    }
    throw invalid()
  } catch (e) {
    throw e instanceof Failure ? e : new Failure('unreachable')
  } finally {
    clearTimeout(timer)
  }
}
