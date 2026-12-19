import { readFileSync, appendFileSync } from 'node:fs'
import { createPublicKey } from 'node:crypto'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { keys, seal } from './sign.mjs'

import { checkPrevious } from './previous-release.mjs'

let stage = 'checking release metadata and signing'
const env = process.env
const project = 'https://lbmddwfgkpyasseczzoc.supabase.co'
const channel = env.PACE_CHANNEL
const sequence = Number(env.PACE_SEQUENCE)
const prefix = 'com.personal.pace/' + channel + '/'
const pointer = prefix + 'latest.json'
const encode = key => createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64')

async function publish() {
  assert.equal(env.GITHUB_REPOSITORY, 'bhaikar/Personal_Pace')
  assert.equal(env.GITHUB_REF, channel === 'production' ? 'refs/heads/main' : 'refs/heads/beta')
  assert.equal(env.VITE_SUPABASE_URL?.replace(/\/$/, ''), project)
  const { version, minimum } = JSON.parse(readFileSync('payload/metadata.json', 'utf8'))
  const privateKeys = keys(env)
  assert(encode(privateKeys.bundle) === env.OTA_BUNDLE_PUBLIC)
  assert(encode(privateKeys.manifest) === env.OTA_MANIFEST_PUBLIC)
  const { data, signed, hash } = seal(readFileSync('payload/web.zip'), privateKeys,
    { version, minimum, sequence, channel })
  const supabase = createClient(project, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  stage = 'authenticating the publisher'
  const login = await supabase.auth.signInWithPassword({
    email: env.OTA_PUBLISH_EMAIL, password: env.OTA_PUBLISH_PASSWORD,
  })
  if (login.error || login.data.user.app_metadata.pace_role !== 'publisher')
    throw Error('Publisher login failed')
  const bucket = supabase.storage.from('pace-updates')
  stage = 'reading the existing channel and checking its sequence'
  const previous = await bucket.download(pointer, {}, { cache: 'no-store' })
  const replace = await checkPrevious(previous, channel, sequence)
  stage = 'uploading the encrypted archive'
  const path = prefix + sequence + '-' + hash + '.zip'
  const zip = await bucket.upload(path, data, { contentType: 'application/zip', upsert: false })
  if (zip.error) throw Error('Artifact upload failed')
  stage = 'publishing the signed channel pointer'
  const latest = await bucket.upload(pointer, JSON.stringify(signed), {
    contentType: 'application/json', cacheControl: '0', upsert: replace,
  })
  if (latest.error) throw Error('Pointer update failed')
  stage = 'writing the workflow summary'
  appendFileSync(env.GITHUB_STEP_SUMMARY,
    ['Published', channel, version + '+' + sequence, 'minimum Android code', minimum, 'SHA-256', hash].join(' ') + '\n')
}
publish().catch(() => {
  console.error('Publish failed while ' + stage + '.')
  process.exitCode = 1
})
