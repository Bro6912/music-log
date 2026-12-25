import { isSkipId } from '@/lib/skips'
import { fetchRecentWidget, SPOTIFY_USER_ID, type WidgetTrack } from '@/lib/widgets'

export interface Song {
  id: string
  title: string
  artist: string
  album: string
  /** Small cover from the widget, as a data URL. */
  art: string | null
  /** Large cover. */
  cover: string | null
}

export interface PlayedSong extends Song {
  playedAt: string
  length: string | null
  /** Skipped before the end. */
  skipped?: boolean
}

export interface PlayingSong extends Song {
  progress: number
  remainingMs: number | null
  paused: boolean
}

export interface Listening {
  now: PlayingSong | null
  recent: PlayedSong[]
}

/** Songs in the public list. */
export const LIST_LENGTH = 50

const FRESH_MS = 5_000
let latest: { at: number; data: Promise<Listening> } | null = null

/** What is playing and what was played. Visitors share one widget request. */
export async function getListening(): Promise<Listening & { observedAt: number }> {
  if (!latest || Date.now() - latest.at > FRESH_MS) {
    const entry = { at: Date.now(), data: loadListening() }
    entry.data.then(
      () => { entry.at = Date.now() },
      () => { if (latest === entry) latest = null },
    )
    latest = entry
  }

  const entry = latest
  const { now, recent } = await entry.data
  const observedAt = entry.at
  if (!now || now.remainingMs === null || now.progress >= 1) return { now, recent, observedAt }

  // Move the progress on by however long this answer has been kept.
  const total = now.remainingMs / (1 - now.progress)
  const remainingMs = Math.max(0, now.remainingMs - (Date.now() - entry.at))
  return { now: { ...now, remainingMs, progress: 1 - remainingMs / total }, recent, observedAt }
}

async function loadListening(): Promise<Listening> {
  const { now, plays } = await fetchRecentWidget()

  const toSong = songMaker()

  const [nowSong, recent] = await Promise.all([
    now
      ? toSong(now).then(song => ({
          ...song,
          progress: now.progress,
          remainingMs: now.remainingMs,
          paused: now.paused,
        }))
      : null,
    Promise.all(plays.map(async play => ({
      ...(await toSong(play)),
      playedAt: play.playedAt.toISOString(),
      length: play.length,
    }))),
  ])
  return { now: nowSong, recent }
}

/** The latest plays from the saved history, newest first. */
export async function getSavedSongs(): Promise<PlayedSong[]> {
  const { db } = await import('@/lib/db')
  const tracks = await db.recentTrack.findMany({
    where: { user: { spotifyId: SPOTIFY_USER_ID } },
    orderBy: { playedAt: 'desc' },
    take: LIST_LENGTH,
  })

  const toSong = songMaker()
  return Promise.all(tracks.map(async track => ({
    ...(await toSong({ ...track, artists: JSON.parse(track.artists) })),
    playedAt: track.playedAt.toISOString(),
    length: null,
    skipped: isSkipId(track.id),
  })))
}

function songMaker() {
  // Songs from one album share a cover, so look each album up once.
  const covers = new Map<string, Promise<string | null>>()

  return async (track: WidgetTrack): Promise<Song> => {
    const art = track.albumArtUrl
    const album = `${track.artists[0]}\n${track.albumName}`
    // Plays logged through the Spotify API already have a large cover.
    if (!art?.startsWith('https:') && !covers.has(album)) {
      covers.set(album, findCover(track.spotifyTrackId))
    }
    return {
      id: track.spotifyTrackId,
      title: track.trackName,
      artist: track.artists.join(', '),
      album: track.albumName,
      art,
      cover: art?.startsWith('https:') ? art : await covers.get(album)!,
    }
  }
}

const knownCovers = new Map<string, string>()

/** The widget's covers are only 64px. Spotify's public embed has bigger ones. */
async function findCover(trackId: string): Promise<string | null> {
  const known = knownCovers.get(trackId)
  if (known) return known

  try {
    const response = await fetch(
      `https://open.spotify.com/oembed?url=https://open.spotify.com/track/${trackId}`,
      { cache: 'no-store', signal: AbortSignal.timeout(4_000) },
    )
    if (!response.ok) return null
    const { thumbnail_url: thumbnail } = await response.json()
    // The same image exists at 640px under this prefix.
    const hash = String(thumbnail).match(/\/ab67616d00001e02([\da-f]+)$/)?.[1]
    if (!hash) return null

    const cover = `https://i.scdn.co/image/ab67616d0000b273${hash}`
    if (knownCovers.size >= 500) knownCovers.clear()
    knownCovers.set(trackId, cover)
    return cover
  } catch {
    return null
  }
}
