import { App } from '@capacitor/app'
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { Music2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, Card } from '../../app/ui'
import { useWorkspace } from '../../app/workspace'
import {
  nextRead,
  playbackSchema,
  type Control,
  type Launcher,
  type Playback,
} from '../../lib/playback'
import { Player, type PlayerModel } from './Player'

interface MusicBridge {
  access(): Promise<{ access: boolean }>
  settings(): Promise<void>
  read(): Promise<unknown>
  command(options: { action: Control; session: string }): Promise<void>
  launch(options: { name: Launcher }): Promise<void>
  stop(): Promise<void>
  addListener(
    event: 'change',
    listener: () => void
  ): Promise<PluginListenerHandle>
}
const music = registerPlugin<MusicBridge>('PaceMusic')

function useConnection() {
  const { owner } = useWorkspace()
  const key = 'pace-music:' + owner
  const [enabled, setEnabled] = useState(
    () => localStorage.getItem(key) === 'on'
  )
  function connect(value: boolean) {
    if (value) localStorage.setItem(key, 'on')
    else localStorage.removeItem(key)
    setEnabled(value)
  }
  return { enabled, connect }
}

function useForeground() {
  const [active, setActive] = useState(!document.hidden)
  useEffect(() => {
    let foreground = true
    const refresh = () => setActive(foreground && !document.hidden)
    const handle = App.addListener('appStateChange', ({ isActive }) => {
      foreground = isActive
      refresh()
    })
    document.addEventListener('visibilitychange', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      void handle.then((h) => h.remove())
    }
  }, [])
  return active
}

type Connection = ReturnType<typeof useConnection>
function Access({
  enabled,
  connect,
  settingsCard,
}: Connection & { settingsCard?: boolean }) {
  const foreground = useForeground()
  const [allowed, setAllowed] = useState<boolean>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!foreground) return
    let disposed = false
    const check = () => {
      void music
        .access()
        .then(({ access }) => {
          if (!disposed) setAllowed(access)
        })
        .catch(() => {
          if (!disposed) setError('Could not check notification access.')
        })
    }
    check()
    const listener = music.addListener('change', check)
    return () => {
      disposed = true
      void listener.then((h) => h.remove())
    }
  }, [foreground])

  function settings() {
    setError('')
    void music
      .settings()
      .catch(() =>
        setError(
          'Open Notification access in Android Settings and select Pace music.'
        )
      )
  }
  const status = !enabled
    ? 'Not connected'
    : allowed === undefined
    ? 'Checking…'
    : allowed
    ? 'Connected'
    : 'Access needed'
  return (
    <Card className="tool-stack">
      <header className="section-head">
        <h3 className="feed-actions">
          <Music2 size={18} />
          {settingsCard ? 'Now Playing' : 'Android media access'}
        </h3>
        <small>{status}</small>
      </header>
      <p>
        See and control Spotify, YouTube Music and other Android players on this
        phone.
      </p>
      <small>
        Android grants broad notification access. Pace only uses media sessions
        while you view the player. It ignores notification content and never
        saves or uploads your listening history.
      </small>
      {allowed && !enabled && (
        <small>
          Android access is still on. Use Manage access to revoke it.
        </small>
      )}
      {enabled && allowed && (
        <small>
          Live on this phone. Available controls depend on your player.
        </small>
      )}
      {enabled && allowed === false && (
        <small>
          In Android settings, allow notification access for Pace music.
        </small>
      )}
      <div className="feed-actions">
        {!enabled && (
          <Button
            className="primary"
            onClick={() => {
              connect(true)
              if (!allowed) settings()
            }}
          >
            Connect
          </Button>
        )}
        {(allowed || enabled) && (
          <Button onClick={settings}>
            {allowed ? 'Manage access' : 'Allow notification access'}
          </Button>
        )}
        {enabled && (
          <Button
            onClick={() => {
              connect(false)
              setError('')
              void music.stop()
            }}
          >
            Disconnect
          </Button>
        )}
      </div>
      {error && <small role="alert">{error}</small>}
    </Card>
  )
}

