import { isSkipId, isSamePlay } from '@/lib/skips'

/**
 * The music log is fed by a public widget, so it needs no Spotify login. Its
 * SVG carries the current track and its progress, plus the track ID and play
 * time of each recent play. The home page shows these and the log saves them.
 */
export const SPOTIFY_USER_ID = process.env.SPOTIFY_USER_ID?.trim() ?? ''
export const SPOTIFY_PROFILE_URL = `https://open.spotify.com/user/${encodeURIComponent(SPOTIFY_USER_ID)}`

const lastfmUser = process.env.LASTFM_USER?.trim()
export const LASTFM_PROFILE_URL = lastfmUser
  ? `https://www.last.fm/user/${encodeURIComponent(lastfmUser)}`
  : null

// The widget never returns more than 10 tracks, whatever count is asked for.
const RECENT_WIDGET = `https://spotify-recently-played.jeffreyca.workers.dev/svg?user=${encodeURIComponent(SPOTIFY_USER_ID)}&count=10&width=500&duration=1&album=1&footer=wave`

export interface WidgetTrack {
  spotifyTrackId: string
  trackName: string
  artists: string[]
  albumName: string
  albumArtUrl: string | null
}

export interface WidgetPlay extends WidgetTrack {
  /** Accurate to the minute, which is all the widget gives. */
  playedAt: Date
  /** Track length as shown, such as "3:22". */
  length: string | null
}

export interface WidgetNowPlaying extends WidgetTrack {
  /** How much of the track has played, from 0 to 1. */
  progress: number
  /** Time left. Null when the widget does not say, as when paused. */
  remainingMs: number | null
  paused: boolean
}

export interface WidgetData {
  now: WidgetNowPlaying | null
  plays: WidgetPlay[]
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
}

function decodeXml(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, code: string) => {
    if (/^#x/i.test(code)) return String.fromCodePoint(parseInt(code.slice(2), 16))
    if (code.startsWith('#')) return String.fromCodePoint(Number(code.slice(1)))
    return ENTITIES[code] ?? match
  })
}

/** Reads the current track and finished plays out of the SVG. */
export function parseRecentWidget(svg: string): WidgetData {
  const plays: WidgetPlay[] = []
  let now: WidgetNowPlaying | null = null

  // Every row starts with its album cover's clip path.
  for (const row of svg.split(/<clipPath id="[^"]*-clip\d+">/).slice(1)) {
    const info = row.match(/<title>([^<]*)\nby ([^<]*)\nfrom ([^<]*)<\/title>/)
    const trackId = row.match(/open\.spotify\.com\/track\/(\w+)/)
    if (!info || !trackId) continue

    const track: WidgetTrack = {
      spotifyTrackId: trackId[1],
      trackName: decodeXml(info[1]),
      artists: [decodeXml(info[2])],
      albumName: decodeXml(info[3]),
      albumArtUrl: row.match(/<image [^>]*href="(data:image\/[^"]+)"/)?.[1] ?? null,
    }

    // A finished play has a play time. The song playing right now does not,
    // so it is only logged once it is done.
    const played = row.match(/<title>Played (\w+ \d+, \d+) at (\d+:\d+) UTC<\/title>/)
    if (played) {
      const playedAt = new Date(`${played[1]} ${played[2]} UTC`)
      if (Number.isNaN(playedAt.getTime())) continue
      const length = row.match(/>(\d+:\d+(?::\d+)?) · [^<]*<\/text>/)?.[1] ?? null
      plays.push({ ...track, playedAt, length })
    } else if (!now && row.includes('>Listening now<')) {
      // The progress bar starts at the current position and animates to the end.
      // While the song is paused it has a position but no animation.
      const bar = svg.match(/-pf\{[^}]*scaleX\(([\d.]+)\)(?:;animation:\S+ (\d+)ms)?/)
      now = {
        ...track,
        progress: bar ? Math.min(Number(bar[1]), 1) : 0,
        remainingMs: bar?.[2] ? Number(bar[2]) : null,
        paused: !!bar && !bar[2] && Number(bar[1]) < 1,
      }
    }
  }

  return { now, plays }
}

export async function fetchRecentWidget(): Promise<WidgetData> {
  if (!SPOTIFY_USER_ID) throw new Error('SPOTIFY_USER_ID is not set')

  // The widget is cached for up to two minutes. A new URL gets a fresh copy.
  const response = await fetch(`${RECENT_WIDGET}&t=${Date.now()}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    throw new Error(`Recently played widget returned ${response.status}`)
  }

  const data = parseRecentWidget(await response.text())
  // Nothing at all means the layout changed: fail loudly, not silently.
  if (!data.now && data.plays.length === 0) {
    throw new Error('Could not read any tracks from the recently played widget')
  }
  return data
}

/** Saves new plays to the history and returns how many were added. */
export async function syncWidgetPlays(): Promise<number> {
  const { plays } = await fetchRecentWidget()
  if (plays.length === 0) return 0

  // Loaded here so the home page still works without a database.
  const { db } = await import('@/lib/db')

  const user = await db.user.upsert({
    where: { spotifyId: SPOTIFY_USER_ID },
    update: {},
    create: { spotifyId: SPOTIFY_USER_ID },
    select: { id: true },
  })

  // Plays logged earlier through the Spotify API have seconds in their time,
  // so compare by minute to avoid logging the same play twice.
  const minuteKey = (trackId: string, date: Date) =>
    `${trackId}-${Math.floor(date.getTime() / 60_000)}`

  const oldest = Math.min(...plays.map(play => play.playedAt.getTime()))
  const existing = await db.recentTrack.findMany({
    where: { userId: user.id, playedAt: { gte: new Date(oldest - 60_000) } },
    select: { id: true, spotifyTrackId: true, playedAt: true },
  })

  // Spotify counts some songs that looked skipped. Its own play replaces ours.
  const replaced = existing.filter(track => isSkipId(track.id) && plays.some(play =>
    play.spotifyTrackId === track.spotifyTrackId
    && isSamePlay(track.playedAt.getTime(), play.playedAt.getTime())))
  if (replaced.length > 0) {
    await db.recentTrack.deleteMany({ where: { id: { in: replaced.map(track => track.id) } } })
  }

  const logged = new Set(existing.filter(t => !isSkipId(t.id)).map(t => minuteKey(t.spotifyTrackId, t.playedAt)))

  const { count } = await db.recentTrack.createMany({
    data: plays
      .map(play => ({
        spotifyTrackId: play.spotifyTrackId,
        trackName: play.trackName,
        albumName: play.albumName,
        albumArtUrl: play.albumArtUrl,
        playedAt: play.playedAt,
        // A fixed ID per play keeps two syncs at the same moment from
        // both adding it.
        id: `widget-${minuteKey(play.spotifyTrackId, play.playedAt)}`,
        userId: user.id,
        artists: JSON.stringify(play.artists),
      }))
      .filter(play => !logged.has(minuteKey(play.spotifyTrackId, play.playedAt))),
    skipDuplicates: true,
  })

  return count
}
