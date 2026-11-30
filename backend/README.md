# LifeLink: Backend Architecture, Algorithms & Database (Member 1 Deliverables)

LifeLink is a blood donation and emergency matching platform connecting hospitals with nearby eligible blood donors in real time, featuring predictive blood inventory stockout forecasting.

This backend implementation fulfills all specifications for **Member 1: Backend Architecture, Algorithms & Database**, adhering to the frontend API contract (`API_CONTRACT.md`).

---

## 1. Technical Deliverables Summary

1. **Database Engine**:
   - Schema (`schema.sql`) and Seed Data (`seeds.sql`) covering `Users`, `Donors`, `Hospitals`, `EmergencyRequests`, `EmergencyRequestAlerts`, `DonationHistory`, `BloodInventory`, and `InventoryUsageHistory`.
   - Foreign key constraints, unique constraints, check constraints, and performance indexes on search fields (`lat`/`lng`, `blood_group`, `status`, `donated_on`).

2. **Smart Matching API (`POST /api/requests`)**:
   - Full blood compatibility matrix implementation (ABO and Rh factor rules).
   - Cooldown logic: donors are only eligible if `daysSinceDonation >= 90`.
   - Great-circle spherical distance calculations using the Haversine formula ($R = 6371\text{ km}$).
   - Radius filtering (`distanceKm <= radiusKm`) and ascending proximity sorting.
   - Privacy-preserving output: sensitive donor phone numbers are omitted from the browser API response.

3. **Predictive Analytics Endpoint (`GET /api/inventory/predictions`)**:
   - 7-day Simple Moving Average (SMA) consumption model:
     $$\bar{U}_{\text{daily}} = \frac{\sum_{i=1}^{7} \text{units\_used}_i}{7}$$
     $$\text{daysUntilStockout} = \left\lfloor \frac{\text{CurrentUnits}}{\bar{U}_{\text{daily}}} \right\rfloor$$
   - 5-to-7-day thresholding: flags groups facing stockout within 7 days (e.g. `O-` at 3 days, `B-` at 2 days, `A-` at 6 days), returning `null` when inventory is healthy.

4. **Input Sanitization & Security**:
   - Password hashing verification supporting bcrypt-formatted salts (`$2a$`, `$2b$`) and PBKDF2 with SHA-256 (`crypto.pbkdf2Sync`).
   - Stateless JWT authentication (`HMAC-SHA256`) with Bearer token validation and 7-day expirations.
   - Comprehensive request parameter validation & sanitization: strict enum checks, coordinate bounding (lat: $[-90, 90]$, lng: $[-180, 180]$), non-negative integer units, and SQL parameterization preventing injection attacks.

---

## 2. Database Architecture & Schema

### Tables Overview
- **`Users`**: Authentication records with encrypted password hashes, roles (`hospital`, `donor`, `admin`), and foreign keys to `Hospitals` or `Donors`.
- **`Hospitals`**: Verified healthcare facilities with geographic coordinates (`lat`, `lng`), contact info, and medical licenses.
- **`Donors`**: Registered blood donors with blood group, geographic location, last donation date, and total lifetime donation counts.
- **`EmergencyRequests`**: Urgent blood requests raised by hospitals specifying target blood group, urgency level (`critical`, `urgent`, `planned`), origin coordinates, and search radius.
- **`EmergencyRequestAlerts`**: Audit log recording SMS alert dispatches, delivery statuses (`sent`, `failed`), and timestamps.
- **`DonationHistory`**: Longitudinal donation records tracking donation dates, facilities, and units per donor.
- **`BloodInventory`**: Real-time stock counts for all 8 blood groups per hospital facility with non-negative constraints.
- **`InventoryUsageHistory`**: Daily consumption logs recording units dispensed per blood group for moving-average predictive analytics.

---

## 3. Algorithm Formulations

### Haversine Proximity Formula
Given hospital coordinates $(\phi_1, \lambda_1)$ and donor coordinates $(\phi_2, \lambda_2)$ in radians:
$$\Delta\phi = \phi_2 - \phi_1, \quad \Delta\lambda = \lambda_2 - \lambda_1$$
$$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)$$
$$c = 2 \cdot \text{atan2}\left(\sqrt{a}, \sqrt{1-a}\right)$$
$$d = R \cdot c \quad (R = 6371\text{ km})$$

### Blood Compatibility Matrix
| Patient Needs | Safe Donor Groups |
|---|---|
| **O-** | O- (Universal donor red blood cells) |
| **O+** | O-, O+ |
| **A-** | O-, A- |
| **A+** | O-, O+, A-, A+ |
| **B-** | O-, B- |
| **B+** | O-, O+, B-, B+ |
| **AB-** | O-, A-, B-, AB- |
| **AB+** | O-, O+, A-, A+, B-, B+, AB-, AB+ (Universal recipient) |

### Donation Streak Calculation
A donor's active streak counts consecutive donations where each subsequent donation occurred within roughly 4 to 5 months ($\le 150\text{ days}$) of the prior donation, rewarding regular donor participation.

---

## 4. API Endpoints Reference

| Method | Endpoint | Access Role | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Authenticates credentials, returns JWT token & user profile |
| `POST` | `/api/requests` | Hospital, Admin | Creates emergency request, matches eligible donors via Haversine & 90-day cooldown |
| `POST` | `/api/requests/:id/alerts` | Hospital, Admin | Sends SMS alerts to top donors via Twilio (or fallback simulation) & logs audit trail |
| `GET` | `/api/donors/me` | Donor, Admin | Fetches donor profile, donation streak, history, and eligibility |
| `GET` | `/api/donors/leaderboard` | Public / All | Returns top donors ranked by total donations |
| `GET` | `/api/inventory` | Hospital, Admin | Retrieves current unit counts across all 8 blood groups |
| `PUT` | `/api/inventory/:bloodGroup` | Hospital, Admin | Updates unit count (rejects negative or non-integer values) |
| `GET` | `/api/inventory/predictions` | Hospital, Admin | Returns 5-to-7-day stockout predictions using moving-average usage model |
| `GET` | `/api/health` | Public | Health check endpoint |

---

## 5. Running the Backend & Verification

### Running the Server
```bash
node src/server.js
```
The server will boot on `http://localhost:5000` (or `PORT` specified in `.env`), automatically initialize SQLite tables from `schema.sql`, and seed data from `seeds.sql`.

### Running the Test Suite
```bash
npm test
# or
node test/api.test.js
```
The test suite executes 15 automated integration tests validating:
- Authentication & JWT issuance
- Password rejection on invalid credentials
- Smart matching compatibility, cooldown, and proximity
- SMS alerts dispatch & audit logging
- Donor profile and donation streak calculations
- Inventory read/write validations
- Predictive analytics moving-average forecasts
