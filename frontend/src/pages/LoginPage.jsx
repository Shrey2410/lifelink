import { useState } from 'react'
import { api } from '../api/client'

const DEMO = [
  { label: 'Hospital staff', email: 'hospital@demo.com' },
  { label: 'Donor (can donate)', email: 'donor@demo.com' },
  { label: 'Donor (resting)', email: 'cooldown@demo.com' },
  { label: 'Admin', email: 'admin@demo.com' },
]

export default function LoginPage({ onLoggedIn }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e, creds = { email, password }) => {
    e?.preventDefault()
    setLoading(true)
    setError('')
    try {
      onLoggedIn(await api.login(creds.email, creds.password))
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  const field = 'w-full rounded-md border border-line bg-white px-3 py-2'

  return (
    <div className="mx-auto max-w-sm p-6 pt-12">
      <h2 className="text-2xl font-bold">Log in to LifeLink</h2>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-semibold">Password</label>
          <input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-blood">{error}</p>}
        <button disabled={loading} className="w-full rounded-md bg-blood py-3 font-semibold text-white hover:bg-blood-dark disabled:bg-muted">
          {loading ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      {api.isMock && (
        <div className="mt-8 border-t border-line pt-4">
          <p className="mb-2 text-sm text-muted">Demo mode: try a role with one click.</p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO.map((d) => (
              <button
                key={d.email}
                type="button"
                onClick={() => submit(null, { email: d.email, password: 'demo' })}
                className="rounded-md border border-line bg-white px-2 py-2 text-sm font-semibold hover:border-ink"
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
