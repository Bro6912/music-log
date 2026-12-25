'use client'

import { useState, useCallback } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { isSkipId } from '@/lib/skips'

interface HistoryClientProps {
  initialTracks: Array<{
    id: string
    userId: string
    spotifyTrackId: string
    trackName: string
    artists: string
    albumName: string
    albumArtUrl: string | null
    playedAt: Date
    createdAt: Date
  }>
  totalTracks: number
  pageSize: number
}

interface TrackWithArtists {
  id: string
  userId: string
  spotifyTrackId: string
  trackName: string
  artists: string[]
  albumName: string
  albumArtUrl: string | null
  playedAt: Date
  createdAt: Date
}

export function HistoryClient({ initialTracks, totalTracks, pageSize }: HistoryClientProps) {
  const [tracks, setTracks] = useState<TrackWithArtists[]>(initialTracks.map(t => ({
    ...t,
    artists: JSON.parse(t.artists),
  })))
  const [isLoading, setIsLoading] = useState(false)
  const [hasMore, setHasMore] = useState(tracks.length < totalTracks)
  const [offset, setOffset] = useState(tracks.length)

  const loadMore = useCallback(async () => {
    if (isLoading || !hasMore) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/history?offset=${offset}&limit=${pageSize}`)
      if (!response.ok) throw new Error('Failed to load more')

      const newTracks: Array<{
        id: string
        userId: string
        spotifyTrackId: string
        trackName: string
        artists: string
        albumName: string
        albumArtUrl: string | null
        playedAt: Date
        createdAt: Date
      }> = await response.json()
      if (newTracks.length === 0) {
        setHasMore(false)
      } else {
        setTracks(prev => [...prev, ...newTracks.map(t => ({
          ...t,
          artists: JSON.parse(t.artists),
        }))])
        setOffset(prev => prev + newTracks.length)
      }
    } catch (error) {
      console.error('Error loading more tracks:', error)
    } finally {
      setIsLoading(false)
    }
  }, [isLoading, hasMore, offset, pageSize])

  const formatDate = (date: Date | string) => {
    const d = new Date(date)
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="container py-8 md:py-12">
      <header className="mb-8">
        <h1 className="text-3xl md:text-4xl font-serif font-normal mb-2">History</h1>
        <p className="text-muted-foreground">
          Your last {totalTracks} played track{totalTracks !== 1 ? 's' : ''} · Showing {tracks.length}
        </p>
      </header>

      {tracks.length === 0 ? (
        <div className="card text-center py-16">
          <svg className="mx-auto mb-4 text-muted" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M11 5v6a2 2 0 0 0 2 2h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />
            <path d="M22 12h-4" />
          </svg>
          <h2 className="text-xl font-serif font-normal mb-2">No history yet</h2>
          <p className="text-muted-foreground">Start listening on Spotify to build your history.</p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border" role="list" aria-label="Recently played tracks">
            {tracks.map((track) => (
              <li key={track.id} className="py-4 first:pt-0 last:pb-0">
                <article className="flex flex-col md:flex-row gap-4 items-start md:items-center group">
                  {track.albumArtUrl ? (
                    <Link
                      href="#"
                      className="relative w-16 h-16 md:w-20 md:h-20 flex-shrink-0 rounded border border-border overflow-hidden"
                      aria-label={`View ${track.trackName} album`}
                    >
                      <Image
                        src={track.albumArtUrl}
                        alt=""
                        unoptimized
                        fill
                        className="object-cover transition-transform duration-200 group-hover:scale-105"
                        sizes="80px"
                      />
                    </Link>
                  ) : (
                    <div className="relative w-16 h-16 md:w-20 md:h-20 flex-shrink-0 rounded border border-border overflow-hidden">
                      <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                          <path d="M11 5v6a2 2 0 0 0 2 2h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />
                          <path d="M22 12h-4" />
                        </svg>
                      </div>
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4 mb-1">
                      <div className="min-w-0">
                        <h3 className="font-medium text-lg leading-tight truncate">{track.trackName}</h3>
                        <p className="text-muted-foreground text-sm truncate">{track.artists.join(', ')}</p>
                      </div>
                      <time className="text-xs text-muted-foreground whitespace-nowrap" dateTime={new Date(track.playedAt).toISOString()}>
                        {isSkipId(track.id) && 'Skipped · '}{formatDate(track.playedAt)}
                      </time>
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{track.albumName}</p>
                  </div>

                  <a
                    href={`https://open.spotify.com/track/${track.spotifyTrackId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost text-sm py-2 px-3 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity"
                    aria-label={`Open ${track.trackName} on Spotify`}
                  >
                    Open on Spotify
                  </a>
                </article>
              </li>
            ))}
          </ul>

          {hasMore && (
            <div className="mt-8 text-center">
              <button
                onClick={loadMore}
                disabled={isLoading}
                className="btn btn-secondary"
                aria-busy={isLoading}
              >
                {isLoading ? 'Loading...' : `Load more (${totalTracks - tracks.length} remaining)`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}