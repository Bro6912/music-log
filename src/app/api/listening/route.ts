import { saveSkip, watchListening } from '@/lib/skip-log'
import { after, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

async function respond(seen: string | null) {
  try {
    const { listening, skipped } = await watchListening(seen)
    if (skipped) {
      after(async () => {
        try {
          await saveSkip(skipped)
        } catch (error) {
          console.error('Could not log a skipped song:', error)
        }
      })
    }
    return NextResponse.json(listening)
  } catch (error) {
    console.error('Could not load the current songs:', error)
    return NextResponse.json({ error: 'Could not load the current songs' }, { status: 502 })
  }
}

export async function GET() {
  return respond(null)
}

/** The body is the `seen` value from the last answer. */
export async function POST(request: Request) {
  const seen = await request.text()
  return respond(seen.length > 0 && seen.length < 8_000 ? seen : null)
}
