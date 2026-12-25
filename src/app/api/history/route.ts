import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const session = await auth()

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const searchParams = request.nextUrl.searchParams
  const offset = parseInt(searchParams.get('offset') || '0', 10)
  const limit = parseInt(searchParams.get('limit') || '30', 10)

  const tracks = await db.recentTrack.findMany({
    where: { userId: session.user.id },
    orderBy: { playedAt: 'desc' },
    skip: offset,
    take: limit,
  })

  return NextResponse.json(tracks)
}