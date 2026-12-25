import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { AdminClient } from '@/components/admin-client'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const session = await auth()

  if (!session?.user?.id) {
    redirect('/login')
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, displayName: true, email: true },
  })

  if (!user) {
    redirect('/login')
  }

  // Get all admin settings
  const settings = await db.adminSetting.findMany({
    where: { userId: user.id },
  })

  const settingsMap = Object.fromEntries(settings.map(s => [s.key, s.value]))

  return (
    <main className="flex-1">
      <AdminClient
        user={user}
        initialSettings={settingsMap}
      />
    </main>
  )
}