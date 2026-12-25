import { db } from '@/lib/db'
import { encrypt, decrypt } from '@/lib/crypto'

const SPOTIFY_API_BASE = 'https://api.spotify.com/v1'
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token'

export interface SpotifyTokenResponse {
  access_token: string
  token_type: 'Bearer'
  expires_in: number
  refresh_token?: string
  scope: string
}

export interface SpotifyImage {
  url: string
  height: number
  width: number
}

export interface PlaylistsResponse {
  items: SpotifyPlaylist[]
  next: string | null
  limit: number
  offset: number
  total: number
  href: string
}

export interface SpotifyPlaylist {
  id: string
  name: string
  description: string
  images: SpotifyImage[]
  tracks: { total: number }
  external_urls: { spotify: string }
  owner: { id: string; display_name: string }
  public: boolean
  collaborative: boolean
}

export async function getValidAccessToken(userId: string): Promise<string> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { accessToken: true, refreshToken: true, tokenExpiresAt: true }
  })

  if (!user?.accessToken || !user?.refreshToken) {
    throw new Error('No Spotify tokens found')
  }

  const now = new Date()
  const expiresAt = user.tokenExpiresAt ? new Date(user.tokenExpiresAt) : new Date(0)

  // If token expires in less than 5 minutes, refresh it
  if (expiresAt.getTime() - now.getTime() < 5 * 60 * 1000) {
    return await refreshAccessToken(userId)
  }

  return await decrypt(user.accessToken)
}

async function refreshAccessToken(userId: string): Promise<string> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { refreshToken: true }
  })

  if (!user?.refreshToken) {
    throw new Error('No refresh token found')
  }

  const refreshToken = await decrypt(user.refreshToken)

  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: process.env.SPOTIFY_CLIENT_ID!,
    client_secret: process.env.SPOTIFY_CLIENT_SECRET!,
  })

  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Failed to refresh token: ${error}`)
  }

  const data: SpotifyTokenResponse = await response.json()

  const encryptedAccessToken = await encrypt(data.access_token)
  const encryptedRefreshToken = data.refresh_token
    ? await encrypt(data.refresh_token)
    : null
  const expiresAt = new Date(Date.now() + data.expires_in * 1000)

  await db.user.update({
    where: { id: userId },
    data: {
      accessToken: encryptedAccessToken,
      refreshToken: encryptedRefreshToken,
      tokenExpiresAt: expiresAt,
    },
  })

  return data.access_token
}

async function spotifyFetch<T>(
  userId: string,
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const accessToken = await getValidAccessToken(userId)

  const response = await fetch(`${SPOTIFY_API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (response.status === 204) {
    return null as T
  }

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Spotify API error: ${response.status} - ${error}`)
  }

  return response.json()
}

export async function getUserPlaylists(userId: string, limit = 50): Promise<PlaylistsResponse> {
  return spotifyFetch<PlaylistsResponse>(userId, `/me/playlists?limit=${limit}`)
}

export async function syncUserPlaylists(userId: string): Promise<number> {
  const response = await getUserPlaylists(userId, 50)
  let synced = 0

  for (const playlist of response.items) {
    const existing = await db.playlistConfig.findUnique({
      where: { spotifyPlaylistId: playlist.id },
    })

    if (existing) {
      await db.playlistConfig.update({
        where: { id: existing.id },
        data: {
          playlistName: playlist.name,
          coverArtUrl: playlist.images[0]?.url || null,
          trackCount: playlist.tracks.total,
          description: playlist.description,
        },
      })
    } else {
      await db.playlistConfig.create({
        data: {
          userId,
          spotifyPlaylistId: playlist.id,
          playlistName: playlist.name,
          isVisible: playlist.public,
          coverArtUrl: playlist.images[0]?.url || null,
          trackCount: playlist.tracks.total,
          description: playlist.description,
        },
      })
      synced++
    }
  }

  return synced
}