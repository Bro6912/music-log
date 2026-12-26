import { after } from 'next/server'
import { Suspense } from 'react'
import { Landing } from '@/components/landing'
import { LandingExit } from '@/components/landing-exit'
import { ListeningClient } from '@/components/listening-client'
import { Navigation } from '@/components/navigation'
import { getSavedSongs, LIST_LENGTH } from '@/lib/listening'
import { watchListening } from '@/lib/skip-log'
import {
  LASTFM_PROFILE_URL,
  SPOTIFY_PROFILE_URL,
  SPOTIFY_USER_ID,
  syncWidgetPlays,
} from '@/lib/widgets'

export const dynamic = 'force-dynamic'

export default function HomePage() {
  if (!SPOTIFY_USER_ID) {
    return (
      <>
        <Navigation />
        <main className="flex-1">
          <p className="listening">
            Set SPOTIFY_USER_ID in the environment variables to show your songs. The README has the steps.
          </p>
        </main>
      </>
    )
  }

  // Log new plays on each visit, on top of the scheduled sync.
  after(async () => {
    try {
      await syncWidgetPlays()
    } catch (error) {
      console.error('Could not log recent plays:', error)
    }
  })

  return (
    <>
      <Landing />
      <Navigation />
      <main className="flex-1">
        <Suspense fallback={null}>
          <Songs />
          <LandingExit />
        </Suspense>
      </main>
    </>
  )
}

async function Songs() {
  const [initial, saved] = await Promise.all([
    watchListening(null).then(({ listening }) => listening).catch(error => {
      console.error('Could not load the current songs:', error)
      return null
    }),
    // Without saved songs the page still shows the widget's latest ones.
    withTimeout(getSavedSongs(), 8_000).catch(error => {
      console.error('Could not load saved songs:', error)
      return []
    }),
  ])

  return (
    <ListeningClient
      initial={initial}
      saved={saved}
      listLength={LIST_LENGTH}
      spotifyUrl={SPOTIFY_PROFILE_URL}
      lastfmUrl={LASTFM_PROFILE_URL}
    />
  )
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer after ${ms} ms`)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}
