'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { getCoverColor } from '@/lib/cover-color'
import type { PlayedSong, PlayingSong } from '@/lib/listening'
import type { WatchedListening } from '@/lib/skip-log'
import { isSamePlay } from '@/lib/skips'

const REFRESH_MS = 10_000
// In a background tab the page only checks for skipped songs, so less often.
const HIDDEN_REFRESH_MS = 30_000

interface ListeningClientProps {
  initial: WatchedListening | null
  saved: PlayedSong[]
  listLength: number
  spotifyUrl: string
  lastfmUrl: string | null
}

const songUrl = (id: string) => `https://open.spotify.com/track/${id}`
// To the minute, because saved plays can have seconds and the widget's do not.
const playKey = (play: PlayedSong) => `${play.id}-${play.playedAt.slice(0, 16)}`

/** Adds new plays to the list, newest first, without repeats. */
function mergePlays(fresh: PlayedSong[], old: PlayedSong[], limit: number) {
  const plays = new Map<string, PlayedSong>()
  for (const play of [...fresh, ...old]) {
    const known = plays.get(playKey(play))
    if (!known || (known.skipped && !play.skipped)) plays.set(playKey(play), play)
  }
  const all = [...plays.values()]
  const msOf = (play: PlayedSong) => new Date(play.playedAt).getTime()
  return all
    // Spotify's own play replaces a skip noticed here.
    .filter(play => !play.skipped || !all.some(other =>
      !other.skipped && other.id === play.id && isSamePlay(msOf(play), msOf(other))))
    .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
    .slice(0, limit)
}

