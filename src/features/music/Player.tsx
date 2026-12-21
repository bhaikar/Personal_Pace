import { useEffect, useState } from 'react'
import {
  ChevronRight,
  ExternalLink,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react'
import { Button, Card, ProgressBar } from '../../app/ui'
import {
  elapsed,
  musicTime,
  permitted,
  type Control,
  type Launcher,
  type Playback,
  type Track,
} from '../../lib/playback'
import './player.css'

export type PlayerModel = {
  data: Playback
  readAt: number
  pending: boolean
  message: string
  command: (action: Control, session: string) => void
  launch: (name: Launcher) => void
}

function Position({
  track,
  readAt,
  active,
}: {
  track: Track
  readAt: number
  active: boolean
}) {
  const [now, tick] = useState(readAt)
  useEffect(() => {
    if (
      !active ||
      !track.playing ||
      track.buffering ||
      !track.duration ||
      track.position === null
    )
      return
    const timer = setInterval(() => tick(performance.now()), 1000)
    return () => clearInterval(timer)
  }, [track, readAt, active])
  const value = elapsed(track, now - readAt)
  if (value === null) return null
  return (
    <div className="music-position">
      <ProgressBar ratio={value / track.duration} />
      <div>
        <small>{musicTime(value)}</small>
        <small>{musicTime(track.duration)}</small>
      </div>
    </div>
  )
}

function Transport({ track, model }: { track: Track; model: PlayerModel }) {
  const middle = track.playing ? 'pause' : 'play'
  const commands = [
    ['previous', 'Previous track', SkipBack],
    [middle, track.playing ? 'Pause' : 'Play', track.playing ? Pause : Play],
    ['next', 'Next track', SkipForward],
  ] as const
  const readOnly =
    !track.buffering && commands.every(([action]) => !permitted(track, action))
  return (
    <>
      <div className="music-transport">
        {commands.map(([action, label, Icon]) => (
          <Button
            key={action}
            className={action === middle ? 'music-main' : ''}
            disabled={model.pending || !permitted(track, action)}
            aria-label={label}
            onClick={() => model.command(action, track.session)}
          >
            <Icon
              size={action === middle ? 24 : 20}
              fill="currentColor"
              aria-hidden
            />
          </Button>
        ))}
      </div>
      {readOnly && (
        <small>Read only. This player hasn’t offered controls.</small>
      )}
    </>
  )
}

export function Player({
  model,
  open,
  active = true,
}: {
  active?: boolean
  model: PlayerModel
  open?: () => void
}) {
  const { track, launchers } = model.data
  const status = track?.buffering
    ? 'Buffering'
    : track?.playing
    ? 'Playing'
    : 'Paused'
  return (
    <Card className={'music-card ' + (open ? 'music-mini' : 'music-full')}>
      {open && (
        <Button className="widget-link music-link" onClick={open}>
          <Music2 size={18} />
          Now Playing
          <ChevronRight size={17} />
        </Button>
      )}
      {track ? (
        <>
          <div className="music-info">
            <div className="music-sleeve" style={{ borderColor: track.tint }}>
              {track.artwork ? (
                <img src={track.artwork} alt="" />
              ) : (
                <Music2 size={36} aria-hidden />
              )}
            </div>
            <div className="music-label">
              <small>
                {track.app} · {status}
              </small>
              <strong>{track.title || 'Untitled'}</strong>
              {track.artist && <span>{track.artist}</span>}
              {!open && track.album && track.album !== track.artist && (
                <small>{track.album}</small>
              )}
            </div>
          </div>
          <Position track={track} readAt={model.readAt} active={active} />
          <Transport model={model} track={track} />
          {!open && permitted(track, 'open') && (
            <Button
              disabled={model.pending}
              onClick={() => model.command('open', track.session)}
            >
              <ExternalLink size={16} />
              Open {track.app}
            </Button>
          )}
        </>
      ) : (
        <>
          <strong>Nothing playing</strong>
          <small>
            Start music in a player on this phone, then come back to Pace.
          </small>
          <div className="feed-actions">
            {launchers.map((name) => (
              <Button
                key={name}
                disabled={model.pending}
                onClick={() => model.launch(name)}
              >
                <ExternalLink size={16} />
                Open {name}
              </Button>
            ))}
          </div>
        </>
      )}
      {model.message && <small role="status">{model.message}</small>}
    </Card>
  )
}
