import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { App } from '@capacitor/app'
import { useEffect, useRef } from 'react'
import { widgetRoute, widgetSnapshot } from '../lib/widgets'
import { useWorkspace } from './workspace'
import { useTimers } from './TimerProvider'
import { start } from '../lib/timers'
import { isNative } from '../platform'

interface Bridge {
  pinJar(): Promise<{ requested: boolean }>
  publish(options: { snapshot?: string }): Promise<void>
  addListener(
    event: 'route',
    callback: (event: { route: string }) => void
  ): Promise<PluginListenerHandle>
}
const bridge = registerPlugin<Bridge>('WidgetBridge')

export async function pinJar(report: (message: string) => void) {
  const result = await bridge.pinJar().catch(() => null)
  if (!result?.requested)
    report('Long-press your home screen and choose Widgets → Pace → Coin Jar.')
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
  const last = useRef('')
  const current = useRef({ data, runs, put, navigate })
  useEffect(() => {
    current.current = { data, runs, put, navigate }
  })
  useEffect(() => {
    const snapshot = widgetSnapshot(data, new Date())
    const content = JSON.stringify({
      ...snapshot,
      timestamp: 0,
      realtimeVersion,
    })
    if (last.current !== content) {
      last.current = content
      publish(JSON.stringify(snapshot))
    }
  }, [data, now, realtimeVersion])
  useEffect(() => {
    let active = true
    const handles = [
      App.addListener('appStateChange', ({ isActive }) => {
        if (active && !isActive)
          publish(
            JSON.stringify(widgetSnapshot(current.current.data, new Date()))
          )
      }),
      bridge.addListener('route', ({ route }) => {
        if (!active) return
        const { data, runs, put, navigate } = current.current
        const target = widgetRoute(route, data)
        if (
          target.page === 'Today' &&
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
