/**
 * k6 Load Test — UnitySplit API
 *
 * Tests the critical financial paths under load:
 * 1. Auth (login)
 * 2. Group read (GET /api/groups/:id)
 * 3. Settlement calculation (GET /api/groups/:id/settle)
 * 4. Expense creation (POST /api/groups/:id/expenses)
 *
 * Run:
 *   k6 run k6/load-test.js
 *   k6 run --vus 50 --duration 60s k6/load-test.js
 *
 * Environment variables:
 *   BASE_URL      - API base URL (default: http://localhost:5000)
 *   TEST_EMAIL    - Pre-seeded test user email
 *   TEST_PASSWORD - Pre-seeded test user password
 *   TEST_GROUP_ID - Pre-seeded group ID to test against
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Gauge, Rate, Trend } from 'k6/metrics';

// ── Custom metrics ────────────────────────────────────────────────────────────
const authErrors        = new Counter('auth_errors');
const expenseCreateRate = new Rate('expense_create_success_rate');
const settlementTime    = new Trend('settlement_calculation_ms', true);

// ── Test configuration ────────────────────────────────────────────────────────
export const options = {
  stages: [
    { duration: '30s', target: 10  }, // ramp up to 10 VUs
    { duration: '60s', target: 50  }, // hold at 50 VUs
    { duration: '30s', target: 100 }, // spike to 100 VUs
    { duration: '60s', target: 50  }, // back to 50 VUs
    { duration: '30s', target: 0   }, // ramp down
  ],
  thresholds: {
    // API must respond within 500ms for 95% of requests
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    // No more than 1% of requests can fail
    http_req_failed: ['rate<0.01'],
    // Settlement endpoint specifically — must be fast (it runs the solver)
    settlement_calculation_ms: ['p(95)<300'],
    // Expense creation must succeed at least 99% of the time
    expense_create_success_rate: ['rate>0.99'],
  },
};

const BASE_URL   = __ENV.BASE_URL      || 'http://localhost:5000';
const EMAIL      = __ENV.TEST_EMAIL    || 'loadtest@unitysplit.test';
const PASSWORD   = __ENV.TEST_PASSWORD || 'LoadTest123!';
const GROUP_ID   = __ENV.TEST_GROUP_ID || '';

// ── Shared state ──────────────────────────────────────────────────────────────
let accessToken = null;
let groupId     = GROUP_ID;

// ── Setup: authenticate once ──────────────────────────────────────────────────
export function setup() {
  const res = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  const ok = check(res, {
    'login: status 200': (r) => r.status === 200,
    'login: token present': (r) => JSON.parse(r.body)?.token !== undefined,
  });

  if (!ok) {
    authErrors.add(1);
    console.error('Setup login failed:', res.status, res.body);
    return {};
  }

  const token = JSON.parse(res.body).token;
  return { token, groupId: GROUP_ID };
}

// ── Default function (runs per VU per iteration) ──────────────────────────────
export default function (data) {
  const token = data?.token;
  if (!token) return;

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  const gid = data?.groupId;
  if (!gid) {
    console.warn('No GROUP_ID set. Skipping group-specific tests.');
    sleep(1);
    return;
  }

  // ── 1. GET group details ──────────────────────────────────────────────────
  const groupRes = http.get(`${BASE_URL}/api/groups/${gid}`, { headers });
  check(groupRes, {
    'get-group: status 200': (r) => r.status === 200,
    'get-group: has transactions': (r) => JSON.parse(r.body)?.transactions !== undefined,
  });

  sleep(0.5);

  // ── 2. GET settlement calculation (runs the solver) ─────────────────────
  const settleStart = Date.now();
  const settleRes = http.get(`${BASE_URL}/api/groups/${gid}/settle`, { headers });
  settlementTime.add(Date.now() - settleStart);

  check(settleRes, {
    'settle: status 200': (r) => r.status === 200,
    'settle: has settlement array': (r) => Array.isArray(JSON.parse(r.body)?.settlement),
  });

  sleep(0.5);

  // ── 3. POST expense (20% of VUs do writes to simulate mixed load) ─────────
  if (Math.random() < 0.2) {
    const amount = (Math.random() * 500 + 10).toFixed(2);
    const expenseRes = http.post(
      `${BASE_URL}/api/groups/${gid}/expenses`,
      JSON.stringify({
        description: `k6 Load Test Expense ${Date.now()}`,
        amount:      parseFloat(amount),
        participants: [], // server should default to all members
      }),
      { headers },
    );

    const created = check(expenseRes, {
      'expense: status 201': (r) => r.status === 201,
    });
    expenseCreateRate.add(created);
  }

  // ── 4. Health check (baseline latency) ───────────────────────────────────
  const healthRes = http.get(`${BASE_URL}/health`);
  check(healthRes, {
    'health: status 200': (r) => r.status === 200,
  });

  sleep(1); // think time between iterations
}

// ── Teardown ──────────────────────────────────────────────────────────────────
export function teardown(data) {
  console.log('Load test complete.');
}
