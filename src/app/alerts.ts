import { useEffect } from 'react'
import {
  LocalNotifications as alerts,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications'
import { KeepAwake } from '@capacitor-community/keep-awake'
import { isNative } from '../platform'
import { hapticsEnabled } from '../haptics'
import { cancelPending, countingUp, following, type Run } from '../lib/timers'

export const timerSound = () =>
  localStorage.getItem('pace-timer-sound') !== 'off'
export const refreshAlerts = () =>
  window.dispatchEvent(new Event('pace-alerts'))
export async function permissions(request = false) {
  if (!isNative()) {
    const display =
      'Notification' in window
        ? request
          ? await Notification.requestPermission()
          : Notification.permission
        : 'unsupported'
    return { display: String(display), exact: true }
  }
  const { display } = request
    ? await alerts.requestPermissions()
    : await alerts.checkPermissions()
  return {
    display: String(display),
    exact:
      (await alerts.checkExactNotificationSetting()).exact_alarm === 'granted',
  }
}
export async function allowExact() {
  await alerts.changeExactNotificationSetting()
  refreshAlerts()
}
function notificationId(key: string) {
  let id = 0
  for (const c of key) id = (Math.imul(id, 31) + c.charCodeAt(0)) | 0
  return id & 0x7fffffff || 1
}
let scheduled = Promise.resolve()
export function schedule(runs: Run[]) {
  if (!isNative()) return Promise.resolve()
  scheduled = scheduled
    .catch(() => {})
    .then(async () => {
      const channelId =
        'pace-timer-' + (Number(timerSound()) + 2 * Number(hapticsEnabled()))
      const { display, exact } = await permissions()
      const notifications: LocalNotificationSchema[] = []
      for (const run of runs) {
        if (countingUp(run) || !run.end) continue
        // Pre-schedule upcoming automatic phases for periods without a WebView.
        let r: Run | null = run
        for (let i = 0; i < 32 && r?.end; i++) {
          const at = r.end
          if (at > Date.now())
            notifications.push({
              id: notificationId(r.id + at + channelId + exact),
              title: 'Pace · ' + r.label,
              body:
                r.kind === 'pomodoro'
                  ? r.phase + ' interval finished'
                  : 'Time is up',
              schedule: { at: new Date(at), allowWhileIdle: true },
              channelId,
              isExactNotification: exact,
              foreground: true,
              extra: { paceTimer: true, deadline: at },
            })
          r = following(r, at)
        }
      }
      const pending = (await alerts.getPending()).notifications.filter(
        (n) => n.extra?.paceTimer,
      )
      const obsolete = pending.filter((n) =>
        cancelPending(
          n.extra?.deadline,
          notifications.some((a) => a.id === n.id),
          Date.now(),
        ),
      )
      if (obsolete.length)
        await alerts.cancel({
          notifications: obsolete.map(({ id }) => ({ id })),
        })
      const add = notifications.filter(
        (n) => !pending.some((p) => p.id === n.id),
      )
      if (display === 'granted' && add.length)
        await alerts.schedule({ notifications: add })
    })
  return scheduled
}
let audio: AudioContext | undefined
export function unlock() {
  if (!isNative() && 'AudioContext' in window && timerSound()) {
    try {
      audio ??= new AudioContext()
      void audio.resume().catch(() => {})
    } catch {
      /* sound unavailable */
    }
  }
}
export function notify(label: string) {
  if (isNative()) return
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification('Pace', {
        body: label,
        silent: true,
        tag: 'pace-' + label,
      })
    } catch {
      void navigator.serviceWorker?.ready
        .then((r) => r.showNotification('Pace', { body: label, silent: true }))
        .catch(() => {})
    }
  }
  if (timerSound() && audio) {
    const osc = audio.createOscillator(),
      gain = audio.createGain()
    osc.connect(gain).connect(audio.destination)
    osc.frequency.value = 740
    gain.gain.setValueAtTime(0.2, audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.9)
    osc.start()
    osc.stop(audio.currentTime + 1)
  }
}
export function useAwake(active: boolean) {
  useEffect(() => {
    if (!active) return
    let lock: WakeLockSentinel | undefined,
      closed = false
    async function wake() {
      if (document.hidden) return
      try {
        if (isNative()) await KeepAwake.keepAwake()
        else if (navigator.wakeLock && (!lock || lock.released)) {
          const handle = await navigator.wakeLock.request('screen')
          if (closed) await handle.release()
          else lock = handle
        }
      } catch {
        /* Wake lock is optional on unsupported or power-saving devices. */
      }
    }
    void wake()
    document.addEventListener('visibilitychange', wake)
    return () => {
      closed = true
      document.removeEventListener('visibilitychange', wake)
      if (isNative()) void KeepAwake.allowSleep().catch(() => {})
      else void lock?.release().catch(() => {})
    }
  }, [active])
}
