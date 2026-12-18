// Interactive owner-only provisioning. Never run in Actions or on an untrusted branch.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { parseEnv } from 'node:util'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { createClient } from '@supabase/supabase-js'
import { generate, publicValues, encryptBackup, decryptBackup } from './key-material.mjs'

const repository = 'bhaikar/Personal_Pace'
const project = 'lbmddwfgkpyasseczzoc'
const endpoint = 'https://' + project + '.supabase.co'
const file = join(homedir(), 'Pace-release-v1.enc')
let phase = 'checking prerequisites'
const executable = 'C:\\Program Files\\GitHub CLI\\gh.exe'
const gh = existsSync(executable) ? executable : 'gh'
class AccessDenied extends Error {}
function ensure(condition, message) {
  if (!condition) throw Error(message)
}
async function prompt(label) {
  process.stdout.write(label + ' (hidden) ')
  const rl = createInterface({
    input: process.stdin, terminal: true,
    output: new Writable({ write(_data, _encoding, done) { done() } }),
  })
  try { return await rl.question('') }
  finally { rl.close(); process.stdout.write('\n') }
}
function github(args, input) {
  const run = spawnSync(gh, args, { input, encoding: 'utf8', stdio: 'pipe' })
  ensure(run.status === 0, 'GitHub CLI failed during ' + args.slice(0, 2).join(' ') + '. Check gh auth status and permissions.')
  return run.stdout.trim()
}
function backup(material, passphrase) {
  const sealed = encryptBackup(material, passphrase)
  writeFileSync(file, sealed, { flag: 'wx', mode: 0o600 })
  ensure(JSON.stringify(decryptBackup(readFileSync(file, 'utf8'), passphrase)) === JSON.stringify(material),
    'Backup recovery check failed')
  console.log('Encrypted backup verified at', file)
}

