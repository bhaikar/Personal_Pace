import { UpdateNotice } from '../updates/UpdatesPanel'
import { initialize } from '../updates/runtime'
import { WidgetSync, useWidgetLogout } from './WidgetSync'
import { isNative } from '../platform'
import { Palette } from './Palette'
import { Dialog, BottomSheet } from './Dialog'
import { Toast, Button, Icon } from './ui'
import { TodayGoals } from '../features/goals/TodayGoals'
import { useNativeBack, exitRoot } from './nativeBack'
import { useCallback, useEffect, useState } from 'react'
import {
  BarChart3,
  Target,
  CalendarDays,
  Music2,
  CloudCheck,
  CloudOff,
  RefreshCw,
  Settings2,
  ListChecks,
  NotebookPen,
  Ellipsis,
  ClipboardList,
} from 'lucide-react'
import { Auth, Brand, ResetPassword, useIdentity } from '../features/Auth'
import { NowPlaying } from '../features/music/Music'
import { Calendar } from '../features/calendar/Calendar'
import { Settings } from '../features/Settings'
import { useTheme, useSharedAppearance } from './theme'
import { DepositEffects } from '../features/goals/Deposits'
import { Celebration } from '../features/goals/Celebration'
import { Goals } from '../features/goals/Goals'
import { TimerProvider } from './TimerProvider'
import { Timer } from 'lucide-react'
import { Focus, Timers } from '../features/Focus'
import { Stats } from '../features/Stats'
import { Today } from '../features/Today'
import { Tasks, TaskEditor } from '../features/Tasks'
import { CalendarContext, useCalendarStore } from '../data/calendar'
import { useStore } from '../data/store'
import { newTask, type Task, type Change } from '../data/model'
import { completion } from '../lib/tasks'
import { WorkspaceContext } from './workspace'
import '../features/tools.css'
import { Notes } from '../features/Notes'
import { Checklists } from '../features/Checklists'
import { GraduationCap } from 'lucide-react'
import { Study } from '../features/Study'
import { Clock, CloudSun } from 'lucide-react'
import { Clocks } from '../features/Clocks'
import { Weather } from '../features/Weather'
import { Home as House } from 'lucide-react'
import { Home } from '../features/Home'
const links = {
  Home: House,
  Today: CalendarDays,
  Calendar: CalendarDays,
  'Now Playing': Music2,
  Tasks: ListChecks,
  Goals: Target,
  Notes: NotebookPen,
  Checklists: ClipboardList,
  Timers: Timer,
  Study: GraduationCap,
  Clocks: Clock,
  Weather: CloudSun,
  Stats: BarChart3,
  More: Ellipsis,
  Settings: Settings2,
}
type Page = keyof typeof links
const tabs: Page[] = ['Home', 'Tasks', 'Goals', 'Notes', 'More']
const pages = (Object.keys(links) as Page[]).filter(
  (p) => p !== 'Now Playing' || isNative()
)
function Workspace({
  owner,
  ...appearance
}: { owner: string } & ReturnType<typeof useTheme>) {
  const calendar = useCalendarStore(owner)
  const [noteLink, setNoteLink] = useState({ id: '', order: false, sequence: 0 })
  const [goalLink, setGoalLink] = useState({ id: '', sequence: 0 })
  const {
    data,
    save: write,
    status,
    error,
    live,
    ready,
    realtimeVersion,
  } = useStore(owner)
  useSharedAppearance(data.user_settings[0]?.settings, appearance)
  const [page, setPage] = useState<Page>('Home'),
    [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: number
    function tick() {
      const next = new Date()
      setNow(next)
      timer = window.setTimeout(tick, 30000 - (next.getTime() % 30000))
    }
    tick()
    return () => clearTimeout(timer)
  }, [])
  const goBack = useCallback(() => {
    if (page === 'Home') exitRoot()
    else if (
      !tabs.includes(page) &&
      window.matchMedia('(max-width:760px)').matches
    ) {
      setPage('Home')
      setSheet(true)
    } else setPage('Home')
  }, [page])
  useNativeBack(goBack)
  useEffect(() => {
    if (page !== 'Notes' && noteLink.sequence) setNoteLink({ id: '', order: false, sequence: 0 })
    if (page !== 'Goals' && goalLink.id) setGoalLink({ id: '', sequence: 0 })
    window.scrollTo(0, 0)
  }, [page])
  // Wait for Today to mount and its normal page scroll to finish, even on cold start.
  const [focusRequest, requestFocus] = useState(0)
  useEffect(() => {
    if (focusRequest) {
      document.querySelector('.focus-card')?.scrollIntoView({ block: 'center' })
    }
  }, [focusRequest])
  const [sheet, setSheet] = useState(false)
  const [palette, showPalette] = useState(false),
    [coin, showCoin] = useState(false)
  const [command, queueCommand] = useState<'note' | 'timer' | null>(null)
  useEffect(() => {
    if (command) {
      document.getElementById('command-' + command)?.click()
      queueCommand(null)
    }
  }, [command])
  const [editor, setEditor] = useState<Task | null>(null),
    [search, setSearch] = useState('')
  const [toast, setToast] = useState<{
    message: string
    undo?: Change[]
  } | null>(null)
  const add = useCallback(
    (parent?: string) =>
      setEditor({ ...newTask(owner), parent_id: parent ?? null }),
    [owner]
  )
  const report = (message: string) => setToast({ message })
  async function save(changes: Change[], message?: string, undo?: Change[]) {
    await write(changes)
    if (message) setToast({ message, undo })
  }
  function finish(t: Task) {
    const changes: Change[] =
      t.status === 'done'
        ? [
            {
              table: 'tasks',
              row: { ...t, status: 'todo', completed_at: null },
            },
          ]
        : completion(t)
    const filtered = changes.filter(
      (c, i) => i === 0 || !data.tasks.some((row) => row.id === c.row.id)
    )
    void save(
      filtered,
      t.status === 'done' ? 'Task reopened' : 'Task completed'
    ).catch((e) => report(String(e)))
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        !document.querySelector('dialog[open]') &&
        !e.altKey &&
        ((e.ctrlKey && e.key.toLowerCase() === 'k') ||
          (e.key === ':' &&
            !(
              e.target instanceof HTMLElement &&
              (e.target.matches('input,select,textarea') ||
                e.target.isContentEditable)
            )))
      ) {
        e.preventDefault()
        showPalette(true)
        return
      }
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('dialog[open]') ||
        (e.target instanceof HTMLElement &&
          (e.target.matches('input,textarea,select') ||
            e.target.isContentEditable))
      )
        return
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        add()
      }
      if (e.key === '/') {
        e.preventDefault()
        setPage('Tasks')
        requestAnimationFrame(() =>
          document.getElementById('task-search')?.focus()
        )
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [add])
  return (
    <DepositEffects data={data}>
      <WorkspaceContext.Provider
        value={{ owner, data, save, edit: setEditor, add, finish, report }}
      >
        <CalendarContext.Provider value={calendar}>
        <TimerProvider>
          {isNative() && ready && (
            <WidgetSync
              now={now}
              realtimeVersion={realtimeVersion}
              navigate={(target) => {
                if (target.page === 'Notes') {
                  if (document.querySelector('dialog[open]')) return
                  setNoteLink(old => ({ id: target.id, order: target.order, sequence: old.sequence + 1 }))
                }
                setSheet(false)
                showPalette(false)
                showCoin(false)
                setEditor(target.page === 'Tasks' ? target.task : null)
                if (target.page === 'Goals') {
                  setGoalLink((old) => ({
                    id: target.goal ?? '',
                    sequence: old.sequence + 1,
                  }))
                } else setGoalLink({ id: '', sequence: 0 })
                setPage(target.page)
                if (target.page === 'Today' && (target.task || target.timer))
                  requestFocus((previous) => previous + 1)
              }}
            />
          )}
          <div className="shell">
            <aside>
              <b>~/pace</b>
              <nav aria-label="Workspace">
                {(
                  [
                    'Home',
                    'Tasks',
                    'Goals',
                    'Notes',
                    'More',
                    'Calendar',
                    ...(isNative() ? ['Now Playing'] : []),
                    'Timers',
                    'Study',
                    'Settings',
                  ] as Page[]
                ).map((p) => (
                  <button
                    key={p}
                    aria-label={p}
                    className={
                      p === 'More'
                        ? 'phone-only'
                        : tabs.includes(p)
                        ? ''
                        : 'desktop-only'
                    }
                    aria-current={
                      page === p || (p === 'More' && !tabs.includes(page))
                        ? 'page'
                        : undefined
                    }
                    onClick={() => (p === 'More' ? setSheet(true) : setPage(p))}
                  >
                    <Icon glyph={links[p]} />
                    <span>{p}</span>
                  </button>
                ))}
              </nav>
            </aside>
            {sheet && (
              <BottomSheet title="More" close={() => setSheet(false)}>
                <div className="sheet-grid">
                  {pages
                    .filter((p) => !tabs.includes(p))
                    .map((p) => (
                      <Button
                        key={p}
                        onClick={() => {
                          setSheet(false)
                          setPage(p)
                        }}
                      >
                        <Icon glyph={links[p]} />
                        {p}
                      </Button>
                    ))}
                </div>
              </BottomSheet>
            )}
            <main className={'content ' + page.toLowerCase()}>
              <Button
                className="command"
                aria-label="Commands"
                onClick={() => showPalette(true)}
              >
                :_
              </Button>
              {page !== 'Home' && (
                <div className="path">~/pace/{page === 'Now Playing' ? 'music' : page.toLowerCase()}</div>
              )}
              {error && <p role="alert">{error}</p>}
              {page === 'Home' ? (
                <Home now={now} go={setPage} />
              ) : page === 'Now Playing' ? (
                <NowPlaying />
              ) : page === 'Calendar' ? (
                <Calendar settings={() => setPage('Settings')} />
              ) : page === 'Clocks' ? (
                <Clocks />
              ) : page === 'Weather' ? (
                <Weather />
              ) : page === 'Study' ? (
                <Study now={now} />
              ) : page === 'Timers' ? (
                <Timers />
              ) : page === 'Notes' ? (
                <Notes key={noteLink.sequence} initialId={noteLink.id} showOrder={noteLink.order} />
              ) : page === 'Checklists' ? (
                <Checklists />
              ) : page === 'Today' ? (
                <Today now={now} />
              ) : page === 'Goals' ? (
                <Goals key={goalLink.sequence} initialGoal={goalLink.id} />
              ) : page === 'Settings' ? (
                <Settings appearance={appearance} />
              ) : page === 'Stats' ? (
                <Stats now={now} />
              ) : (
                <Tasks search={search} setSearch={setSearch} />
              )}
              <Focus visible={page === 'Today'} />
              <footer className="status-line">
                <small
                  className="sync"
                  title={
                    live
                      ? 'Realtime connected'
                      : 'Checking for changes on reconnect and every 30 seconds'
                  }
                >
                  {status === 'Offline' ? (
                    <CloudOff size={16} />
                  ) : status === 'Syncing' ? (
                    <RefreshCw size={16} />
                  ) : (
                    <CloudCheck size={16} />
                  )}{' '}
                  {status}
                </small>
                <span>{page}</span>
                <time>
                  {now.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  })}
                </time>
              </footer>
            </main>
            {editor && (
              <TaskEditor
                key={editor.id}
                initial={editor}
                close={() => setEditor(null)}
              />
            )}

            {palette && (
              <Palette
                close={() => showPalette(false)}
                actions={{
                  'New task': () => add(),
                  'New note': () => {
                    setPage('Notes')
                    queueCommand('note')
                  },
                  'Start timer': () => {
                    setPage('Timers')
                    queueCommand('timer')
                  },
                  'Drop a coin': () => showCoin(true),
                  ...Object.fromEntries(
                    pages.map((p) => [
                      p === 'Calendar'
                        ? ':calendar'
                        : p === 'Now Playing'
                        ? ':music · Now Playing'
                        : p,
                      () => (p === 'More' ? setSheet(true) : setPage(p)),
                    ])
                  ),
                }}
              />
            )}
            {coin && (
              <Dialog title="Drop a coin" close={() => showCoin(false)}>
                <TodayGoals />
              </Dialog>
            )}
            <Celebration data={data} />
            {isNative() && !toast && <UpdateNotice />}
            {toast && (
              <Toast>
                {toast.message}
                {toast.undo && (
                  <button
                    onClick={() =>
                      void save(toast.undo!, 'Change undone').catch((e) =>
                        report(String(e))
                      )
                    }
                  >
                    Undo
                  </button>
                )}
                <button aria-label="Dismiss" onClick={() => setToast(null)}>
                  ×
                </button>
              </Toast>
            )}
          </div>
        </TimerProvider>
        </CalendarContext.Provider>
      </WorkspaceContext.Provider>
    </DepositEffects>
  )
}
export default function App() {
  const appearance = useTheme()
  const { user, resetting, finish } = useIdentity()
  useWidgetLogout(user)
  useEffect(() => {
    if (!isNative() || user === undefined) return
    // Confirm only after the local signed-in workspace or the login screen renders.
    const frame = requestAnimationFrame(() => void initialize().catch(() =>
      console.warn('Native update service unavailable')
    ))
    return () => cancelAnimationFrame(frame)
  }, [user === undefined])
  if (resetting) return <ResetPassword finish={finish} />
  return user === undefined ? (
    <main className="auth">
      <Brand />
    </main>
  ) : user ? (
    <Workspace key={user} owner={user} {...appearance} />
  ) : (
    <Auth />
  )
}
