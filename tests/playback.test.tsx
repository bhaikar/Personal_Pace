import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Player, type PlayerModel } from '../src/features/music/Player'
import {
  elapsed,
  musicTime,
  nextRead,
  permitted,
  playbackSchema,
  type Track,
} from '../src/lib/playback'

const track: Track = {
  session: crypto.randomUUID(),
  app: 'Music',
  title: 'First light',
  artist: 'Test',
  album: 'Sunrise',
  playing: true,
  buffering: false,
  position: 30000,
  duration: 195000,
  speed: 1.5,
  actions: ['pause', 'open'],
}
const model: PlayerModel = {
  readAt: 0,
  pending: false,
  message: '',
  command: () => {},
  launch: () => {},
  data: { access: true, track, launchers: [] },
}
describe('Android playback', () => {
  it('stops reading when hidden and adapts while playing', () => {
    expect(nextRead(false, true)).toBeNull()
    expect(nextRead(false, false)).toBeNull()
    expect(nextRead(true, true)).toBe(5000)
    expect(nextRead(true, false)).toBe(15000)
  })
  it('uses only actions the session advertises', () => {
    expect(permitted(track, 'pause')).toBe(true)
    expect(permitted(track, 'next')).toBe(false)
    expect(permitted({ ...track, playing: false }, 'pause')).toBe(false)
    expect(permitted({ ...track, buffering: true }, 'pause')).toBe(false)
    expect(
      permitted({ ...track, playing: false, actions: ['play'] }, 'play')
    ).toBe(true)
  })
  it('handles speed, pause, unknown positions and live streams', () => {
    expect(elapsed(track, 2000)).toBe(33000)
    expect(elapsed(track, 900000)).toBe(195000)
    expect(elapsed({ ...track, playing: false }, 2000)).toBe(30000)
    expect(elapsed({ ...track, position: null }, 2000)).toBeNull()
    expect(elapsed({ ...track, duration: 0 }, 2000)).toBeNull()
    expect(musicTime(3612000)).toBe('1:00:12')
  })
  it('rejects remote artwork, unauthorized snapshots and unrecognized commands', () => {
    expect(playbackSchema.safeParse(model.data).success).toBe(true)
    for (const extra of [
      { artwork: 'https://example.org/cover' },
      { actions: ['delete'] },
      { position: -1 },
    ]) {
      expect(
        playbackSchema.safeParse({
          ...model.data,
          track: { ...track, ...extra },
        }).success
      ).toBe(false)
    }
    expect(
      playbackSchema.safeParse({ ...model.data, access: false }).success
    ).toBe(false)
  })
  it('renders compact and expanded controls, restricted actions and empty states', () => {
    const compact = renderToStaticMarkup(
      <Player model={model} open={() => {}} />
    )
    expect(compact).toContain('Now Playing')
    expect(compact).toContain('First light')
    expect(compact).toContain('0:30')
    expect(compact).toContain('3:15')
    const expanded = renderToStaticMarkup(
      <Player
        model={{
          ...model,
          data: { ...model.data, track: { ...track, actions: ['open'] } },
        }}
      />
    )
    expect(expanded).toContain('Read only')
    expect(expanded).toContain('Open Music')
    expect(
      renderToStaticMarkup(
        <Player
          model={{
            ...model,
            data: { access: true, track: null, launchers: [] },
          }}
        />
      )
    ).toContain('Nothing playing')
  })
})