async function setupStorage(material) {
  phase = 'checking Supabase access'
  console.log('Open https://supabase.com/dashboard/account/tokens and generate a temporary token.')
  console.log('Select only Pace (' + project + '). Choose Database with Read and write.')
  console.log('Under Application services, set both API keys and API key secrets to Read only.')
  console.log('Copy the generated token value (starts with sbp_). Right-click here to paste, then press Enter.')
  let token
  while (true) {
    token = (await prompt('Temporary Supabase account token')).trim()
    if (/^sbp_[^\s]+$/.test(token)) break
    console.log(token.length ? 'Wrong format. Copy the entire sbp_ token without quotes or labels.' :
      'No input received. Try right-clicking the terminal or pressing Ctrl+Shift+V to paste.')
  }
  const request = async (path, body) => {
    const res = await fetch('https://api.supabase.com/v1/projects/' + project + path, {
      method: body ? 'POST' : 'GET', redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    })
    const database = path === '/database/query'
    const listing = path === '/api-keys?reveal=false'
    const target = database ? 'database query' : listing ? 'API key listing' : 'API key secret lookup'
    if (res.status === 401 || res.status === 403) {
      const help = res.status === 401 ? 'Check that the token is complete and has not expired.'
        : database ? 'Check Database → Read and write for Pace.'
        : 'The account query passed. Check both API keys and API key secrets under Application services.'
      throw new AccessDenied('Supabase denied ' + target + ' (' + res.status + '). ' + help)
    }
    ensure(res.ok, 'Supabase management request failed (' + res.status + ') during ' + target)
    return res.json()
  }
  const sql = query => request('/database/query', { query })
  const [accounts] = await sql(`select count(*) filter (where raw_app_meta_data->>'pace_role' = 'publisher') as publishers,
    count(*) filter (where raw_app_meta_data->>'pace_role' is distinct from 'publisher') as owners
    from auth.users where deleted_at is null`)
  ensure(Number(accounts.owners) === 1 && Number(accounts.publishers) <= 1, 'Expected a single owner')
  if (!Number(accounts.publishers)) {
    phase = 'creating the restricted publisher'
    const entries = await request('/api-keys?reveal=false')
    const entry = entries.find(k => k.name === 'service_role') ?? entries.find(k => k.type === 'secret')
    ensure(entry, 'No existing administrator API key for Auth provisioning')
    const adminKey = await request('/api-keys/' + encodeURIComponent(entry.id) + '?reveal=true')
    const admin = createClient(endpoint, adminKey.api_key, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const result = await admin.auth.admin.createUser({
      email: material.OTA_PUBLISH_EMAIL, password: material.OTA_PUBLISH_PASSWORD,
      email_confirm: true, app_metadata: { pace_role: 'publisher' },
    })
    const code = result.error?.code
    ensure(!result.error, 'Publisher account creation failed ' +
      (code && /^[a-z_]{2,60}$/.test(code) ? code : ''))
  }
  phase = 'applying Storage policies'
  await sql(readFileSync('supabase/ota-storage.sql', 'utf8'))
  const [bucket] = await sql(`select public, (select count(*) from pg_policies where schemaname = 'storage'
    and tablename = 'objects' and policyname in ('pace_update_read','pace_update_insert','pace_update_pointer')) as policies
    from storage.buckets where id = 'pace-updates'`)
  ensure(bucket?.public === false && Number(bucket.policies) === 3, 'Storage verification failed')
  console.log('Verified private bucket and three policies. Revoke your temporary management token now.')
}

async function main() {
  ensure(process.stdin.isTTY && !process.env.CI, 'Run in an interactive terminal')
  ensure(!resolve(file).startsWith(process.cwd() + (process.platform === 'win32' ? '\\' : '/')), 'Backup must be outside the repository')
  const env = parseEnv(readFileSync('.env.local', 'utf8'))
  const anon = env.VITE_SUPABASE_ANON_KEY
  ensure(env.VITE_SUPABASE_URL?.replace(/\/$/, '') === endpoint && anon &&
    (anon.startsWith('sb_publishable_') || JSON.parse(Buffer.from(anon.split('.')[1], 'base64url')).role === 'anon'),
    'Check .env.local public settings')
  ensure(github(['repo', 'view', repository, '--json', 'isPrivate', '--jq', '.isPrivate']) === 'true',
    'Expected the private Pace repository')
  const pins = JSON.parse(github(['variable', 'list', '--repo', repository, '--json', 'name,value']))
  const pin = name => pins.find(v => v.name === name)?.value
  console.log('Input is invisible. Press Enter after typing. Use Ctrl+C to cancel.')
  let material
  if (existsSync(file)) {
    phase = 'unlocking the existing backup'
    const phrase = await prompt('Existing backup passphrase')
    material = decryptBackup(readFileSync(file, 'utf8'), phrase)
  } else {
    ensure(!pin('ANDROID_CERT_SHA256') && !pin('OTA_BUNDLE_PUBLIC'), 'Existing release keys detected. Restore the original backup.')
    let phrase
    while (true) {
      phrase = await prompt('Choose a NEW backup passphrase of 16 or more characters')
      if (phrase.length < 16) {
        console.log('Too short. Please try again with at least 16 characters.')
        continue
      }
      if (phrase === await prompt('Repeat the new passphrase')) break
      console.log('The entries did not match. Please try again.')
    }
    phase = 'generating the key pairs and encrypted backup'
    console.log('Generating keys locally...')
    material = generate()
    backup(material, phrase)
  }
  const { ANDROID_CERT_SHA256, ...secrets } = material
  const vars = { ...publicValues(material), ANDROID_CERT_SHA256 }
  for (const [name, value] of Object.entries(vars)) {
    ensure(!pin(name) || pin(name) === value, 'Backup does not match the existing key pins')
  }
  for (;;) {
    try {
      await setupStorage(material)
      break
    } catch (error) {
      if (!(error instanceof AccessDenied)) throw error
      console.log(error.message, 'Revoke the rejected token and check project', project)
      console.log('Retry with a new scoped token or press Ctrl+C to quit.')
    }
  }
  phase = 'verifying publisher login'
  const client = createClient(endpoint, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await client.auth.signInWithPassword({
    email: material.OTA_PUBLISH_EMAIL, password: material.OTA_PUBLISH_PASSWORD,
  })
  ensure(login.data.user?.app_metadata.pace_role === 'publisher', 'Cannot verify the dedicated publisher')
  const files = await client.storage.from('pace-updates').list('com.personal.pace')
  ensure(!files.error, 'Publisher cannot access Storage')
  phase = 'configuring GitHub Actions'
  for (const [name, value] of Object.entries({ ...secrets, VITE_SUPABASE_ANON_KEY: anon, VITE_SUPABASE_URL: endpoint })) {
    github(['secret', 'set', name, '--repo', repository], value)
  }
  for (const [name, value] of Object.entries(vars)) {
    github(['variable', 'set', name, '--repo', repository, '--body', value])
  }
  console.log('Keys provisioned. Back up the encrypted file and store its passphrase separately.')
  console.log('Run Signed Pace APK on main. Enable PACE_OTA_ENABLED only after the APK is installed.')
}
main().catch(error => {
  // Never echo response bodies, process arguments, tokens or key material.
  const safe = error.stack?.includes('at ensure (') ? error.message : 'Check the passphrase, local tools and network access.'
  console.error('Provisioning stopped while ' + phase + '.', safe, 'Keep any existing backup and retry with it.')
  process.exitCode = 1
})