export function ListeningClient({ initial, saved, listLength, spotifyUrl, lastfmUrl }: ListeningClientProps) {
  const [listening, setListening] = useState(() => ({
    now: initial?.now ?? null,
    recent: mergePlays(initial?.recent ?? [], saved, listLength),
    at: Date.now(),
  }))
  const [failed, setFailed] = useState(initial === null)
  // Covers further down the list only load once they are previewed.
  const [previewed, setPreviewed] = useState<PlayedSong[]>([])
  const [previewKey, setPreviewKey] = useState<string | null>(null)
  // Null until the page is live, because the server's clock is not the visitor's.
  const [time, setTime] = useState<number | null>(null)

  const seen = useRef(initial?.seen ?? null)
  const checkedAt = useRef(0)

  const refresh = useCallback(async () => {
    checkedAt.current = Date.now()
    try {
      const response = await fetch('/api/listening', {
        method: 'POST',
        body: seen.current ?? '',
        cache: 'no-store',
      })
      if (!response.ok) throw new Error(`Status ${response.status}`)
      const data: WatchedListening = await response.json()
      seen.current = data.seen
      setListening(previous => ({
        now: data.now,
        recent: mergePlays(data.recent, previous.recent, listLength),
        at: Date.now(),
      }))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [listLength])

  // Look for the next song as soon as this one should be over.
  const endsAt = listening.now?.remainingMs != null ? listening.at + listening.now.remainingMs : null
  useEffect(() => {
    if (endsAt === null) return
    const wait = endsAt - Date.now() + 1500
    if (wait <= 0) return
    const timer = setTimeout(refresh, wait)
    return () => clearTimeout(timer)
  }, [endsAt, refresh])

  const showPreview = (play: PlayedSong) => {
    setPreviewKey(playKey(play))
    setPreviewed(songs => (songs.some(song => song.cover === play.cover) ? songs : [...songs, play]))
  }

  useEffect(() => {
    const refreshIfVisible = () => {
      if (!document.hidden) refresh()
    }
    const tick = () => setTime(Date.now())
    const start = setTimeout(tick)
    const clock = setInterval(tick, 1000)
    const poll = setInterval(() => {
      // The spare second allows for a timer that fires slightly early.
      if (!document.hidden || Date.now() - checkedAt.current > HIDDEN_REFRESH_MS - 1000) refresh()
    }, REFRESH_MS)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      clearTimeout(start)
      clearInterval(clock)
      clearInterval(poll)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [refresh])

  const { now, recent } = listening
  const preview = recent.find(play => playKey(play) === previewKey)
  const lastPlayed: PlayedSong | undefined = recent[0]
  const shown = preview ?? now ?? lastPlayed

  usePageColor(shown?.art ?? null)

  if (!shown) {
    return (
      <p className="listening" role="status">
        {failed
          ? 'Songs could not be loaded from Spotify. Trying again every 10 seconds.'
          : 'No songs yet. Play something on Spotify and it will show up here.'}
      </p>
    )
  }

  const covers = [...new Set([now, ...recent.slice(0, 10), ...previewed].map(song => song?.cover ?? song?.art).filter(src => !!src))] as string[]
  const played = preview ?? (now ? null : lastPlayed)
  const nowStatus = now?.paused ? 'Paused' : 'Playing now'
  const status = played ? `${played.skipped ? 'Skipped' : 'Played'} ${time ? timeAgo(played.playedAt, time) : 'recently'}` : nowStatus

  return (
    <div className="listening">
      <section className="song" aria-label={now ? nowStatus : 'Last played'}>
        <a
          className="cover"
          href={songUrl(shown.id)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${shown.title} on Spotify`}
        >
          {covers.map(src => (
            <Image
              key={src}
              src={src}
              alt=""
              width={640}
              height={640}
              unoptimized
              loading="eager"
              data-active={src === (shown.cover ?? shown.art)}
            />
          ))}
          <span className="cover-paused" data-active={!played && !!now?.paused} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="72" height="72" fill="currentColor">
              <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
            </svg>
            Paused
          </span>
        </a>
        <p className="song-status">{status}</p>
        <h1 className="song-title">{shown.title}</h1>
        <p className="song-artist">{shown.artist}</p>
        <p className="song-album">{shown.album}</p>
        {now && !preview && (
          <Progress song={now} elapsed={time ? Math.max(0, time - listening.at) : 0} />
        )}
      </section>

      <section aria-labelledby="plays-title">
        <h2 id="plays-title" className="plays-title">Recently played</h2>
        <ol className="plays" onPointerLeave={() => setPreviewKey(null)}>
          {recent.map(play => {
            const thumbnail = play.art ?? play.cover
            return (
              <li key={playKey(play)}>
                <a
                  className="play"
                  href={songUrl(play.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onPointerEnter={event => {
                    if (event.pointerType === 'mouse') showPreview(play)
                  }}
                  onFocus={event => {
                    if (event.currentTarget.matches(':focus-visible')) showPreview(play)
                  }}
                  onBlur={() => setPreviewKey(null)}
                >
                  {thumbnail
                    ? <Image src={thumbnail} alt="" width={64} height={64} unoptimized />
                    : <span className="play-blank" />}
                  <span className="play-text">
                    <span className="play-name block">{play.title}</span>
                    <span className="play-artist block">{play.artist}</span>
                  </span>
                  <span className="play-when">
                    <time className="block" dateTime={play.playedAt}>
                      {time && timeAgo(play.playedAt, time)}
                    </time>
                    {play.skipped ? 'Skipped' : play.length}
                  </span>
                </a>
              </li>
            )
          })}
        </ol>
        {failed && (
          <p className="song-status" role="status">
            New songs could not be loaded. Trying again every 10 seconds.
          </p>
        )}
        <p className="profiles">
          <a href={spotifyUrl} target="_blank" rel="noopener noreferrer">Spotify profile</a>
          {lastfmUrl && (
            <a href={lastfmUrl} target="_blank" rel="noopener noreferrer">Last.fm profile</a>
          )}
        </p>
      </section>
    </div>
  )
}

function Progress({ song, elapsed }: { song: PlayingSong; elapsed: number }) {
  const { progress, remainingMs } = song
  const total = remainingMs !== null && progress < 1 ? remainingMs / (1 - progress) : null
  const position = total ? Math.min(total, total * progress + elapsed) : null
  const fraction = total && position !== null ? position / total : progress

  return (
    <div className="progress">
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Song progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fraction * 100)}
      >
        <div key={song.id} className="progress-fill" style={{ transform: `scaleX(${fraction})` }} />
      </div>
      {total && position !== null && (
        <div className="progress-times">
          <span>{minutes(position)}</span>
          <span>{minutes(total)}</span>
        </div>
      )}
    </div>
  )
}

/** Colours the page after the cover, and puts it back when leaving. */
function usePageColor(art: string | null) {
  const hueRef = useRef(30)

  useEffect(() => {
    if (!art) return
    let current = true
    getCoverColor(art).then(({ hue, tint }) => {
      if (!current) return
      // Take the short way round the colour wheel.
      const turn = ((hue - hueRef.current + 540) % 360 + 360) % 360 - 180
      hueRef.current += turn
      const { style } = document.documentElement
      style.setProperty('--hue', String(hueRef.current))
      style.setProperty('--tint', String(tint))
    }).catch(() => {
      // The cover could not be read: keep the current colour.
    })
    return () => { current = false }
  }, [art])

  useEffect(() => () => {
    const { style } = document.documentElement
    style.removeProperty('--hue')
    style.removeProperty('--tint')
  }, [])
}

function minutes(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function timeAgo(date: string, now: number) {
  const mins = Math.floor((now - new Date(date).getTime()) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}
