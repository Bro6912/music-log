import { db } from '@/lib/db'
import { syncUserPlaylists } from '@/lib/spotify'
import { syncWidgetPlays } from '@/lib/widgets'
import { NextResponse } from 'next/server'

// This endpoint can be called by a cron job (e.g., Vercel Cron, GitHub Actions, or external scheduler)
// It expects a CRON_SECRET in the Authorization header for security
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Plays come from the public widget, so they need no Spotify login
    const tracksSynced = await syncWidgetPlays()

    // Playlists still need users who have connected Spotify
    const users = await db.user.findMany({
      where: {
        refreshToken: { not: null },
      },
      select: { id: true },
    })

    const results = await Promise.allSettled(
      users.map(async (user) => {
        const playlistsSynced = await syncUserPlaylists(user.id)
        return { userId: user.id, playlistsSynced }
      })
    )

    const summary = results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return { userId: users[index].id, playlistsSynced: result.value.playlistsSynced, status: 'success' as const }
      } else {
        return { userId: users[index].id, error: result.reason.message, status: 'error' as const }
      }
    })

    return NextResponse.json({ tracksSynced, playlists: summary })
  } catch (error) {
    console.error('Cron sync error:', error)
    return NextResponse.json(
      { error: 'Sync failed' },
      { status: 500 }
    )
  }
}