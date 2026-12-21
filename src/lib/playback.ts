import { z } from 'zod'

export const controls = ['previous', 'play', 'pause', 'next', 'open'] as const
export type Control = (typeof controls)[number]

// Only bounded, native-generated JPEGs are accepted. Never fetch a player's URL.
const trackSchema = z.object({
  session: z.string().uuid(),
  app: z.string().min(1).max(128),
  title: z.string().max(320),
  artist: z.string().max(320),
  album: z.string().max(320),
  artwork: z
    .string()
    .max(240000)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/)
    .optional(),
  tint: z
    .string()
    .regex(/^#[\da-f]{6}$/i)
    .optional(),
  playing: z.boolean(),
  buffering: z.boolean(),
  duration: z.number().nonnegative(),
  position: z.number().nonnegative().nullable(),
  speed: z.number().min(0).max(16),
  actions: z.array(z.enum(controls)).max(5),
})

export const playbackSchema = z
  .object({
    access: z.boolean(),
    track: trackSchema.nullable(),
    launchers: z.array(z.enum(['Spotify', 'YouTube Music'])).max(2),
  })
  .refine((s) => s.access || (!s.track && !s.launchers.length))

export type Playback = z.infer<typeof playbackSchema>
export type Track = z.infer<typeof trackSchema>
export type Launcher = Playback['launchers'][number]

export function permitted(track: Track, action: Control) {
  if (!track.actions.includes(action)) return false
  if (action === 'open') return true
  if (track.buffering) return false
  if (action === 'play') return !track.playing
  if (action === 'pause') return track.playing
  return true
}

export function nextRead(visible: boolean, playing: boolean) {
  if (!visible) return null
  return playing ? 5000 : 15000
}

export function elapsed(track: Track, sinceReadMs: number) {
  if (track.position === null || !track.duration) return null
  const advance =
    track.playing && !track.buffering
      ? Math.max(0, sinceReadMs) * track.speed
      : 0
  return Math.min(track.duration, track.position + advance)
}

export function musicTime(ms: number) {
  const s = Math.floor(ms / 1000)
  const minutes = Math.floor(s / 60)
  const hours = Math.floor(minutes / 60)
  const pad = (v: number) => String(v).padStart(2, '0')
  return (hours ? hours + ':' + pad(minutes % 60) : minutes) + ':' + pad(s % 60)
}
