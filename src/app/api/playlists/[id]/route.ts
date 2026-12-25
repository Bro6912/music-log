import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const body = await request.json()
  const { isVisible } = body

  if (typeof isVisible !== 'boolean') {
    return NextResponse.json({ error: 'isVisible must be a boolean' }, { status: 400 })
  }

  // Verify the playlist belongs to the user
  const playlist = await db.playlistConfig.findFirst({
    where: { id, userId: session.user.id },
  })

  if (!playlist) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 })
  }

  const updated = await db.playlistConfig.update({
    where: { id },
    data: { isVisible },
  })

  return NextResponse.json(updated)
}