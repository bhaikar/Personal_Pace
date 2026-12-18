import { Button, Panel, SegmentedControl } from '../app/ui'
import { build, channels, selectChannel, toggleImmediate, useUpdates } from './device'

export function UpdatesPanel() {
  const s = useUpdates()
  return (
    <Panel caption="Updates" className="tool-stack">
      <small>
        Bundle {build.version}{build.sequence && '+' + build.sequence}
        {' · '}{build.channel} · Android {s.code || '…'}
      </small>
      <small>Built {new Date(build.built).toLocaleString()}</small>
      <SegmentedControl label="Update channel" options={channels}
        value={s.channel} onChange={selectChannel} />
      <small>Last check · {s.last ? new Date(s.last).toLocaleString() : 'Never'}</small>
      <Button role="switch" aria-checked={s.immediate} onClick={toggleImmediate}>
        Apply updates immediately [{s.immediate ? 'on' : 'off'}]
      </Button>
      <small>By default, updates apply on the next safe cold start.</small>
      <Button disabled>Check now</Button>
      <Button disabled>Reset to the built-in version</Button>
      <small role="status">{s.message}</small>
      {s.incompatible && (
        <a href="https://github.com/bhaikar/Personal_Pace/blob/main/download.md"
          target="_blank" rel="noreferrer">Update the app (APK) to get the latest</a>
      )}
    </Panel>
  )
}
