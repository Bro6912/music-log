import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { HistoryClient } from '@/components/history-client'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function HistoryPage() {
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

  // Get the history count setting from admin settings
  const setting = await db.adminSetting.findUnique({
    where: { userId_key: { userId: user.id, key: 'history_count' } },
  })
  const historyCount = setting ? parseInt(setting.value, 10) : 30

  // Fetch first page of tracks
  const tracks = await db.recentTrack.findMany({
    where: { userId: user.id },
    orderBy: { playedAt: 'desc' },
    take: historyCount,
  })

  const totalTracks = await db.recentTrack.count({
    where: { userId: user.id },
  })

  return (
    <main className="flex-1">
      <HistoryClient
        initialTracks={tracks}
        totalTracks={totalTracks}
        pageSize={historyCount}
      />
    </main>
  )
}