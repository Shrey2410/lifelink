// Shows the ranked matches and the "send alerts" button.
// results: null until first search, otherwise an array.
// alertState: { status: 'idle' | 'sending' | 'done' | 'error', sent: [], message }
export default function DonorList({ results, params, onBroaden, onSendAlerts, alertState }) {
  if (results === null) {
    return (
      <p className="text-sm text-muted">
        Choose the blood group you need, then select <strong>Find donors</strong>. Eligible donors
        appear here, nearest first.
      </p>
    )
  }

  if (results.length === 0) {
    const nextRadius = Math.min(params.radiusKm + 10, 50)
    return (
      <div className="rounded-md border border-line bg-white p-4">
        <p className="font-semibold">No eligible donors within {params.radiusKm} km.</p>
        <p className="mt-1 text-sm text-muted">
          Donors must be a compatible group and at least 90 days since their last donation.
        </p>
        {params.radiusKm < 50 && (
          <button
            onClick={() => onBroaden(nextRadius)}
            className="mt-3 rounded-md border border-ink px-3 py-2 text-sm font-semibold hover:bg-ink hover:text-white"
          >
            Search within {nextRadius} km
          </button>
        )}
      </div>
    )
  }

  const topThree = results.slice(0, 3)
  const statusOf = (id) => alertState.sent.find((s) => s.donorId === id)?.status
  const failedCount = alertState.sent.filter((s) => s.status === 'failed').length

  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold">
        {results.length} eligible {results.length === 1 ? 'donor' : 'donors'} for {params.bloodGroup}
      </h2>

      <ol className="divide-y divide-line rounded-md border border-line bg-white">
        {results.map((d, i) => (
          <li key={d.donorId} className="flex items-center gap-3 px-3 py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ok text-sm font-bold text-white">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{d.name}</p>
              <p className="text-xs text-muted">
                Last donated {d.daysSinceDonation} days ago
                {statusOf(d.donorId) === 'sent' && <span className="font-semibold text-ok"> · Alert sent</span>}
                {statusOf(d.donorId) === 'failed' && <span className="font-semibold text-blood"> · Alert failed</span>}
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold">{d.bloodGroup}</p>
              <p className="text-xs tabular-nums text-muted">{d.distanceKm.toFixed(1)} km</p>
            </div>
          </li>
        ))}
      </ol>

      <button
        onClick={() => onSendAlerts(topThree.map((d) => d.donorId))}
        disabled={alertState.status === 'sending' || alertState.status === 'done'}
        className="mt-3 w-full rounded-md bg-ink py-3 font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:bg-muted"
      >
        {alertState.status === 'sending' && 'Sending alerts…'}
        {alertState.status === 'done' && `Alerts sent to ${topThree.length - failedCount} of ${topThree.length} donors`}
        {(alertState.status === 'idle' || alertState.status === 'error') && `Alert top ${topThree.length} donors by SMS`}
      </button>

      {alertState.status === 'error' && (
        <p role="alert" className="mt-2 text-sm font-semibold text-blood">{alertState.message}</p>
      )}
    </div>
  )
}
