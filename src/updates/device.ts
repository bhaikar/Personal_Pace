import type { Channel } from './policy'
export { channels } from './policy'
import { useSyncExternalStore } from 'react'

declare const __PACE_BUILD__: {
  version: string
  built: string
  sequence: string
  channel: string
}
export const build = __PACE_BUILD__

type State = {
  channel: Channel
  code: string
  immediate: boolean
  last: number
  message: string
  busy: boolean
  incompatible: boolean
  enabled: boolean
  available: boolean
}
const listeners = new Set<() => void>()
let state: State = {
  channel: 'production', code: '', immediate: false, last: 0,
  enabled: false, message: '', busy: false, incompatible: false, available: false,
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
  if (state.busy || channel === state.channel) return
  localStorage.removeItem('pace-ota-pending')
  localStorage.setItem('pace-ota-channel', channel)
  patch({ channel, last: 0, incompatible: false, available: false, message: '' })
  window.dispatchEvent(new Event('pace-ota-channel'))
}
export function toggleImmediate() {
  const immediate = !state.immediate
  localStorage.setItem('pace-ota-immediate', String(immediate))
  patch({ immediate })
}
