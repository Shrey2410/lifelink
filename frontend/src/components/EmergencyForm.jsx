import { BLOOD_GROUPS } from '../utils/matching'

const URGENCY = [
  { value: 'critical', label: 'Critical', hint: 'Needed now' },
  { value: 'urgent', label: 'Urgent', hint: 'Within hours' },
  { value: 'planned', label: 'Planned', hint: 'Within days' },
]

// A "controlled" form: the values live in App, this component only displays them
// and calls onChange / onSubmit.
export default function EmergencyForm({ values, onChange, onSubmit, loading }) {
  const set = (field, value) => onChange({ ...values, [field]: value })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault() // stop the browser reloading the page
        onSubmit()
      }}
      className="space-y-5"
    >
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Blood group needed</legend>
        <div className="grid grid-cols-4 gap-2">
          {BLOOD_GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={values.bloodGroup === g}
              onClick={() => set('bloodGroup', g)}
              className={`rounded-md border py-2 text-base font-semibold transition-colors ${
                values.bloodGroup === g
                  ? 'border-blood bg-blood text-white'
                  : 'border-line bg-white hover:border-ink'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">How urgent is it?</legend>
        <div className="grid grid-cols-3 gap-2">
          {URGENCY.map((u) => (
            <label
              key={u.value}
              className={`cursor-pointer rounded-md border px-2 py-2 text-center ${
                values.urgency === u.value ? 'border-ink bg-ink text-white' : 'border-line bg-white'
              }`}
            >
              <input
                type="radio"
                name="urgency"
                value={u.value}
                checked={values.urgency === u.value}
                onChange={() => set('urgency', u.value)}
                className="sr-only"
              />
              <span className="block text-sm font-semibold">{u.label}</span>
              <span className="block text-xs opacity-75">{u.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="radius" className="mb-2 flex justify-between text-sm font-semibold">
          <span>Search radius</span>
          <span className="tabular-nums">{values.radiusKm} km</span>
        </label>
        <input
          id="radius"
          type="range"
          min="1"
          max="30"
          value={values.radiusKm}
          onChange={(e) => set('radiusKm', Number(e.target.value))}
          className="w-full accent-blood"
        />
      </div>

      <button
        type="submit"
        disabled={!values.bloodGroup || loading}
        className="w-full rounded-md bg-blood py-3 text-base font-semibold text-white hover:bg-blood-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
      >
        {loading ? 'Searching…' : 'Find donors'}
      </button>
    </form>
  )
}
