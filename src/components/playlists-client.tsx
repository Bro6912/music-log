'use client'

import { useState } from 'react'
import Image from 'next/image'

interface PlaylistConfigData {
  id: string
  userId: string
  spotifyPlaylistId: string
  playlistName: string
  isVisible: boolean
  coverArtUrl: string | null
  trackCount: number
  description: string | null
  createdAt: Date
  updatedAt: Date
}

interface PlaylistsClientProps {
  initialPlaylists: PlaylistConfigData[]
}

export function PlaylistsClient({ initialPlaylists }: PlaylistsClientProps) {
  const [playlists, setPlaylists] = useState<PlaylistConfigData[]>(initialPlaylists)
  const [updating, setUpdating] = useState<string | null>(null)

  const toggleVisibility = async (playlistId: string, currentVisibility: boolean) => {
    setUpdating(playlistId)
    try {
      const response = await fetch(`/api/playlists/${playlistId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isVisible: !currentVisibility }),
      })
      if (!response.ok) throw new Error('Failed to update')

      setPlaylists(prev =>
        prev.map(p =>
          p.id === playlistId ? { ...p, isVisible: !currentVisibility } : p
        )
      )
    } catch (error) {
      console.error('Error toggling visibility:', error)
    } finally {
      setUpdating(null)
    }
  }

  const visiblePlaylists = playlists.filter(p => p.isVisible)
  const hiddenPlaylists = playlists.filter(p => !p.isVisible)

  return (
    <div className="container py-8 md:py-12">
      <header className="mb-8">
        <h1 className="text-3xl md:text-4xl font-serif font-normal mb-2">Playlists</h1>
        <p className="text-muted-foreground">
          {visiblePlaylists.length} visible of {playlists.length} total
        </p>
      </header>

      {playlists.length === 0 ? (
        <div className="card text-center py-16">
          <svg className="mx-auto mb-4 text-muted" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M3 3l18 18M19 7l-5 5M7 19l5-5M7 7h10v10" />
          </svg>
          <h2 className="text-xl font-serif font-normal mb-2">No playlists found</h2>
          <p className="text-muted-foreground mb-6">
            Connect your Spotify account and run a sync to load your playlists.
          </p>
          <a href="/admin" className="btn btn-primary">
            Go to Admin
          </a>
        </div>
      ) : (
        <>
          {visiblePlaylists.length > 0 && (
            <section aria-label="Visible playlists" className="mb-12">
              <h2 className="text-lg font-medium mb-4 text-foreground">
                Visible Playlists ({visiblePlaylists.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visiblePlaylists.map(playlist => (
                  <PlaylistCard
                    key={playlist.id}
                    playlist={playlist}
                    onToggle={() => toggleVisibility(playlist.id, playlist.isVisible)}
                    isUpdating={updating === playlist.id}
                  />
                ))}
              </div>
            </section>
          )}

          {hiddenPlaylists.length > 0 && (
            <section aria-label="Hidden playlists">
              <h2 className="text-lg font-medium mb-4 text-muted-foreground">
                Hidden Playlists ({hiddenPlaylists.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {hiddenPlaylists.map(playlist => (
                  <PlaylistCard
                    key={playlist.id}
                    playlist={playlist}
                    onToggle={() => toggleVisibility(playlist.id, playlist.isVisible)}
                    isUpdating={updating === playlist.id}
                    isHidden
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}

interface PlaylistCardProps {
  playlist: PlaylistConfigData
  onToggle: () => void
  isUpdating: boolean
  isHidden?: boolean
}

function PlaylistCard({ playlist, onToggle, isUpdating, isHidden }: PlaylistCardProps) {
  return (
    <article
      className={`card flex flex-col transition-opacity duration-200 ${isHidden ? 'opacity-50' : ''}`}
      style={{ opacity: isHidden ? 0.6 : 1 }}
    >
      <div className="relative aspect-square mb-4 overflow-hidden rounded border border-border">
        {playlist.coverArtUrl ? (
          <Image
            src={playlist.coverArtUrl}
            alt=""
            fill
            className="object-cover"
            sizes="256px"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M3 3l18 18M19 7l-5 5M7 19l5-5M7 7h10v10" />
            </svg>
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col min-h-0">
        <h3 className="font-medium text-lg leading-tight mb-1 truncate">{playlist.playlistName}</h3>
        {playlist.description && (
          <p className="text-sm text-muted-foreground mb-2 line-clamp-2">{playlist.description}</p>
        )}
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-4">
          <span>{playlist.trackCount} tracks</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-4 border-t border-border mt-auto">
        <a
          href={`https://open.spotify.com/playlist/${playlist.spotifyPlaylistId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-ghost text-sm flex-1"
          aria-label={`Open ${playlist.playlistName} on Spotify`}
        >
          Open on Spotify
        </a>
        <button
          onClick={onToggle}
          disabled={isUpdating}
          className={`btn btn-secondary text-sm whitespace-nowrap ${isHidden ? '' : 'bg-accent border-accent text-white hover:bg-accent-hover hover:border-accent-hover'}`}
          aria-pressed={!isHidden}
          aria-label={isHidden ? `Show ${playlist.playlistName}` : `Hide ${playlist.playlistName}`}
        >
          {isUpdating ? '...' : isHidden ? 'Show' : 'Hide'}
        </button>
      </div>
    </article>
  )
}