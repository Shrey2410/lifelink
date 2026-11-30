import L from 'leaflet'
import { MapContainer, TileLayer, Circle, Marker, Popup, useMapEvents } from 'react-leaflet'

// Build a round numbered pin. (Avoids Leaflet's default-icon image problem with Vite.)
const pin = (className, text) =>
  L.divIcon({
    className: '',
    html: `<div class="pin ${className}">${text}</div>`,
    iconSize: className === 'pin-hospital' ? [36, 36] : [28, 28],
    iconAnchor: className === 'pin-hospital' ? [18, 18] : [14, 14],
  })

// Invisible helper component: listens for map clicks.
function ClickToMove({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) })
  return null
}

export default function MapView({ hospital, radiusKm, matches, onPickLocation }) {
  return (
    <MapContainer
      center={[hospital.lat, hospital.lng]}
      zoom={12}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <ClickToMove onPick={onPickLocation} />

      {/* Search radius: Leaflet wants metres */}
      <Circle
        center={[hospital.lat, hospital.lng]}
        radius={radiusKm * 1000}
        pathOptions={{ color: '#c1121f', weight: 2, fillOpacity: 0.07 }}
      />

      <Marker position={[hospital.lat, hospital.lng]} icon={pin('pin-hospital', '+')}>
        <Popup>{hospital.name}</Popup>
      </Marker>

      {matches.map((d, i) => (
        <Marker key={d.donorId} position={[d.lat, d.lng]} icon={pin('pin-donor', i + 1)}>
          <Popup>
            <strong>{d.name}</strong>
            <br />
            {d.bloodGroup} · {d.distanceKm.toFixed(1)} km away
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}