export function MusicSettings() {
  const connection = useConnection()
  return <Access {...connection} settingsCard />
}

const empty: Playback = { access: false, track: null, launchers: [] }
function usePlayer(visible: boolean) {
  const [snapshot, setSnapshot] = useState<{ data: Playback; readAt: number }>()
  const [failed, setFailed] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const refresh = useRef<() => void>(() => {})
  useEffect(() => {
    if (!visible) return
    let disposed = false
    let timer: ReturnType<typeof setTimeout>
    let busy = false
    let again = false
    async function read() {
      if (disposed) return
      if (busy) {
        again = true
        return
      }
      clearTimeout(timer)
      busy = true
      let playing = false
      try {
        const data = playbackSchema.parse(await music.read())
        if (disposed) return
        playing = !!data.track?.playing
        setSnapshot({ data, readAt: performance.now() })
        setFailed(false)
      } catch {
        if (!disposed) {
          setSnapshot(undefined)
          setFailed(true)
        }
      } finally {
        busy = false
        const delay = nextRead(!disposed, playing)
        if (delay !== null) timer = setTimeout(read, again ? 100 : delay)
        again = false
      }
    }
    refresh.current = read
    const listener = music.addListener('change', read)
    void read()
    return () => {
      disposed = true
      clearTimeout(timer)
      refresh.current = () => {}
      void listener.then((h) => h.remove())
      void music.stop()
    }
  }, [visible])

  async function send(action: () => Promise<void>) {
    if (pending || !visible) return
    setPending(true)
    setMessage('')
    try {
      await action()
    } catch {
      setMessage('This action is unavailable. Check the player and try again.')
    } finally {
      setPending(false)
      refresh.current()
    }
  }
  const model: PlayerModel = {
    data: snapshot?.data ?? empty,
    readAt: snapshot?.readAt ?? 0,
    pending,
    message,
    command: (action, session) =>
      void send(() => music.command({ action, session })),
    launch: (name) => void send(() => music.launch({ name })),
  }
  return { model, failed, loaded: !!snapshot, retry: () => refresh.current() }
}

function Listening({
  open,
  connection,
}: {
  open?: () => void
  connection: Connection
}) {
  const area = useRef<HTMLDivElement>(null)
  const compact = !!open
  const [onScreen, setOnScreen] = useState(!compact)
  const foreground = useForeground()
  useEffect(() => {
    if (!compact || !area.current) return
    const observer = new IntersectionObserver(([entry]) =>
      setOnScreen(entry.isIntersecting)
    )
    observer.observe(area.current)
    return () => observer.disconnect()
  }, [compact])
  const visible = onScreen && foreground
  const { model, loaded, failed, retry } = usePlayer(visible)
  return (
    <div ref={area} className="min-w-0">
      {failed ? (
        <Card className="tool-stack">
          <small role="alert">Could not read the current player.</small>
          <Button onClick={retry}>Try again</Button>
        </Card>
      ) : !loaded || !foreground ? (
        <Card>
          <small>Now Playing</small>
        </Card>
      ) : model.data.access ? (
        <Player model={model} open={open} active={visible} />
      ) : open ? (
        <Card>
          <Button className="widget-link" onClick={open}>
            Now Playing · Allow access
          </Button>
        </Card>
      ) : (
        <Access {...connection} />
      )}
    </div>
  )
}

export function NowPlayingCard({ open }: { open: () => void }) {
  const connection = useConnection()
  return connection.enabled ? (
    <Listening open={open} connection={connection} />
  ) : null
}

export function NowPlaying() {
  const connection = useConnection()
  return (
    <section className="tool-stack">
      <h1>Now Playing</h1>
      {connection.enabled ? (
        <Listening connection={connection} />
      ) : (
        <Access {...connection} />
      )}
    </section>
  )
}
