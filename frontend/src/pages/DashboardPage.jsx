import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { MIN_DAYS_BETWEEN_DONATIONS } from '../utils/matching'

// Gamification: badges are earned at donation-count milestones.
const BADGES = [
  { count: 1, name: 'First drop', note: 'Your first donation' },
  { count: 3, name: 'Regular', note: '3 donations' },
  { count: 5, name: 'Lifesaver', note: '5 donations' },
  { count: 10, name: 'Hero', note: '10 donations' },
]

const daysSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export default function DashboardPage() {
  const [profile, setProfile] = useState(null)
  const [board, setBoard] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([api.getDonorProfile(), api.getLeaderboard()])
      .then(([p, b]) => { if (!cancelled) { setProfile(p); setBoard(b) } })
      .catch((e) => { if (!cancelled) setError(e.message) })
    return () => { cancelled = true }
  }, [])

  if (error) return <p role="alert" className="p-6 font-semibold text-blood">{error}</p>
  if (!profile) return <p className="p-6 text-muted">Loading your dashboard…</p>

  const since = daysSince(profile.lastDonationDate)
  const eligible = since >= MIN_DAYS_BETWEEN_DONATIONS
  const waitDays = MIN_DAYS_BETWEEN_DONATIONS - since
  const nextDate = new Date(new Date(profile.lastDonationDate).getTime() + MIN_DAYS_BETWEEN_DONATIONS * 86400000)

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto grid max-w-5xl gap-6 p-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold">Hello, {profile.name.split(' ')[0]}</h2>
            <p className="text-muted">Blood group {profile.bloodGroup}</p>
          </div>

          {/* Eligibility: the 90-day rule, shown in plain words */}
          <section className={`rounded-md border-l-4 bg-white p-4 ${eligible ? 'border-ok' : 'border-warn'}`}>
            {eligible ? (
              <>
                <p className="text-lg font-semibold text-ok">You can donate now</p>
                <p className="text-sm text-muted">It has been {since} days since your last donation. Hospitals nearby can alert you.</p>
              </>
            ) : (
              <>
                <p className="text-lg font-semibold text-warn">Resting until {fmtDate(nextDate)}</p>
                <p className="text-sm text-muted">{waitDays} more {waitDays === 1 ? 'day' : 'days'} before you are eligible again (90 days between donations).</p>
              </>
            )}
          </section>

          <section className="grid grid-cols-3 gap-3">
            <Stat label="Donations" value={profile.totalDonations} />
            <Stat label="Streak" value={profile.streak} />
            <Stat label="Rank" value={`#${board.find((b) => b.donorId === profile.donorId)?.rank ?? '–'}`} />
          </section>

          <section>
            <h3 className="mb-2 font-semibold">Badges</h3>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {BADGES.map((b) => {
                const earned = profile.totalDonations >= b.count
                return (
                  <li key={b.name} className={`rounded-md border p-3 ${earned ? 'border-ok bg-white' : 'border-line bg-paper text-muted'}`}>
                    <p className="font-semibold">{b.name}</p>
                    <p className="text-xs">{earned ? 'Earned' : `Locked · ${b.note}`}</p>
                  </li>
                )
              })}
            </ul>
          </section>

          <section>
            <h3 className="mb-2 font-semibold">Donation history</h3>
            <ul className="divide-y divide-line rounded-md border border-line bg-white">
              {profile.history.map((h) => (
                <li key={h.donatedOn} className="flex justify-between px-3 py-2.5 text-sm">
                  <span>{h.location}</span>
                  <span className="text-muted">{fmtDate(h.donatedOn)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside>
          <h3 className="mb-2 font-semibold">Leaderboard</h3>
          <ol className="divide-y divide-line rounded-md border border-line bg-white">
            {board.map((b) => (
              <li key={b.donorId} className={`flex items-center gap-3 px-3 py-2.5 ${b.donorId === profile.donorId ? 'bg-paper font-semibold' : ''}`}>
                <span className="w-6 tabular-nums text-muted">{b.rank}</span>
                <span className="flex-1 truncate">{b.name}{b.donorId === profile.donorId && ' (you)'}</span>
                <span className="tabular-nums text-sm">{b.totalDonations}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-muted">Ranked by total donations.</p>
        </aside>
      </div>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-md border border-line bg-white p-3">
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  )
}
