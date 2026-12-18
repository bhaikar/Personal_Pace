import { App } from '@capacitor/app'
import { registerPlugin } from '@capacitor/core'
import type { CapacitorUpdaterPlugin } from '@capgo/capacitor-updater'
import { z } from 'zod'
import { backend } from '../data/client'
import { patch, status } from './device'
import {
  afterBoot, checkDue, eligibility, envelope, releaseName, safeToSwitch, verify,
  type Manifest,
} from './policy'

const native = registerPlugin<{
  info(): Promise<{ cold: boolean; manifestKey: string }>
  arm(options: { id: string }): Promise<void>
  confirmed(): Promise<void>
}>('PaceUpdates')
const pendingKey = 'pace-ota-pending'
const trialKey = 'pace-ota-trial'
const blockedKey = 'pace-ota-rejected'
const storage = () => backend().storage.from('pace-updates')
let updater: CapacitorUpdaterPlugin
let key = ''
let foreground = true
let interacted = false
let activation = false
const floorKey = () => 'pace-ota-floor-' + status().channel
const lastKey = () => 'pace-ota-last-' + status().channel
const label = () => 'com.personal.pace/' + status().channel
const blocked = () => z.array(z.string()).parse(JSON.parse(localStorage.getItem(blockedKey) ?? '[]'))
const allowed = (r: Manifest) => eligibility(r, Number(status().code),
  Number(localStorage.getItem(floorKey()) ?? 0), blocked())
const pending = z.object({ id: z.string(), signed: envelope })

// No native next() call: on Android that can reload the WebView on background.
function safe() {
  let timers = 0
  let editing = !!document.querySelector(
    'dialog[open], [contenteditable=true], input:focus, textarea:focus, select:focus'
  ) || Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    '[data-pace-dirty]'
  )).some(field => Boolean(field.value))
  for (const name of Object.keys(localStorage)) {
    if (name.startsWith('pace-timers-')) {
      timers += z.array(z.unknown()).parse(JSON.parse(localStorage.getItem(name) ?? '[]')).length
    } else if (name.startsWith('pace-focus-') && !localStorage.getItem('pace-timers-' + name.slice(11))) {
      timers++
    }
    if (name.startsWith('pace-draft-')) editing = true
  }
  return safeToSwitch(timers, editing, foreground && !document.hidden)
}

async function staged() {
  const raw = localStorage.getItem(pendingKey)
  if (!raw) return
  const { id, signed } = pending.parse(JSON.parse(raw))
  const release = await verify(signed, key, status().channel)
  if (allowed(release) !== 'ok') return
  const { bundles } = await updater.list()
  const match = bundles.find(b => b.id === id && b.version === releaseName(release) &&
    b.checksum === release.hash && b.status !== 'error' && b.status !== 'deleted')
  if (match) return { id, hash: release.hash }
}

export async function activate(reset: boolean, cold = false) {
  if (status().busy || activation) return
  patch({ busy: true })
  try {
    const trial = reset ? null : await staged()
    if (!reset && !trial) throw Error('Missing verified update')
    const canSwitch = () => safe() && (!cold || !interacted)
    if (!canSwitch()) {
      patch({ message: 'Finish timers and edits before restarting.' })
      return
    }
    if (trial) {
      await native.arm({ id: trial.id })
      if (!canSwitch()) {
        await native.confirmed()
        return
      }
      localStorage.setItem(trialKey, JSON.stringify(trial))
    }
    localStorage.removeItem(pendingKey)
    activation = true
    // Freeze user input only during the committed navigation.
    document.body.inert = true
    if (trial) await updater.set({ id: trial.id })
    else await updater.reset()
  } catch {
    document.body.inert = false
    activation = false
    patch({ message: 'Could not switch bundles safely.', available: false })
  } finally {
    if (!activation) patch({ busy: false })
  }
}

