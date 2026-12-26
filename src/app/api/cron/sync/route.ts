import { syncWidgetPlays } from '@/lib/widgets'
import { NextResponse } from 'next/server'

// Called on a schedule. CRON_SECRET in the Authorization header protects it.
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    return NextResponse.json({ tracksSynced: await syncWidgetPlays() })
  } catch (error) {
    console.error('Cron sync error:', error)
    return NextResponse.json({ error: 'Sync failed' }, { status: 500 })
  }
}
