import { Network } from '@capacitor/network'
import { App } from '@capacitor/app'
import { Preferences } from '@capacitor/preferences'
import { isNative } from '../platform'

export const sessionStorageAdapter = {
  async getItem(key: string) {
    return (await Preferences.get({ key })).value
  },
  setItem(key: string, value: string) {
    return Preferences.set({ key, value })
  },
  removeItem(key: string) {
    return Preferences.remove({ key })
  },
}

let connected: boolean | undefined
export const online = () =>
  isNative() ? (connected ?? navigator.onLine) : navigator.onLine

// Lifetime follows the WebView. Use the same wake-up events as the web queue.
export async function watchDevice() {
  if (!isNative()) return
  let version = 0
  const update = (status: { connected: boolean }) => {
    version++
    connected = status.connected
    window.dispatchEvent(new Event(connected ? 'online' : 'offline'))
  }
  const refresh = async () => {
    const start = version
    const status = await Network.getStatus()
    if (start === version) update(status)
  }
  await Network.addListener('networkStatusChange', update)
  await App.addListener('appStateChange', ({ isActive }) => {
    if (isActive)
      void refresh().catch(() => update({ connected: navigator.onLine }))
  })
  await refresh()
}
