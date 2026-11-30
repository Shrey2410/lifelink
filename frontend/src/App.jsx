import { useState, useEffect } from 'react'
import { api } from './api/client'
import LoginPage from './pages/LoginPage'
import EmergencyPage from './pages/EmergencyPage'
import DashboardPage from './pages/DashboardPage'
import InventoryPage from './pages/InventoryPage'

// Role-based access: which pages each role can open (first one is the landing page).
const PAGES = {
  emergency: { label: 'Emergency request', Component: EmergencyPage },
  inventory: { label: 'Inventory', Component: InventoryPage },
  dashboard: { label: 'My dashboard', Component: DashboardPage },
}
const ROLE_PAGES = {
  hospital: ['emergency', 'inventory'],
  admin: ['emergency', 'inventory'],
  donor: ['dashboard'],
}

export default function App() {
  const [user, setUser] = useState(api.currentUser())
  const [page, setPage] = useState(user ? ROLE_PAGES[user.role][0] : null)

  const logout = () => { api.logout(); setUser(null); setPage(null) }

  // If the backend says the token expired, return to the login screen.
  useEffect(() => { api.setUnauthorizedHandler(logout) }, [])

  const handleLogin = (u) => { setUser(u); setPage(ROLE_PAGES[u.role][0]) }

  if (!user) {
    return (
      <div className="h-full">
        <Header />
        <LoginPage onLoggedIn={handleLogin} />
      </div>
    )
  }

  const allowed = ROLE_PAGES[user.role] ?? []
  const Page = PAGES[page].Component

  return (
    <div className="flex h-full flex-col">
      <Header>
        <nav className="flex gap-1" aria-label="Main">
          {allowed.map((key) => (
            <button
              key={key}
              onClick={() => setPage(key)}
              aria-current={page === key ? 'page' : undefined}
              className={`rounded px-3 py-1.5 text-sm font-semibold ${page === key ? 'bg-white text-ink' : 'text-white hover:bg-white/15'}`}
            >
              {PAGES[key].label}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden opacity-80 sm:inline">{user.name}</span>
          <button onClick={logout} className="rounded border border-white/40 px-2.5 py-1 font-semibold hover:bg-white/15">Log out</button>
        </div>
      </Header>
      <main className="min-h-0 flex-1">
        <Page user={user} />
      </main>
    </div>
  )
}

function Header({ children }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 bg-ink px-5 py-3 text-white">
      <h1 className="text-lg font-bold">LifeLink</h1>
      {children}
    </header>
  )
}