export async function check(manual = false) {
  const s = status()
  if (!s.enabled || s.busy || !foreground || !checkDue(s.last, Date.now(), manual)) return
  patch({ busy: true })
  try {
    const last = Date.now()
    localStorage.setItem(lastKey(), String(last))
    patch({ last })
    const file = await storage().download(label() + '/latest.json')
    if (file.error || file.data.size > 8192) throw Error('Unavailable')
    const signed = envelope.parse(JSON.parse(await file.data.text()))
    const release = await verify(signed, key, s.channel)
    const decision = allowed(release)
    if (decision !== 'ok') {
      localStorage.removeItem(pendingKey)
      patch({ available: false, incompatible: decision === 'apk', message: decision === 'apk' ? '' : 'Release blocked.' })
      return
    }
    const version = releaseName(release)
    const current = (await updater.current()).bundle
    if (current.version === version && current.checksum === release.hash) {
      patch({ message: 'Up to date.', incompatible: false })
      return
    }
    const previous = await staged().catch(() => undefined)
    if (previous?.hash !== release.hash) {
      const path = label() + '/' + release.sequence + '-' + release.hash + '.zip'
      const result = await storage().createSignedUrl(path, 300)
      if (result.error) throw Error('Unavailable')
      const url = new URL(result.data.signedUrl)
      if (url.origin !== 'https://lbmddwfgkpyasseczzoc.supabase.co' ||
          url.pathname !== '/storage/v1/object/sign/pace-updates/' + path) throw Error('Wrong host')
      const bundle = await updater.download({
        version, url: url.href, checksum: release.checksum, sessionKey: release.sessionKey,
      })
      if (bundle.checksum !== release.hash || bundle.version !== version ||
          bundle.status === 'error' || s.channel !== status().channel) throw Error('Wrong artifact')
      localStorage.setItem(floorKey(), String(release.sequence))
      localStorage.setItem(pendingKey, JSON.stringify({ id: bundle.id, signed }))
      if (previous && previous.id !== bundle.id && previous.id !== current.id)
        await updater.delete({ id: previous.id }).catch(() => undefined)
    }
    patch({ available: true, incompatible: false, message: 'Verified update ready.' })
  } catch {
    if (manual) patch({ message: 'No verified update available. Check your connection and sign-in.' })
  } finally {
    patch({ busy: false })
  }
}

export async function initialize() {
  // Importing this module patches history, so load it only in the Android shell.
  updater = (await import('@capgo/capacitor-updater')).CapacitorUpdater
  const { bundle } = await updater.notifyAppReady()
  await native.confirmed()
  const [info, device, failure] = await Promise.all([App.getInfo(), native.info(), updater.getFailedUpdate()])
  if (info.id !== 'com.personal.pace') return
  const trial = z.object({ id: z.string(), hash: z.string() }).nullable()
    .parse(JSON.parse(localStorage.getItem(trialKey) ?? 'null'))
  const rejected = afterBoot(trial, bundle.id, failure?.bundle.id, blocked())
  localStorage.setItem(blockedKey, JSON.stringify(rejected))
  localStorage.removeItem(trialKey)
  key = device.manifestKey
  patch({
    code: info.build, enabled: Boolean(key),
    channel: localStorage.getItem('pace-ota-channel') === 'beta' ? 'beta' : 'production',
    immediate: localStorage.getItem('pace-ota-immediate') === 'true',
    message: !key ? 'Updates disabled until signing is configured.' :
      trial && rejected.includes(trial.hash) ? 'Update rolled back.' : '',
  })
  if (!key) return
  patch({ last: Number(localStorage.getItem(lastKey()) ?? 0) })
  const ready = await staged().catch(() => undefined)
  if (!ready) localStorage.removeItem(pendingKey)
  else {
    patch({ available: true })
    if (device.cold && !status().immediate) await activate(false, true)
  }
  window.addEventListener('pace-ota-channel', () => void check(true))
  await App.addListener('appStateChange', ({ isActive }) => {
    foreground = isActive
    if (isActive) void check()
  })
  void check()
}

export function observeEdits() {
  for (const event of ['pointerdown', 'keydown']) {
    document.addEventListener(event, () => { interacted = true }, { capture: true, once: true })
  }
  document.addEventListener('input', event => {
    const field = event.target
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
      if (field.type !== 'search' && field.type !== 'number') {
        field.toggleAttribute('data-pace-dirty', Boolean(field.value))
      }
    }
  }, true)
}
