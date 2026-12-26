import type { CSSProperties } from 'react'

// When each bar starts to drop, from 0 to 1. Uneven, like an equalizer.
const BARS = [0.55, 0.2, 0.8, 0, 0.45, 1, 0.1, 0.65, 0.3]

/**
 * The full-screen record shown while songs load. `LandingExit` then
 * marks it as leaving, and the CSS drops the bars behind the record.
 */
export function Landing() {
  return (
    <div className="landing">
      <div className="landing-bars" aria-hidden="true">
        {BARS.map((start, index) => (
          <span key={index} style={{ '--start': start } as CSSProperties} />
        ))}
      </div>
      <div className="landing-zoom">
        <div className="record">
          <div className="record-label" />
        </div>
        <p className="landing-title">Music Log</p>
      </div>
      <p className="sr-only" role="status">Loading songs…</p>
    </div>
  )
}
