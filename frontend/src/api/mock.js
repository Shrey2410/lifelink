// FAKE BACKEND. Used only when VITE_USE_MOCK=true.
// It returns exactly the same JSON shapes described in docs/API_CONTRACT.md,
// so switching to the real backend needs no UI changes.
import { mockDonors } from '../data/mockDonors'
import { findMatches } from '../utils/matching'

const wait = (ms = 400) => new Promise((r) => setTimeout(r, ms))
const isoDaysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)

const USERS = {
  'hospital@demo.com': { id: 100, name: 'City General Hospital', role: 'hospital' },
  'admin@demo.com': { id: 101, name: 'LifeLink Admin', role: 'admin' },
  'donor@demo.com': { id: 1, name: 'Arjun Mehta', role: 'donor', donorId: 1 },
  'cooldown@demo.com': { id: 11, name: 'Sana Malik', role: 'donor', donorId: 11 },
}

const PROFILES = {
  1: {
    donorId: 1, name: 'Arjun Mehta', bloodGroup: 'O-', lastDonationDate: isoDaysAgo(120),
    totalDonations: 6, streak: 4,
    history: [
      { donatedOn: isoDaysAgo(120), location: 'City General Hospital' },
      { donatedOn: isoDaysAgo(250), location: 'Red Cross Camp' },
      { donatedOn: isoDaysAgo(390), location: 'City General Hospital' },
    ],
  },
  11: {
    donorId: 11, name: 'Sana Malik', bloodGroup: 'B+', lastDonationDate: isoDaysAgo(40),
    totalDonations: 2, streak: 2,
    history: [
      { donatedOn: isoDaysAgo(40), location: 'Community Blood Drive' },
      { donatedOn: isoDaysAgo(200), location: 'City General Hospital' },
    ],
  },
}

const LEADERBOARD = [
  { donorId: 12, name: 'Harpreet Bedi', totalDonations: 12, streak: 9 },
  { donorId: 6, name: 'Neha Gupta', totalDonations: 9, streak: 6 },
  { donorId: 1, name: 'Arjun Mehta', totalDonations: 6, streak: 4 },
  { donorId: 4, name: 'Priya Verma', totalDonations: 4, streak: 3 },
  { donorId: 11, name: 'Sana Malik', totalDonations: 2, streak: 2 },
].map((d, i) => ({ ...d, rank: i + 1 }))

const inventory = { 'O-': 4, 'O+': 22, 'A-': 7, 'A+': 18, 'B-': 3, 'B+': 15, 'AB-': 9, 'AB+': 12 }
const PREDICTIONS = { 'O-': 3, 'B-': 2, 'A-': 6 } // days until stock-out; others: no shortage expected

let currentUser = null
let nextRequestId = 1

export async function login(email, password) {
  await wait()
  const user = USERS[email.trim().toLowerCase()]
  if (!user || !password) throw new Error('Invalid email or password.')
  currentUser = user
  return { token: 'mock-token', user }
}

export async function createRequest({ bloodGroup, lat, lng, radiusKm }) {
  await wait(600)
  const matches = findMatches(mockDonors, { bloodGroup, lat, lng, radiusKm })
  return { requestId: nextRequestId++, matches }
}

export async function sendAlerts(requestId, donorIds) {
  await wait(900)
  return { sent: donorIds.map((donorId) => ({ donorId, status: 'sent' })) }
}

export async function getDonorProfile() {
  await wait()
  const p = PROFILES[currentUser?.donorId]
  if (!p) throw new Error('No donor profile for this account.')
  return p
}

export async function getLeaderboard() {
  await wait()
  return LEADERBOARD
}

export async function getInventory() {
  await wait()
  return Object.entries(inventory).map(([bloodGroup, units]) => ({ bloodGroup, units }))
}

export async function updateInventory(bloodGroup, units) {
  await wait(250)
  inventory[bloodGroup] = units
  return { bloodGroup, units }
}

export async function getPredictions() {
  await wait()
  return Object.keys(inventory).map((bloodGroup) => ({
    bloodGroup,
    daysUntilStockout: PREDICTIONS[bloodGroup] ?? null,
  }))
}
