import { createHmac, timingSafeEqual } from 'node:crypto'
import { getListening, type Listening, type PlayedSong } from '@/lib/listening'
import { compareSongs, isSkipId, skipId, type Seen } from '@/lib/skips'
import { SPOTIFY_USER_ID } from '@/lib/widgets'

export interface WatchedListening extends Listening {
  /** What was playing, for the page to send back at its next check. */
  seen: string | null
}

/**
 * What is playing, plus the last song if it was skipped. Pages carry the last
 * song between checks, signed so that nobody can add songs of their own.
 */
export async function watchListening(token: string | null): Promise<{
  listening: WatchedListening
  skipped: PlayedSong | null
}> {
  const { observedAt, ...listening } = await getListening()
  const { now } = listening
  const last = token ? readSeen(token) : null

  const { seen, skippedAt } = compareSongs(last, now && {
    song: {
      id: now.id,
      title: now.title,
      artist: now.artist,
      album: now.album,
      cover: now.cover,
    },
    progress: now.progress,
    remainingMs: now.remainingMs,
    observedAt,
  }, Date.now())

  const skipped: PlayedSong | null = last && skippedAt !== null
    ? {
        ...last.song,
        art: last.song.cover,
        playedAt: new Date(skippedAt).toISOString(),
        length: null,
        skipped: true,
      }
    : null

  return {
    listening: {
      ...listening,
      recent: skipped ? [skipped, ...listening.recent] : listening.recent,
      seen: seen && signSeen(seen),
    },
    skipped,
  }
}

/** Saves a skipped song, unless this listen is already in the history. */
export async function saveSkip(song: PlayedSong): Promise<void> {
  const { db } = await import('@/lib/db')
  const playedAt = new Date(song.playedAt)

  const user = await db.user.upsert({
    where: { spotifyId: SPOTIFY_USER_ID },
    update: {},
    create: { spotifyId: SPOTIFY_USER_ID },
    select: { id: true },
  })

  // Several visitors can notice the same skip, a few seconds apart. Plays from
  // Spotify are timed to the minute, so they can look up to a minute early.
  const nearby = await db.recentTrack.findMany({
    where: {
      userId: user.id,
      spotifyTrackId: song.id,
      playedAt: { gte: new Date(playedAt.getTime() - 75_000) },
    },
    select: { id: true, playedAt: true },
  })
  const known = nearby.some(play =>
    !isSkipId(play.id) || playedAt.getTime() - play.playedAt.getTime() < 20_000)
  if (known) return

  await db.recentTrack.createMany({
    data: [{
      id: skipId(song.id, playedAt.getTime()),
      userId: user.id,
      spotifyTrackId: song.id,
      trackName: song.title,
      artists: JSON.stringify([song.artist]),
      albumName: song.album,
      albumArtUrl: song.cover,
      playedAt,
    }],
    skipDuplicates: true,
  })
}

function sign(data: string): Buffer | null {
  const secret = process.env.NEXTAUTH_SECRET
  return secret ? createHmac('sha256', secret).update(`seen-song:${data}`).digest() : null
}

function signSeen(seen: Seen): string | null {
  const data = Buffer.from(JSON.stringify(seen)).toString('base64url')
  const signature = sign(data)
  return signature && `${data}.${signature.toString('base64url')}`
}

function readSeen(token: string): Seen | null {
  const [data, signature] = token.split('.')
  if (!data || !signature) return null
  const expected = sign(data)
  const given = Buffer.from(signature, 'base64url')
  if (!expected || given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  return JSON.parse(Buffer.from(data, 'base64url').toString())
}
