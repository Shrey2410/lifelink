// TEMPORARY front-end matching so the UI works before the backend is ready.
// The REAL algorithm is Member 1's job (Node/Express). Same rules, so results should agree.

// Who can donate to whom. Key = blood group the PATIENT needs,
// value = donor groups that are safe.
export const COMPATIBLE_DONORS = {
  'O-':  ['O-'],
  'O+':  ['O-', 'O+'],
  'A-':  ['O-', 'A-'],
  'A+':  ['O-', 'O+', 'A-', 'A+'],
  'B-':  ['O-', 'B-'],
  'B+':  ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
}

export const BLOOD_GROUPS = Object.keys(COMPATIBLE_DONORS)
export const MIN_DAYS_BETWEEN_DONATIONS = 90

// Haversine formula: distance in km between two lat/lng points on Earth.
export function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Filter by compatibility, 90-day rule and radius, then sort nearest first.
export function findMatches(donors, { bloodGroup, lat, lng, radiusKm }) {
  const allowed = COMPATIBLE_DONORS[bloodGroup] ?? []
  return donors
    .map((d) => ({ ...d, distanceKm: distanceKm(lat, lng, d.lat, d.lng) }))
    .filter((d) => allowed.includes(d.bloodGroup))
    .filter((d) => d.daysSinceDonation >= MIN_DAYS_BETWEEN_DONATIONS)
    .filter((d) => d.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
}
