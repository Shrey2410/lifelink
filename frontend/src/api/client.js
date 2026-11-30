// The ONLY file the UI uses to talk to a server.
// Switch between fake and real data with VITE_USE_MOCK in .env (see .env.example).
import * as mock from './mock'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000'

const store = {
  get token() { return localStorage.getItem('ll_token') },
  get user() { try { return JSON.parse(localStorage.getItem('ll_user')) } catch { return null } },
  save(token, user) { localStorage.setItem('ll_token', token); localStorage.setItem('ll_user', JSON.stringify(user)) },
  clear() { localStorage.removeItem('ll_token'); localStorage.removeItem('ll_user') },
}

let onUnauthorized = () => {}

// Real HTTP call. Sends the JWT and turns server errors into readable messages.
async function http(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(store.token ? { Authorization: `Bearer ${store.token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Cannot reach the server. Check that the backend is running.')
  }
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) { store.clear(); onUnauthorized(); throw new Error(data.error || 'Please log in again.') }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status}).`)
  return data
}

export const api = {
  isMock: USE_MOCK,
  currentUser: () => store.user,
  setUnauthorizedHandler: (fn) => { onUnauthorized = fn },
  logout: () => store.clear(),

  async login(email, password) {
    const data = USE_MOCK ? await mock.login(email, password)
      : await http('/api/auth/login', { method: 'POST', body: { email, password } })
    store.save(data.token, data.user)
    return data.user
  },
  createRequest: (p) => USE_MOCK ? mock.createRequest(p) : http('/api/requests', { method: 'POST', body: p }),
  sendAlerts: (requestId, donorIds) => USE_MOCK ? mock.sendAlerts(requestId, donorIds)
    : http(`/api/requests/${requestId}/alerts`, { method: 'POST', body: { donorIds } }),
  getDonorProfile: () => USE_MOCK ? mock.getDonorProfile() : http('/api/donors/me'),
  getLeaderboard: () => USE_MOCK ? mock.getLeaderboard() : http('/api/donors/leaderboard'),
  getInventory: () => USE_MOCK ? mock.getInventory() : http('/api/inventory'),
  updateInventory: (group, units) => USE_MOCK ? mock.updateInventory(group, units)
    : http(`/api/inventory/${encodeURIComponent(group)}`, { method: 'PUT', body: { units } }),
  getPredictions: () => USE_MOCK ? mock.getPredictions() : http('/api/inventory/predictions'),
}
