'use client'

import { useEffect } from 'react'

// Long enough to take in the record, however fast the songs load.
const SHOWN_MS = 2_200

/** Rendered with the songs: takes the landing screen away once it has been seen. */
export function LandingExit() {
  useEffect(() => {
    const landing = document.querySelector<HTMLElement>('.landing')
    // The record turns from the moment it appears, so its animation knows how
    // long it has been on screen. With reduced motion there is none, and no wait.
    const turning = landing?.querySelector('.record-label')?.getAnimations()[0]
    const shown = turning ? Number(turning.currentTime ?? 0) : SHOWN_MS
    const timer = setTimeout(() => {
      if (landing) landing.dataset.leaving = 'true'
    }, Math.max(0, SHOWN_MS - shown))
    return () => clearTimeout(timer)
  }, [])

  return null
}
