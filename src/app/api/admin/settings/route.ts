import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

interface NumberSetting {
  type: 'number'
  min: number
  max: number
  default: number
}

interface StringSetting {
  type: 'string'
  maxLength?: number
  enum?: readonly string[]
  default: string
}

type SettingConfig = NumberSetting | StringSetting

const VALID_SETTINGS: Record<string, SettingConfig> = {
  history_count: { type: 'number', min: 10, max: 200, default: 30 },
  refresh_interval: { type: 'number', min: 5, max: 300, default: 15 },
  site_title: { type: 'string', maxLength: 100, default: 'Music Log' },
  theme: { type: 'string', enum: ['light', 'dark', 'system'] as const, default: 'system' },
}

export async function POST(request: NextRequest) {
  const session = await auth()

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const userId = session.user.id
  const body = await request.json()
  const results: Record<string, string> = {}

  for (const [key, config] of Object.entries(VALID_SETTINGS)) {
    const value = body[key]
    if (value === undefined) continue

    // Validate
    if (config.type === 'number') {
      const num = Number(value)
      if (isNaN(num) || num < config.min || num > config.max) {
        return NextResponse.json(
          { error: `${key} must be a number between ${config.min} and ${config.max}` },
          { status: 400 }
        )
      }
      results[key] = String(num)
    } else if (config.type === 'string') {
      if (config.enum && !config.enum.includes(value as string)) {
        return NextResponse.json(
          { error: `${key} must be one of: ${config.enum.join(', ')}` },
          { status: 400 }
        )
      }
      const maxLen = config.maxLength ?? 100
      if (typeof value !== 'string' || value.length > maxLen) {
        return NextResponse.json(
          { error: `${key} must be a string under ${maxLen} characters` },
          { status: 400 }
        )
      }
      results[key] = value
    }
  }

  // Upsert each setting
  await Promise.all(
    Object.entries(results).map(([key, value]) =>
      db.adminSetting.upsert({
        where: { userId_key: { userId, key } },
        update: { value },
        create: { userId, key, value },
      })
    )
  )

  return NextResponse.json({ success: true, settings: results })
}