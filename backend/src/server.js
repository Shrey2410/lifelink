/**
 * LifeLink Backend Server
 * Express-compatible REST API matching frontend contract.
 * Endpoints:
 * - POST /api/auth/login
 * - POST /api/requests
 * - POST /api/requests/:id/alerts
 * - GET  /api/donors/me
 * - GET  /api/donors/leaderboard
 * - GET  /api/inventory
 * - PUT  /api/inventory/:bloodGroup
 * - GET  /api/inventory/predictions
 */

import http from 'http';
import { URL } from 'url';
import { db } from './db.js';
import { matchDonors, predictStockoutDays, ALL_BLOOD_GROUPS } from './algorithms.js';
import {
  signJwt,
  verifyJwt,
  verifyPassword,
  validateLoginInput,
  validateEmergencyRequestInput,
  validateAlertInput,
  validateInventoryUpdate,
} from './security.js';

const PORT = process.env.PORT || 5000;
const CORS_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173', '*'];

// Twilio environment variables
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM = process.env.TWILIO_FROM || '+15005550006';

/**
 * Lightweight Express-like router and request dispatcher
 */
class ExpressApp {
  constructor() {
    this.routes = [];
    this.middlewares = [];
  }

  use(fn) {
    this.middlewares.push(fn);
  }

  addRoute(method, pathPattern, handler) {
    const keys = [];
    const regexPattern = pathPattern
      .replace(/:([a-zA-Z0-9_]+)/g, (_, key) => {
        keys.push(key);
        return '([^/]+)';
      })
      .replace(/\//g, '\\/');
    const regex = new RegExp(`^${regexPattern}$`);
    this.routes.push({ method, regex, keys, handler });
  }

  get(path, handler) { this.addRoute('GET', path, handler); }
  post(path, handler) { this.addRoute('POST', path, handler); }
  put(path, handler) { this.addRoute('PUT', path, handler); }
  delete(path, handler) { this.addRoute('DELETE', path, handler); }

  async handleRequest(req, res) {
    // Attach helper methods to res
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (data) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(data));
      return res;
    };

    // CORS Handling
    const origin = req.headers.origin || '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Credentials', 'true');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    // Parse URL and Query
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    req.path = parsedUrl.pathname;
    req.query = Object.fromEntries(parsedUrl.searchParams.entries());

    // Parse JSON body for POST/PUT
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      try {
        const bodyBuffer = [];
        for await (const chunk of req) {
          bodyBuffer.push(chunk);
        }
        const bodyStr = Buffer.concat(bodyBuffer).toString('utf8');
        req.body = bodyStr ? JSON.parse(bodyStr) : {};
      } catch (err) {
        return res.status(400).json({ error: 'Malformed JSON payload.' });
      }
    } else {
      req.body = {};
    }

    // Match route
    for (const r of this.routes) {
      if (r.method === req.method) {
        const match = req.path.match(r.regex);
        if (match) {
          req.params = {};
          r.keys.forEach((key, index) => {
            req.params[key] = decodeURIComponent(match[index + 1]);
          });

          try {
            return await r.handler(req, res);
          } catch (handlerErr) {
            console.error('Route error:', handlerErr);
            return res.status(500).json({ error: handlerErr.message || 'Internal server error.' });
          }
        }
      }
    }

    // No route found
    res.status(404).json({ error: `Cannot ${req.method} ${req.path}` });
  }

  listen(port, callback) {
    const server = http.createServer((req, res) => this.handleRequest(req, res));
    return server.listen(port, callback);
  }
}

export const app = new ExpressApp();

/**
 * Authentication Middleware Helper
 */
function requireAuth(...allowedRoles) {
  return (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Please log in again.' });
      return null;
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyJwt(token);
    if (!payload) {
      res.status(401).json({ error: 'Please log in again.' });
      return null;
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(payload.role)) {
      res.status(403).json({ error: 'Access denied: insufficient permissions.' });
      return null;
    }

    req.user = payload;
    return payload;
  };
}

// ============================================================================
// API ROUTES
// ============================================================================

