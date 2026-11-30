import { useEffect, useState } from 'react'
import { api } from '../api/client'

// Stock levels (units of blood). Change these to match the hospital's policy.
const CRITICAL_BELOW = 5
const LOW_BELOW = 10
const BAR_MAX = 30

function levelOf(units) {
  if (units < CRITICAL_BELOW) return { label: 'Critical', text: 'text-blood', bar: 'bg-blood' }
  if (units < LOW_BELOW) return { label: 'Low', text: 'text-warn', bar: 'bg-warn' }
  return { label: 'Healthy', text: 'text-ok', bar: 'bg-ok' }
}

export default function InventoryPage() {
  const [stock, setStock] = useState([])
  const [predictions, setPredictions] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('') // blood group currently being saved

  useEffect(() => {
    let cancelled = false
    Promise.all([api.getInventory(), api.getPredictions()])
      .then(([inv, pred]) => {
        if (cancelled) return
        setStock(inv)
        setPredictions(Object.fromEntries(pred.map((p) => [p.bloodGroup, p.daysUntilStockout])))
      })
      .catch((e) => { if (!cancelled) setError(e.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const change = async (bloodGroup, units) => {
    if (units < 0) return
    setBusy(bloodGroup)
    setError('')
    try {
      const saved = await api.updateInventory(bloodGroup, units)
      setStock((s) => s.map((x) => (x.bloodGroup === saved.bloodGroup ? { ...x, units: saved.units } : x)))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  if (loading) return <p className="p-6 text-muted">Loading inventory…</p>

  const warnings = stock.filter((s) => predictions[s.bloodGroup] != null)

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 p-5">
        <div>
          <h2 className="text-2xl font-bold">Blood inventory</h2>
          <p className="text-muted">Units in stock. Use the buttons to record units received or issued.</p>
        </div>

        {error && <p role="alert" className="font-semibold text-blood">{error}</p>}

        {warnings.length > 0 && (
          <section className="rounded-md border-l-4 border-blood bg-white p-4">
            <h3 className="font-semibold text-blood">Shortage forecast</h3>
            <ul className="mt-1 text-sm">
              {warnings.map((w) => (
                <li key={w.bloodGroup}>
                  <strong>{w.bloodGroup}</strong> is expected to run out in about {predictions[w.bloodGroup]} days.
                </li>
              ))}
            </ul>
          </section>
        )}

        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stock.map((s) => {
            const lv = levelOf(s.units)
            return (
              <li key={s.bloodGroup} className="rounded-md border border-line bg-white p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xl font-bold">{s.bloodGroup}</span>
                  <span className={`text-sm font-semibold ${lv.text}`}>{lv.label}</span>
                </div>
                <p className="mt-2 text-3xl font-bold tabular-nums">{s.units}<span className="ml-1 text-sm font-normal text-muted">units</span></p>
                <div className="mt-2 h-2 rounded bg-line" aria-hidden="true">
                  <div className={`h-2 rounded ${lv.bar}`} style={{ width: `${Math.min(100, (s.units / BAR_MAX) * 100)}%` }} />
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => change(s.bloodGroup, s.units - 1)}
                    disabled={busy === s.bloodGroup || s.units === 0}
                    aria-label={`Remove one unit of ${s.bloodGroup}`}
                    className="flex-1 rounded-md border border-line py-1.5 font-semibold hover:border-ink disabled:opacity-40"
                  >−</button>
                  <button
                    onClick={() => change(s.bloodGroup, s.units + 1)}
                    disabled={busy === s.bloodGroup}
                    aria-label={`Add one unit of ${s.bloodGroup}`}
                    className="flex-1 rounded-md border border-line py-1.5 font-semibold hover:border-ink disabled:opacity-40"
                  >+</button>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
