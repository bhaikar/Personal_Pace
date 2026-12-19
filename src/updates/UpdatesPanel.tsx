import { useState } from 'react'
import { Button, Panel, SegmentedControl, Toast } from '../app/ui'
import { check, activate } from './runtime'
import { build, channels, selectChannel, toggleImmediate, useUpdates } from './device'

export function UpdateNotice() {
  const s = useUpdates()
  const [hidden, hide] = useState(0)
  if (!s.available || !s.immediate || s.busy || (hidden && hidden === s.last)) return null
  return <Toast>
    <button onClick={() => void activate(false)}>
      {s.message.startsWith('Finish timers') ? s.message : 'Update ready, tap to restart'}
    </button>
    <button aria-label="Dismiss update notice" onClick={() => hide(s.last)}>×</button>
  </Toast>
}

export function UpdatesPanel() {
  const s = useUpdates()
  return (
    <Panel caption="Updates" className="tool-stack">
      <small>
        Bundle {build.version}{build.sequence && '+' + build.sequence}
        {' · '}{build.channel} · Android versionCode {s.code || '…'}
      </small>
      <small>Bundle built {new Date(build.built).toLocaleString()}</small>
      <SegmentedControl label="Update channel" options={channels}
        value={s.channel} onChange={selectChannel} />
      <small>Last check · {s.last ? new Date(s.last).toLocaleString() : 'Never'}</small>
      <Button role="switch" aria-checked={s.immediate} onClick={toggleImmediate}>
        Apply updates immediately [{s.immediate ? 'on' : 'off'}]
      </Button>
      <small>By default, updates apply on the next safe cold start.</small>
      <Button disabled={s.busy || !s.enabled} onClick={() => void check(true)}>Check now</Button>
      {s.available && <Button disabled={s.busy} onClick={() => void activate(false)}>Restart to update</Button>}
      <Button disabled={s.busy || build.channel === 'builtin'}
        onClick={() => { if (confirm('Restart Pace with the built-in version?')) void activate(true) }}>
        Reset to the built-in version
      </Button>
      <small role="status">{s.message}</small>
      {s.incompatible && (
        <a href="https://github.com/bhaikar/Personal_Pace/blob/main/download.md"
          target="_blank" rel="noreferrer">Update the app (APK) to get the latest</a>
      )}
    </Panel>
  )
}
