import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { PlaylistsClient } from '@/components/playlists-client'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function PlaylistsPage() {
  const session = await auth()

  if (!session?.user?.id) {
    redirect('/login')
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true },
  })

  if (!user) {
    redirect('/login')
  }

  const playlists = await db.playlistConfig.findMany({
    where: { userId: user.id },
    orderBy: { playlistName: 'asc' },
  })

  return (
    <main className="flex-1">
      <PlaylistsClient initialPlaylists={playlists} />
    </main>
  )
}