// 1. Authentication: Login
app.post('/api/auth/login', (req, res) => {
  const { error, value } = validateLoginInput(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const user = db.getUserByEmail(value.email);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const isPasswordValid = verifyPassword(value.password, user.password_hash);
  if (!isPasswordValid) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const userPayload = {
    id: user.id,
    name: user.name,
    role: user.role,
    donorId: user.donor_id || null,
  };

  const token = signJwt(userPayload);
  return res.status(200).json({ token, user: userPayload });
});

// 2. Emergency Requests: Create request & get smart matches
app.post('/api/requests', (req, res) => {
  const user = requireAuth('hospital', 'admin')(req, res);
  if (!user) return;

  const { error, value } = validateEmergencyRequestInput(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const hospitalId = user.role === 'hospital' ? (user.id || 100) : 100;
  const requestId = db.createEmergencyRequest({
    hospitalId,
    bloodGroup: value.bloodGroup,
    urgency: value.urgency,
    lat: value.lat,
    lng: value.lng,
    radiusKm: value.radiusKm,
  });

  const allDonors = db.getAllDonors();
  const matches = matchDonors(allDonors, {
    bloodGroup: value.bloodGroup,
    lat: value.lat,
    lng: value.lng,
    radiusKm: value.radiusKm,
  });

  return res.status(200).json({ requestId, matches });
});

// 3. Send SMS Alerts
app.post('/api/requests/:id/alerts', async (req, res) => {
  const user = requireAuth('hospital', 'admin')(req, res);
  if (!user) return;

  const requestId = Number(req.params.id);
  const request = db.getRequestById(requestId);
  if (!request) {
    return res.status(404).json({ error: `Request #${requestId} not found.` });
  }

  const { error, value } = validateAlertInput(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const hospital = db.getHospitalById(request.hospital_id) || { name: 'LifeLink Partner Hospital' };
  const alertResults = [];

  for (const donorId of value.donorIds) {
    const donor = db.getDonorById(donorId);
    if (!donor) {
      alertResults.push({ donorId, status: 'failed', error: 'Donor not found' });
      continue;
    }

    if (!donor.phone) {
      alertResults.push({ donorId, status: 'failed', error: 'No phone number on file' });
      continue;
    }

    // Twilio SMS dispatch
    if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN) {
      try {
        // Build basic auth token
        const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');
        const smsBody = `LifeLink: ${request.blood_group} blood urgently needed at ${hospital.name}. Can you donate?`;
        const postData = new URLSearchParams({
          To: donor.phone,
          From: TWILIO_FROM,
          Body: smsBody,
        }).toString();

        const response = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Basic ${auth}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: postData,
          }
        );

        if (response.ok) {
          alertResults.push({ donorId, status: 'sent' });
        } else {
          const errData = await response.json().catch(() => ({}));
          alertResults.push({
            donorId,
            status: 'failed',
            error: errData.message || 'Twilio dispatch failed',
          });
        }
      } catch (smsErr) {
        alertResults.push({ donorId, status: 'failed', error: smsErr.message });
      }
    } else {
      // In local dev/demo environment without Twilio keys, simulate successful delivery
      alertResults.push({ donorId, status: 'sent' });
    }
  }

  // Record audit log in database
  db.recordAlerts(requestId, alertResults);

  return res.status(200).json({ sent: alertResults });
});

// 4. Donor Profile
app.get('/api/donors/me', (req, res) => {
  const user = requireAuth('donor', 'admin')(req, res);
  if (!user) return;

  const donorId = user.donorId || user.id;
  const profile = db.getDonorProfile(donorId);
  if (!profile) {
    return res.status(404).json({ error: 'No donor profile for this account.' });
  }

  return res.status(200).json(profile);
});

// 5. Leaderboard
app.get('/api/donors/leaderboard', (req, res) => {
  const board = db.getLeaderboard();
  return res.status(200).json(board);
});

// 6. Blood Inventory: Get all inventory
app.get('/api/inventory', (req, res) => {
  const user = requireAuth('hospital', 'admin')(req, res);
  if (!user) return;

  const hospitalId = user.role === 'hospital' ? (user.id || 100) : 100;
  const inventory = db.getInventory(hospitalId);
  return res.status(200).json(inventory);
});

// 7. Blood Inventory: Update units for blood group
app.put('/api/inventory/:bloodGroup', (req, res) => {
  const user = requireAuth('hospital', 'admin')(req, res);
  if (!user) return;

  const { error, value } = validateInventoryUpdate(req.params.bloodGroup, req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const hospitalId = user.role === 'hospital' ? (user.id || 100) : 100;
  const updated = db.updateInventory(hospitalId, value.bloodGroup, value.units);
  return res.status(200).json(updated);
});

// 8. Predictive Analytics: Shortage forecast (5-7 day stockout projection)
app.get('/api/inventory/predictions', (req, res) => {
  // Can be called by hospital, admin or authenticated donor
  const hospitalId = 100;
  const inventory = db.getInventory(hospitalId);
  const usageHistoryMap = db.getUsageHistoryByBloodGroup(hospitalId);

  const predictions = inventory.map(({ bloodGroup, units }) => {
    const history = usageHistoryMap[bloodGroup] || [];
    const daysUntilStockout = predictStockoutDays(units, history, 7);
    return {
      bloodGroup,
      daysUntilStockout,
    };
  });

  return res.status(200).json(predictions);
});

// Health check
app.get('/api/health', (req, res) => {
  return res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Start server function
export function startServer(port = PORT) {
  // Initialize database schema and seeds
  console.log('Initializing database...');
  db.init();
  console.log('Database initialized successfully.');

  const server = app.listen(port, () => {
    console.log(`LifeLink Backend server running on http://localhost:${port}`);
  });

  return server;
}

// Standalone execution
if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  startServer(PORT);
}
