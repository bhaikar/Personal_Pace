import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { App } from '@capacitor/app'
import { useEffect, useRef } from 'react'
import { widgetRoute, widgetSnapshot } from '../lib/widgets'
import { useWorkspace } from './workspace'
import { useTimers } from './TimerProvider'
import { dayKey } from '../lib/tasks'
import { start } from '../lib/timers'
import { isNative } from '../platform'

interface Bridge {
  pinNotes(): Promise<{ requested: boolean }>
  pinFocus(): Promise<{ requested: boolean }>
  pinJar(): Promise<{ requested: boolean }>
  publish(options: { snapshot?: string }): Promise<void>
  addListener(
    event: 'route',
    callback: (event: { route: string }) => void
  ): Promise<PluginListenerHandle>
}
const bridge = registerPlugin<Bridge>('WidgetBridge')

export async function pinNotes(report: (message: string) => void) {
  const result = await bridge.pinNotes().catch(() => null)
  if (!result?.requested)
    report('Long-press your home screen and choose Widgets → Pace → Notes.')
}

export async function pinJar(report: (message: string) => void) {
  const result = await bridge.pinJar().catch(() => null)
  if (!result?.requested)
    report('Long-press your home screen and choose Widgets → Pace → Coin Jar.')
}

export async function pinFocus(report: (message: string) => void) {
  const result = await bridge.pinFocus().catch(() => null)
  if (!result?.requested)
    report('Long-press your home screen and choose Widgets → Pace → Today’s Focus.')
}

function publish(snapshot?: string) {
  if (isNative())
    void bridge
      .publish({ snapshot })
      .catch(() => console.warn('Widget update failed'))
}

export function useWidgetLogout(user: string | null | undefined) {
  useEffect(() => {
    if (user === null) publish()
  }, [user])
}

type Destination = ReturnType<typeof widgetRoute>

// Only mounted in the native authenticated workspace after IndexedDB restores.
export function WidgetSync({
  navigate,
  now,
  realtimeVersion,
}: {
  realtimeVersion: number
  navigate: (target: Destination) => void
  now: Date
}) {
  const { data } = useWorkspace()
  const { runs, put } = useTimers()
  const hasPomodoro = runs.some((r) => r.kind === 'pomodoro')
  const last = useRef('')
  const current = useRef({ data, runs, put, navigate })
  useEffect(() => {
    current.current = { data, runs, put, navigate }
  })
  useEffect(() => {
    const date = new Date()
    const snapshot = widgetSnapshot(data, date, hasPomodoro)
    const content = JSON.stringify({
      ...snapshot,
      timestamp: dayKey(date),
      realtimeVersion,
    })
    if (last.current !== content) {
      last.current = content
      publish(JSON.stringify(snapshot))
    }
  }, [data, now, realtimeVersion, hasPomodoro])
  useEffect(() => {
    let active = true
    const handles = [
      App.addListener('appStateChange', ({ isActive }) => {
        if (!active || isActive) return
        const { data, runs } = current.current
        const timer = runs.some((r) => r.kind === 'pomodoro')
        publish(JSON.stringify(widgetSnapshot(data, new Date(), timer)))
      }),
      bridge.addListener('route', ({ route }) => {
        if (!active) return
        const { data, runs, put, navigate } = current.current
        const target = widgetRoute(route, data)
        if (
          target.page === 'Today' &&
          target.task &&
          !runs.some((r) => r.kind === 'pomodoro')
        ) {
          put(
            start('pomodoro', target.task.title, 0, {
              task: target.task.id,
              config: data.user_settings[0]?.settings.pomodoro,
            })
          )
        }
        navigate(target)
      }),
    ]
    return () => {
      active = false
      for (const handle of handles) void handle.then((h) => h.remove())
    }
  }, [])
  return null
}
