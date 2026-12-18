import { App } from '@capacitor/app'
import { CapacitorUpdater } from '@capgo/capacitor-updater'
import { useSyncExternalStore } from 'react'

declare const __PACE_BUILD__: {
  version: string
  built: string
  sequence: string
  channel: string
}
export const build = __PACE_BUILD__
export const channels = ['production', 'beta'] as const
export type Channel = (typeof channels)[number]
type State = {
  channel: Channel
  code: string
  immediate: boolean
  last: number
  message: string
  busy: boolean
  incompatible: boolean
  available: boolean
}
const listeners = new Set<() => void>()
let state: State = {
  channel: 'production', code: '', immediate: false, last: 0,
  message: '', busy: false, incompatible: false, available: false,
}
export const status = () => state
export function patch(next: Partial<State>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const useUpdates = () => useSyncExternalStore(subscribe, status)
export function selectChannel(channel: Channel) {
  localStorage.setItem('pace-ota-channel', channel)
  patch({ channel, last: 0, incompatible: false, available: false })
}
export function toggleImmediate() {
  const immediate = !state.immediate
  localStorage.setItem('pace-ota-immediate', String(immediate))
  patch({ immediate })
}
export async function boot() {
  await CapacitorUpdater.notifyAppReady()
  const info = await App.getInfo()
  patch({
    code: info.build,
    channel: localStorage.getItem('pace-ota-channel') === 'beta' ? 'beta' : 'production',
    immediate: localStorage.getItem('pace-ota-immediate') === 'true',
    message: 'Updates disabled until signing is configured.',
  })
}
