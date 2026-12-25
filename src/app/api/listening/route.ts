import { getListening } from '@/lib/listening'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json(await getListening())
  } catch (error) {
    console.error('Could not load the current songs:', error)
    return NextResponse.json({ error: 'Could not load the current songs' }, { status: 502 })
  }
}
