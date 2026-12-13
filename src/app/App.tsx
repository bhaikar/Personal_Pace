import { useNativeBack, exitRoot } from './nativeBack'
import { useCallback, useEffect, useState } from 'react'
import {
  BarChart3,
  Target,
  CalendarDays,
  CloudCheck,
  CloudOff,
  RefreshCw,
  Settings2,
  ListChecks,
  Plus,
} from 'lucide-react'
import { Auth, Brand, ResetPassword, useIdentity } from '../features/Auth'
import { Settings } from '../features/Settings'
import { useTheme } from './theme'
import { DepositEffects } from '../features/goals/Deposits'
import { Celebration } from '../features/goals/Celebration'
import { Goals } from '../features/goals/Goals'
import { Focus } from '../features/Focus'
import { Stats } from '../features/Stats'
import { Today } from '../features/Today'
import { Tasks, TaskEditor } from '../features/Tasks'
import { useStore } from '../data/store'
import { newTask, type Task, type Change } from '../data/model'
import { completion } from '../lib/tasks'
import { WorkspaceContext } from './workspace'
function Workspace({
  owner,
  theme,
  setTheme,
}: { owner: string } & ReturnType<typeof useTheme>) {
  const { data, save: write, status, error, live } = useStore(owner)
  const [page, setPage] = useState<
      'Today' | 'Tasks' | 'Stats' | 'Goals' | 'Settings'
    >('Today'),
    [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const goBack = useCallback(() => {
    if (page === 'Today') exitRoot()
    else setPage('Today')
  }, [page])
  useNativeBack(goBack)
  const [editor, setEditor] = useState<Task | null>(null),
    [search, setSearch] = useState('')
  const [toast, setToast] = useState<{
    message: string
    undo?: Change[]
  } | null>(null)
  const add = useCallback(
    (parent?: string) =>
      setEditor({ ...newTask(owner), parent_id: parent ?? null }),
    [owner],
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
      (c, i) => i === 0 || !data.tasks.some((row) => row.id === c.row.id),
    )
    void save(
      filtered,
      t.status === 'done' ? 'Task reopened' : 'Task completed',
    ).catch((e) => report(String(e)))
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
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
          document.getElementById('task-search')?.focus(),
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
        <div className="shell">
          <aside>
            <Brand />
            <nav aria-label="Workspace">
              <button
                aria-current={page === 'Today' ? 'page' : undefined}
                onClick={() => setPage('Today')}
              >
                <CalendarDays />
                Today
              </button>
              <button
                aria-current={page === 'Tasks' ? 'page' : undefined}
                onClick={() => setPage('Tasks')}
              >
                <ListChecks />
                Tasks
              </button>
              <button className="mobile-add" onClick={() => add()}>
                <Plus />
                Add
              </button>
              <button
                aria-current={page === 'Stats' ? 'page' : undefined}
                onClick={() => setPage('Stats')}
              >
                <BarChart3 />
                Stats
              </button>
              <button
                aria-current={page === 'Goals' ? 'page' : undefined}
                onClick={() => setPage('Goals')}
              >
                <Target />
                Goals
              </button>
            </nav>
            <div className="side-bottom">
              <button
                className="settings-link"
                aria-label="Settings"
                aria-current={page === 'Settings' ? 'page' : undefined}
                onClick={() => setPage('Settings')}
              >
                <Settings2 size={19} />
                <span>Settings</span>
              </button>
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
            </div>
          </aside>
          <main className="content">
            {error && <p role="alert">{error}</p>}
            {page === 'Today' ? (
              <Today now={now} />
            ) : page === 'Goals' ? (
              <Goals />
            ) : page === 'Settings' ? (
              <Settings theme={theme} onTheme={setTheme} />
            ) : page === 'Stats' ? (
              <Stats now={now} />
            ) : (
              <Tasks search={search} setSearch={setSearch} />
            )}
            <Focus visible={page === 'Today'} />
          </main>
          {editor && (
            <TaskEditor
              key={editor.id}
              initial={editor}
              close={() => setEditor(null)}
            />
          )}
          <Celebration data={data} />
          {toast && (
            <div className="toast" role="status">
              {toast.message}
              {toast.undo && (
                <button
                  onClick={() =>
                    void save(toast.undo!, 'Change undone').catch((e) =>
                      report(String(e)),
                    )
                  }
                >
                  Undo
                </button>
              )}
              <button aria-label="Dismiss" onClick={() => setToast(null)}>
                ×
              </button>
            </div>
          )}
        </div>
      </WorkspaceContext.Provider>
    </DepositEffects>
  )
}
export default function App() {
  const appearance = useTheme()
  const { user, resetting, finish } = useIdentity()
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
