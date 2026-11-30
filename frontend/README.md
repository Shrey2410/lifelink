# LifeLink Frontend

React + Tailwind + Leaflet. Works on its own with fake data; one setting connects it to the real backend.

## Run it
    npm install
    npm run dev
Open http://localhost:5173 and use the one-click demo logins.

## Pages (by role)
| Role | Pages |
|---|---|
| Hospital / Admin | Emergency request (form + live map + SMS alerts), Inventory (stock, shortage forecast) |
| Donor | My dashboard (eligibility, streak, badges, history, leaderboard) |

## For the backend developer
Read `docs/API_CONTRACT.md`. Then set `VITE_USE_MOCK=false` in `.env`.

## Folder map
- src/api/client.js    every server call goes through here (real or mock)
- src/api/mock.js      fake backend, same JSON shapes as the contract
- src/pages/           Login, Emergency, Inventory, Dashboard
- src/components/      EmergencyForm, DonorList, MapView
- src/utils/matching.js  matching rules (used by the mock only; the backend implements the real one)
