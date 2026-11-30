import { useState } from 'react'
import EmergencyForm from '../components/EmergencyForm'
import DonorList from '../components/DonorList'
import MapView from '../components/MapView'
import { defaultHospital } from '../data/mockDonors'
import { api } from '../api/client'

const IDLE = { status: 'idle', sent: [], message: '' }

export default function EmergencyPage({ user }) {
  const [form, setForm] = useState({ bloodGroup: '', urgency: 'critical', radiusKm: 10 })
  const [hospital, setHospital] = useState({ ...defaultHospital, name: user.name })
  const [results, setResults] = useState(null)   // null = no search yet
  const [requestId, setRequestId] = useState(null)
  const [searched, setSearched] = useState(null) // the values that produced `results`
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [alertState, setAlertState] = useState(IDLE)

  const runSearch = async (params) => {
    setLoading(true)
    setError('')
    try {
      const data = await api.createRequest({ ...params, lat: hospital.lat, lng: hospital.lng })
      setResults(data.matches)
      setRequestId(data.requestId)
      setSearched(params)
      setAlertState(IDLE)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const broaden = (radiusKm) => {
    const next = { ...form, radiusKm }
    setForm(next)
    runSearch(next)
  }

  const sendAlerts = async (donorIds) => {
    setAlertState({ ...IDLE, status: 'sending' })
    try {
      const data = await api.sendAlerts(requestId, donorIds)
      setAlertState({ status: 'done', sent: data.sent, message: '' })
    } catch (e) {
      setAlertState({ status: 'error', sent: [], message: e.message })
    }
  }

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-[380px_1fr]">
      <section className="overflow-y-auto bg-paper p-5 lg:border-r lg:border-line">
        <EmergencyForm values={form} onChange={setForm} onSubmit={() => runSearch(form)} loading={loading} />
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-blood">{error}</p>}
        <div className="mt-6">
          <DonorList
            results={results}
            params={searched}
            onBroaden={broaden}
            onSendAlerts={sendAlerts}
            alertState={alertState}
          />
        </div>
      </section>

      <section className="relative h-[60vh] lg:h-auto">
        <MapView
          hospital={hospital}
          radiusKm={form.radiusKm}
          matches={results ?? []}
          onPickLocation={(lat, lng) => {
            setHospital({ ...hospital, lat, lng })
            setResults(null)
            setAlertState(IDLE)
          }}
        />
        <p className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded bg-white/90 px-2 py-1 text-xs text-muted">
          Click the map to move the hospital pin
        </p>
      </section>
    </div>
  )
}
