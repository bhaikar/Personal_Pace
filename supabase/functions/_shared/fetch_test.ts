import assert from 'node:assert/strict'
import { feedUrl, fetchFeed, isPublic } from './safeFetch.ts'
Deno.test('validates schemes, credentials, IP literals, local names and special networks', () => {
  assert.equal(feedUrl('webcal://calendar.example/x').protocol, 'https:')
  for (
    const host of [
      'localhost',
      'localhost.',
      '127.1',
      '0x7f000001',
      '[::ffff:127.0.0.1]',
      'foo.local',
      'user@feed.example',
      'example.org:8080',
    ]
  ) assert.throws(() => feedUrl('https://' + host))
  assert.throws(() => feedUrl('http://example.org'))
  for (
    const ip of [
      '169.254.169.254',
      '100.64.1.1',
      '127.0.0.1',
      '10.1.2.3',
      '192.168.1.1',
      '172.20.1.1',
      '0.0.0.0',
      '::1',
      'fc00::1',
      'fe80::1',
      '::ffff:10.0.0.2',
      '64:ff9b::1',
      '2001:db8::1',
    ]
  ) assert(!isPublic(ip), ip)
  assert(isPublic('8.8.8.8'))
  assert(isPublic('2606:4700:4700::1111'))
})
Deno.test('checks every DNS result on every redirect and limits downloads', async () => {
  let calls = 0
  const url = 'https://calendar.example/feed'
  const dns = async () => ['8.8.8.8']
  await assert.rejects(
    fetchFeed(
      url,
      async () => calls ? ['8.8.8.8', '::1'] : await dns(),
      async (_, ip) => {
        assert.equal(ip, '8.8.8.8')
        calls++
        return { redirect: '/next' }
      },
    ),
    /invalid_link/,
  )
  assert.equal(calls, 1)
  await assert.rejects(
    fetchFeed(url, dns, async () => ({ redirect: 'http://example.org/' })),
    /invalid_link/,
  )
  await assert.rejects(
    fetchFeed(url, dns, async () => ({ redirect: '/loop' })),
    /invalid_link/,
  )
  await assert.rejects(
    fetchFeed(url, dns, async () => ({ body: '<html>' })),
    /invalid_link/,
  )
  await assert.rejects(
    fetchFeed(url, dns, async () => ({ body: 'a'.repeat(5242881) })),
    /too_large/,
  )
})
