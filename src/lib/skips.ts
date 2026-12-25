/**
 * Spotify leaves most skipped songs out of its recently played list, so the
 * site works them out itself: it compares what is playing now with what was
 * playing at the last check. This file has no server code, so pages can use it.
 */
export interface SeenSong {
  id: string
  title: string
  artist: string
  album: string
  cover: string | null
}

/** The song that was playing at the last check. */
export interface Seen {
  song: SeenSong
  /** How much had played, from 0 to 1. */
  progress: number
  /** Song length. Null when the widget has not said. */
  totalMs: number | null
  /** When it was last playing. */
  at: number
  /** When the widget gave this answer. */
  observedAt: number
  /** The song before this one, to recognise an answer that is out of date. */
  before: { id: string; progress: number; endedAt: number } | null
}

export interface Current {
  song: SeenSong
  progress: number
  remainingMs: number | null
  observedAt: number
}

const SKIP_ID = 'skip-'
// The widget can be this far behind, so a song this close to its end counts as finished.
const MARGIN_MS = 15_000
const OUT_OF_DATE_MS = 30_000

export const isSkipId = (id: string) => id.startsWith(SKIP_ID)
export const skipId = (songId: string, endedAt: number) =>
  `${SKIP_ID}${songId}-${Math.floor(endedAt / 60_000)}`

/** Whether Spotify's own play, timed to the minute, is this same listen. */
export function isSamePlay(skippedAt: number, playedAt: number) {
  return skippedAt >= playedAt - 15_000 && skippedAt <= playedAt + 75_000
}

/** Works out what to remember next, and when the last song was skipped, if it was. */
export function compareSongs(
  last: Seen | null,
  current: Current | null,
  at: number,
): { seen: Seen | null; skippedAt: number | null } {
  if (!current || (last && current.observedAt < last.observedAt)) {
    return { seen: last, skippedAt: null }
  }

  const { song, progress, remainingMs, observedAt } = current
  const sameSong = last?.song.id === song.id
  const totalMs = remainingMs !== null && progress < 1
    ? remainingMs / (1 - progress)
    : sameSong ? last.totalMs : null
  const seen: Seen = { song, progress, totalMs, at, observedAt, before: null }

  if (!last) return { seen, skippedAt: null }
  if (sameSong) return { seen: { ...seen, before: last.before }, skippedAt: null }

  // The widget sometimes goes back to the song before for a few seconds.
  const { before } = last
  if (before?.id === song.id && at - before.endedAt < OUT_OF_DATE_MS && progress >= before.progress - 0.01) {
    return { seen: last, skippedAt: null }
  }

  // The last song ended when this one began.
  const began = remainingMs !== null && totalMs !== null ? at - progress * totalMs : at
  const endedAt = Math.min(at, Math.max(last.at, began))
  const skipped = last.totalMs !== null
    ? last.at + (1 - last.progress) * last.totalMs > endedAt + MARGIN_MS
    : last.progress < 0.9 && endedAt - last.at < 20_000

  return {
    seen: { ...seen, before: { id: last.song.id, progress: last.progress, endedAt } },
    skippedAt: skipped ? endedAt : null,
  }
}
