/**
 * LifeLink Backend Automated Test Suite
 * Tests all endpoints against the API Contract and specifications.
 */

import http from 'http';
import assert from 'assert';
import { startServer } from '../src/server.js';
import { haversineDistanceKm, matchDonors, predictStockoutDays, COMPATIBLE_DONORS } from '../src/algorithms.js';

const TEST_PORT = 5001;
const BASE_URL = `http://localhost:${TEST_PORT}`;

function makeRequest(path, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const reqHeaders = { ...headers };
    let postData = null;

    if (body) {
      postData = JSON.stringify(body);
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(postData);
    }

    const req = http.request(
      url,
      {
        method,
        headers: reqHeaders,
      },
      (res) => {
        let rawData = '';
        res.on('data', (chunk) => { rawData += chunk; });
        res.on('end', () => {
          let json = {};
          try {
            json = rawData ? JSON.parse(rawData) : {};
          } catch {
            json = { raw: rawData };
          }
          resolve({ status: res.statusCode, headers: res.headers, data: json });
        });
      }
    );

    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log('--- Starting Automated Test Suite ---');
  const server = startServer(TEST_PORT);

  // Wait 500ms for server to boot
  await new Promise((r) => setTimeout(r, 500));

  let totalTests = 0;
  let passedTests = 0;

  async function test(name, fn) {
    totalTests++;
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      passedTests++;
    } catch (err) {
      console.error(`  ✗ ${name}`);
      console.error(err);
      process.exitCode = 1;
    }
  }

  try {
    // 1. Health check
    await test('GET /api/health returns 200 and healthy status', async () => {
      const res = await makeRequest('/api/health');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.status, 'healthy');
    });

    // 2. Authentication: Login
    let hospitalToken = '';
    let donorToken = '';

    await test('POST /api/auth/login succeeds with valid hospital credentials', async () => {
      const res = await makeRequest('/api/auth/login', {
        method: 'POST',
        body: { email: 'hospital@demo.com', password: 'secret' },
      });
      assert.strictEqual(res.status, 200);
      assert.ok(res.data.token, 'Token must be present');
      assert.strictEqual(res.data.user.role, 'hospital');
      assert.strictEqual(res.data.user.name, 'City General Hospital');
      hospitalToken = res.data.token;
    });

    await test('POST /api/auth/login succeeds with valid donor credentials', async () => {
      const res = await makeRequest('/api/auth/login', {
        method: 'POST',
        body: { email: 'donor@demo.com', password: 'secret' },
      });
      assert.strictEqual(res.status, 200);
      assert.ok(res.data.token, 'Token must be present');
      assert.strictEqual(res.data.user.role, 'donor');
      assert.strictEqual(res.data.user.donorId, 1);
      donorToken = res.data.token;
    });

    await test('POST /api/auth/login rejects invalid password with 401', async () => {
      const res = await makeRequest('/api/auth/login', {
        method: 'POST',
        body: { email: 'hospital@demo.com', password: 'wrongpassword' },
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.error, 'Invalid email or password.');
    });

    await test('POST /api/auth/login rejects unregistered email with 401', async () => {
      const res = await makeRequest('/api/auth/login', {
        method: 'POST',
        body: { email: 'unknown@example.com', password: 'secret' },
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.error, 'Invalid email or password.');
    });

    // 3. Smart Matching API
    let createdRequestId = null;

    await test('POST /api/requests requires authentication', async () => {
      const res = await makeRequest('/api/requests', {
        method: 'POST',
        body: { bloodGroup: 'O-', urgency: 'critical', lat: 31.634, lng: 74.872, radiusKm: 10 },
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.error, 'Please log in again.');
    });

    await test('POST /api/requests matches eligible compatible donors sorted nearest first', async () => {
      const res = await makeRequest('/api/requests', {
        method: 'POST',
        headers: { Authorization: `Bearer ${hospitalToken}` },
        body: { bloodGroup: 'O-', urgency: 'critical', lat: 31.634, lng: 74.872, radiusKm: 10 },
      });
      assert.strictEqual(res.status, 200);
      assert.ok(res.data.requestId, 'requestId must be returned');
      assert.ok(Array.isArray(res.data.matches), 'matches must be an array');
      createdRequestId = res.data.requestId;

      // Verify donor compatibility: for O-, only O- donors can donate
      for (const m of res.data.matches) {
        assert.strictEqual(m.bloodGroup, 'O-');
        assert.ok(m.daysSinceDonation >= 90, `Donor ${m.name} must have >= 90 days cooldown (has ${m.daysSinceDonation})`);
        assert.ok(m.distanceKm <= 10, `Donor ${m.name} distance must be <= 10km (has ${m.distanceKm})`);
        assert.strictEqual(m.phone, undefined, 'Phone numbers must be masked from browser');
      }

      // Check sorting by distanceKm ascending
      for (let i = 0; i < res.data.matches.length - 1; i++) {
        assert.ok(res.data.matches[i].distanceKm <= res.data.matches[i + 1].distanceKm, 'Matches must be sorted ascending by distance');
      }

      // Verify Arjun Mehta (Donor 1) is matched
      const arjun = res.data.matches.find((d) => d.donorId === 1);
      assert.ok(arjun, 'Arjun Mehta should be matched for O-');
      assert.strictEqual(arjun.name, 'Arjun Mehta');
      assert.strictEqual(arjun.bloodGroup, 'O-');
    });

    await test('POST /api/requests returns empty matches array when none in radius', async () => {
      const res = await makeRequest('/api/requests', {
        method: 'POST',
        headers: { Authorization: `Bearer ${hospitalToken}` },
        body: { bloodGroup: 'O-', urgency: 'critical', lat: 31.634, lng: 74.872, radiusKm: 0.1 },
      });
      assert.strictEqual(res.status, 200);
      assert.deepStrictEqual(res.data.matches, []);
    });

    // 4. SMS Alerts Dispatch
    await test('POST /api/requests/:id/alerts sends alerts and records audit trail', async () => {
      const res = await makeRequest(`/api/requests/${createdRequestId}/alerts`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${hospitalToken}` },
        body: { donorIds: [1, 2] },
      });
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.data.sent), 'sent must be an array');
      assert.strictEqual(res.data.sent.length, 2);
      assert.strictEqual(res.data.sent[0].donorId, 1);
      assert.strictEqual(res.data.sent[0].status, 'sent');
    });

    // 5. Donor Profile
    await test('GET /api/donors/me returns donor profile, streak, and history', async () => {
      const res = await makeRequest('/api/donors/me', {
        headers: { Authorization: `Bearer ${donorToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.donorId, 1);
      assert.strictEqual(res.data.name, 'Arjun Mehta');
      assert.strictEqual(res.data.bloodGroup, 'O-');
      assert.strictEqual(res.data.totalDonations, 6);
      assert.strictEqual(res.data.streak, 4);
      assert.ok(Array.isArray(res.data.history));
      assert.ok(res.data.history.length > 0);
      assert.ok(res.data.history[0].donatedOn);
      assert.ok(res.data.history[0].location);
    });

    // 6. Leaderboard
    await test('GET /api/donors/leaderboard returns ranked donors', async () => {
      const res = await makeRequest('/api/donors/leaderboard');
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.data));
      assert.strictEqual(res.data[0].rank, 1);
      assert.strictEqual(res.data[0].totalDonations, 12);
      assert.strictEqual(res.data[0].streak, 9);
      assert.strictEqual(res.data[0].name, 'Harpreet Bedi');
    });

    // 7. Inventory Management
    await test('GET /api/inventory returns all 8 blood groups', async () => {
      const res = await makeRequest('/api/inventory', {
        headers: { Authorization: `Bearer ${hospitalToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.data));
      assert.strictEqual(res.data.length, 8);
      const groups = res.data.map((i) => i.bloodGroup);
      for (const bg of ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']) {
        assert.ok(groups.includes(bg));
      }
    });

    await test('PUT /api/inventory/:bloodGroup updates units', async () => {
      const res = await makeRequest('/api/inventory/O-', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${hospitalToken}` },
        body: { units: 10 },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.bloodGroup, 'O-');
      assert.strictEqual(res.data.units, 10);

      // Verify update in GET
      const getRes = await makeRequest('/api/inventory', {
        headers: { Authorization: `Bearer ${hospitalToken}` },
      });
      const oMinus = getRes.data.find((i) => i.bloodGroup === 'O-');
      assert.strictEqual(oMinus.units, 10);

      // Reset back to 4 for prediction tests
      await makeRequest('/api/inventory/O-', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${hospitalToken}` },
        body: { units: 4 },
      });
    });

    await test('PUT /api/inventory/:bloodGroup rejects negative units with 400', async () => {
      const res = await makeRequest('/api/inventory/O-', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${hospitalToken}` },
        body: { units: -5 },
      });
      assert.strictEqual(res.status, 400);
      assert.ok(res.data.error);
    });

    // 8. Predictive Analytics (Moving-Average Stockout Projections)
    await test('GET /api/inventory/predictions accurately forecasts 5-to-7-day stockouts', async () => {
      const res = await makeRequest('/api/inventory/predictions');
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.data));
      assert.strictEqual(res.data.length, 8);

      const predictionMap = Object.fromEntries(res.data.map((p) => [p.bloodGroup, p.daysUntilStockout]));

      // Verify the critical predicted groups
      // O-: units = 4, avg usage = ~1.28/day -> 3 days
      assert.strictEqual(predictionMap['O-'], 3, 'O- should project 3 days until stockout');
      // B-: units = 3, avg usage = ~1.42/day -> 2 days
      assert.strictEqual(predictionMap['B-'], 2, 'B- should project 2 days until stockout');
      // A-: units = 7, avg usage = ~1.14/day -> 6 days
      assert.strictEqual(predictionMap['A-'], 6, 'A- should project 6 days until stockout');

      // Groups with adequate inventory (> 7 days) should be null (no shortage expected)
      assert.strictEqual(predictionMap['O+'], null, 'O+ should be null (healthy)');
      assert.strictEqual(predictionMap['A+'], null, 'A+ should be null (healthy)');
      assert.strictEqual(predictionMap['B+'], null, 'B+ should be null (healthy)');
      assert.strictEqual(predictionMap['AB-'], null, 'AB- should be null (healthy)');
      assert.strictEqual(predictionMap['AB+'], null, 'AB+ should be null (healthy)');
    });

  } finally {
    server.close();
  }

  console.log(`\nTest results: ${passedTests}/${totalTests} tests passed.`);
  if (passedTests === totalTests) {
    console.log('✓ ALL TESTS PASSED SUCCESSFULLY!');
  } else {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
