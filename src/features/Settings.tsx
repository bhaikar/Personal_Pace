import { Integrations } from './integrations/Integrations'
import { useCalendar } from '../data/calendar'
import { UpdatesPanel } from '../updates/UpdatesPanel'
import { presets, dailyFocusTarget } from '../data/model'
import { themes, accents } from '../data/model'
import { preference } from '../data/preferences'
import type { Appearance } from '../app/theme'
import { Button, SegmentedControl, Panel } from '../app/ui'
import { itemColors } from '../app/itemColors'
import { timerSound, refreshAlerts } from '../app/alerts'
import { useState } from 'react'
import { Download, LogOut, Palette, Plus, Trash2, Upload } from 'lucide-react'
import { z } from 'zod'
import { useWorkspace } from '../app/workspace'
import { categorySchema, type Change } from '../data/model'
import { backend } from '../data/client'
import { exportBackup, restoreChanges } from '../lib/backup'
import { isNative } from '../platform'
import { hapticsEnabled, hapticKey } from '../haptics'
import { soundEnabled, setCoinSound } from './goals/coinSound'
import { dayKey } from '../lib/tasks'
export function Settings({ appearance }: { appearance: Appearance }) {
  const [vibrate, setVibrate] = useState(() => isNative() && hapticsEnabled())
  const [ring, setRing] = useState(timerSound)
  const [sound, setSound] = useState(soundEnabled)
  const calendar = useCalendar()
  const w = useWorkspace(),
    [name, setName] = useState(''),
    [color, setColor] = useState<string>(itemColors.category)
  const [error, setError] = useState(''),
    [restore, setRestore] = useState<Change[] | null>(null),
    [busy, setBusy] = useState(false)
  async function act(action: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch (e) {
      setError(
        e instanceof z.ZodError
          ? e.issues[0].message
          : e instanceof Error
          ? e.message
          : String(e)
      )
    } finally {
      setBusy(false)
    }
  }
  function download() {
    const blob = new Blob([JSON.stringify(exportBackup(w.data, calendar.sources), null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob),
      a = document.createElement('a')
    a.href = url
    a.download = 'pace-' + dayKey() + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <>
      <header className="page-head">
        <h1>Settings</h1>
      </header>
      <div className="stack settings">
        <Panel caption="Appearance" className="tool-stack">
          <div>
            <small>Preset · synced</small>
            <SegmentedControl
              label="Preset"
              options={presets}
              value={appearance.preset}
              onChange={(preset) =>
                void act(() => w.save([preference(w.owner, { preset })]))
              }
            />
          </div>
          <div>
            <small>theme · synced</small>
            <SegmentedControl
              options={themes}
              label="Theme"
              value={appearance.theme}
              onChange={(theme) =>
                void act(() => w.save([preference(w.owner, { theme })]))
              }
            />
          </div>
          <div>
            <small>accent · synced</small>
            <SegmentedControl
              options={accents}
              label="Accent"
              value={appearance.accent}
              onChange={(accent) =>
                void act(() => w.save([preference(w.owner, { accent })]))
              }
            />
          </div>
          <div>
            <small>monospace font · this device</small>
            <SegmentedControl
              options={['jetbrains', 'system'] as const}
              label="Font"
              value={appearance.font}
              onChange={appearance.setFont}
            />
          </div>
          {appearance.preset === 'terminal' && (
            <Button
              role="switch"
              aria-checked={appearance.crt}
              onClick={() => appearance.setCrt(!appearance.crt)}
            >
              CRT · this device [{appearance.crt ? 'on' : 'off'}]
            </Button>
          )}
          <label>
            Daily focus target (minutes)
            <input
              key={String(w.data.user_settings[0]?.settings.dailyFocusTarget)}
              type="number"
              min="0"
              step="1"
              defaultValue={
                dailyFocusTarget(w.data.user_settings[0]?.settings) || ''
              }
              placeholder="No target"
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
              onBlur={(e) => {
                const input = e.currentTarget
                if (!input.reportValidity()) return
                const value = input.value === '' ? null : input.valueAsNumber
                if (
                  (value ?? 0) !==
                  dailyFocusTarget(w.data.user_settings[0]?.settings)
                )
                  void act(() =>
                    w.save([preference(w.owner, { dailyFocusTarget: value })])
                  )
              }}
            />
          </label>
        </Panel>
        <Integrations />
        {isNative() && <UpdatesPanel />}
        <section className="card">
          <h2>Sound and haptics</h2>
          <button
            role="switch"
            className="sound-setting"
            aria-checked={ring}
            onClick={() => {
              localStorage.setItem('pace-timer-sound', ring ? 'off' : 'on')
              setRing(!ring)
              refreshAlerts()
            }}
          >
            Timer sound <span>{ring ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-label="Coin drop sound"
            aria-checked={sound}
            className="sound-setting"
            onClick={() => {
              setCoinSound(!sound)
              setSound(!sound)
            }}
          >
            Coin drop sound <span>{sound ? 'On' : 'Off'}</span>
          </button>
          {isNative() && (
            <button
              type="button"
              role="switch"
              aria-label="Coin and timer haptics"
              aria-checked={vibrate}
              className="sound-setting"
              onClick={() => {
                localStorage.setItem(hapticKey, vibrate ? 'off' : 'on')
                setVibrate(!vibrate)
                refreshAlerts()
              }}
            >
              Coin and timer haptics <span>{vibrate ? 'On' : 'Off'}</span>
            </button>
          )}
        </section>
        <section className="card">
          <h2>
            <Palette size={19} />
            Categories
          </h2>
          {w.data.categories
            .filter((c) => !c.deleted_at)
            .map((c) => (
              <div className="category-line" key={c.id}>
                <i className="color-dot" style={{ background: c.color }} />
                <span>{c.name}</span>
                <button
                  disabled={busy}
                  className="icon"
                  aria-label={'Delete category ' + c.name}
                  onClick={() =>
                    void act(() =>
                      w.save(
                        [
                          {
                            table: 'categories',
                            row: { ...c, deleted_at: new Date().toISOString() },
                          },
                        ],
                        'Category removed',
                        [{ table: 'categories', row: c }]
                      )
                    )
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          <form
            className="category-form"
            onSubmit={(e) => {
              e.preventDefault()
              void act(async () => {
                const row = categorySchema.parse({
                  id: crypto.randomUUID(),
                  user_id: w.owner,
                  name,
                  color,
                  updated_at: new Date().toISOString(),
                  deleted_at: null,
                })
                await w.save([{ table: 'categories', row }], 'Category added')
                setName('')
              })
            }}
          >
            <label>
              Category name
              <input
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Personal"
              />
            </label>
            <label>
              Color
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </label>
            <button disabled={busy} className="secondary">
              <Plus size={15} />
              Add
            </button>
          </form>
        </section>
        <section className="card">
          <h2>JSON backup</h2>
          <p>
            Back up tasks, categories, focus sessions, goals, milestones and
            check-ins, including pending edits and deleted records.
          </p>
          <div className="backup-actions">
            <button className="secondary" onClick={download}>
              <Download size={16} />
              Export JSON
            </button>
            <label className="file-button">
              <Upload size={16} />
              Import JSON
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  setRestore(null)
                  if (file)
                    void act(async () => {
                      setRestore(
                        restoreChanges(JSON.parse(await file.text()), w.owner)
                      )
                    })
                }}
              />
            </label>
          </div>
          {restore && (
            <div className="restore">
              <p>
                Restore {restore.length} records? Matching IDs will use the
                backup values. Other records stay in your planner.
              </p>
              <button
                className="primary"
                disabled={busy || !restore.length}
                onClick={() =>
                  void act(async () => {
                    await w.save(restore, 'Backup restored')
                    setRestore(null)
                  })
                }
              >
                Restore backup
              </button>
              <button onClick={() => setRestore(null)}>Cancel</button>
            </div>
          )}
        </section>
        <section className="card">
          <h2>Account</h2>
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                const { error } = await backend().auth.signOut({
                  scope: 'local',
                })
                if (error) throw error
              })
            }
          >
            <LogOut size={16} />
            Sign out on this device
          </button>
        </section>
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  )
}
