/**
 * The full-screen record shown while songs load. The CSS fades it out once the
 * songs are on the page, so it is the same record from start to finish.
 */
export function Landing() {
  return (
    <div className="landing">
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
