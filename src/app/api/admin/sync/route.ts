import { auth } from '@/lib/auth'
import { syncUserPlaylists } from '@/lib/spotify'
import { syncWidgetPlays } from '@/lib/widgets'
import { NextResponse } from 'next/server'

export async function POST() {
  const session = await auth()

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const [tracksSynced, playlistsSynced] = await Promise.all([
      syncWidgetPlays(),
      syncUserPlaylists(session.user.id),
    ])

    return NextResponse.json({ tracksSynced, playlistsSynced })
  } catch (error) {
    console.error('Manual sync error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Sync failed' },
      { status: 500 }
    )
  }
}