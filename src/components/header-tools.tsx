'use client'

import { useEffect, useState } from 'react'
import { toggleTheme } from '@/lib/theme'

/** The visitor's local time and the light/dark button. */
export function HeaderTools() {
  const [time, setTime] = useState<Date | null>(null)

  useEffect(() => {
    const tick = () => setTime(new Date())
    const start = setTimeout(tick)
    const interval = setInterval(tick, 1000)
    return () => {
      clearTimeout(start)
      clearInterval(interval)
    }
  }, [])

  return (
    <div className="flex items-center gap-4">
      <time className="site-clock">
        {time?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </time>
      <button
        type="button"
        className="theme-toggle"
        onClick={toggleTheme}
        aria-label="Switch between light and dark"
      >
        <svg className="sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" fill="currentColor" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        <svg className="moon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11z" />
        </svg>
      </button>
    </div>
  )
}
