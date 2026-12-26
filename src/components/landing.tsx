/**
 * The full-screen record shown while songs load. Once they are ready it is
 * shown again as `leaving`, and its centre hole opens up onto the page.
 */
export function Landing({ leaving = false }: { leaving?: boolean }) {
  return (
    <div className="landing" data-leaving={leaving} aria-hidden={leaving}>
      <div className="record">
        <div className="record-label" />
      </div>
      <p className="landing-title">Music Log</p>
      {!leaving && <p className="sr-only" role="status">Loading songs…</p>}
    </div>
  )
}
