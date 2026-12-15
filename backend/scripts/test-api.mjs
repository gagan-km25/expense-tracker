/**
 * Integration test for the Expense Tracker API.
 *
 * Spawns its own server instance on port 5001 with an isolated throwaway
 * SQLite database, exercises the full API surface (auth, CRUD, filtering,
 * summary, validation, cross-user isolation, the admin approval workflow,
 * and the one-click email action links), then cleans up.
 *
 * Run from the backend/ directory:  npm test
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.join(__dirname, '..');
const dbPath = path.join(backendDir, 'data', `test-expenses-${Date.now()}.db`);
const PORT = 5001;
const BASE = `http://127.0.0.1:${PORT}`;

// The two seeded admin accounts (passed to the spawned server's env).
const ADMIN_1_EMAIL = 'gagan.k.m@neelitech.com';
const ADMIN_1_PASSWORD = 'admin-pass-1';
const ADMIN_2_EMAIL = 'banumathi@neelitech.com';
const ADMIN_2_PASSWORD = 'admin-pass-2';

// Fixed JWT secret shared by the test process and the spawned server, so
// the test can sign valid email-action tokens exactly like the mailer does.
const TEST_JWT_SECRET = 'test-jwt-secret-for-email-action-links';

let passed = 0;
let failed = 0;

function check(name, condition, extra = '') {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

async function api(method, url, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

/** GETs an endpoint that answers with an HTML page (email-action links). */
async function apiPage(url) {
  const res = await fetch(`${BASE}${url}`);
  return { status: res.status, text: await res.text() };
}

/** Calls the API and asserts the response status (returns the response). */
async function expectStatus(name, method, url, expected, { token, body } = {}) {
  const res = await api(method, url, { token, body });
  check(name, res.status === expected, `expected ${expected}, got ${res.status}: ${JSON.stringify(res.json)}`);
  return res;
}

// ---- local-time date helpers -------------------------------------------------
function isoOf(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

const today = isoOf(new Date());
const currentMonth = today.slice(0, 7);
const threeDaysAgo = isoOf(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000));
const futureDate = isoOf(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
const prevMonthDate = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);
const prevMonthDay = isoOf(prevMonthDate);
const prevMonth = prevMonthDay.slice(0, 7);

// ---- mirror model of user A's expenses (expected state) ----------------------
const model = new Map();

function modelSummary(month) {
  const byCategory = { Food: 0, Travel: 0, Bills: 0, Shopping: 0, Other: 0 };
  let total = 0;
  for (const e of model.values()) {
    if (e.expense_date.slice(0, 7) === month) {
      byCategory[e.category] += e.amount;
      total += e.amount;
    }
  }
  for (const key of Object.keys(byCategory)) byCategory[key] = Math.round(byCategory[key] * 100) / 100;
  return { totalSpent: Math.round(total * 100) / 100, byCategory };
}

function expectedOrder() {
  return [...model.values()]
    .sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.id - a.id)
    .map((e) => e.id);
}

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      // server not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Server did not start on port ${PORT} within 15s`);
}

async function runTests() {
  // ---- 1. Auth: User A ---------------------------------------------------
  console.log('\n[Auth]');
  const signupA = await expectStatus('signup A → 201', 'POST', '/api/auth/signup', 201, {
    body: { email: 'alice@test.local', password: 'password1' },
  });
  check('signup A returns token + user', Boolean(signupA.json?.token) && signupA.json?.user?.email === 'alice@test.local');
  check('signup response includes role user', signupA.json?.user?.role === 'user');
  const aliceId = signupA.json.user.id;

  await expectStatus('signup A again → 409 (duplicate email)', 'POST', '/api/auth/signup', 409, {
    body: { email: 'ALICE@test.local', password: 'password1' },
  });
  await expectStatus('signup with bad email → 400', 'POST', '/api/auth/signup', 400, {
    body: { email: 'not-an-email', password: 'password1' },
  });
  await expectStatus('signup with short password → 400', 'POST', '/api/auth/signup', 400, {
    body: { email: 'x@test.local', password: '123' },
  });

  const loginA = await expectStatus('login A → 200', 'POST', '/api/auth/login', 200, {
    body: { email: 'Alice@Test.Local', password: 'password1' },
  });
  const tokenA = loginA.json.token;
  check('login returns token + user', Boolean(tokenA) && loginA.json.user.id === aliceId);

  await expectStatus('login A with wrong password → 401', 'POST', '/api/auth/login', 401, {
    body: { email: 'alice@test.local', password: 'wrong' },
  });

  // ---- 2. Access control -------------------------------------------------
  console.log('\n[Access control]');
  await expectStatus('GET expenses without token → 401', 'GET', '/api/expenses', 401);
  await expectStatus('POST expense without token → 401', 'POST', '/api/expenses', 401, {
    body: { amount: 1, category: 'Food', expense_date: today },
  });
  await expectStatus('GET expenses with garbage token → 401', 'GET', '/api/expenses', 401, {
    token: 'not-a-real-token',
  });
  await expectStatus('GET summary without token → 401', 'GET', '/api/expenses/summary', 401);

  // ---- 3. Create expenses ------------------------------------------------
  console.log('\n[Create]');
  const e1 = await expectStatus('POST expense (Food, today) → 201', 'POST', '/api/expenses', 201, {
    token: tokenA,
    body: { amount: 19.5, category: 'Food', description: 'Lunch', expense_date: today },
  });
  check('created expense reflects body', e1.json.amount === 19.5 && e1.json.category === 'Food' && e1.json.description === 'Lunch' && e1.json.expense_date === today);
  check('created expense starts as pending', e1.json?.status === 'pending');
  model.set(e1.json.id, { id: e1.json.id, amount: 19.5, category: 'Food', description: 'Lunch', expense_date: today });

  const e2 = await expectStatus('POST expense (Travel, 3 days ago) → 201', 'POST', '/api/expenses', 201, {
    token: tokenA,
    body: { amount: 42, category: 'Travel', description: 'Train ticket', expense_date: threeDaysAgo },
  });
  model.set(e2.json.id, { id: e2.json.id, amount: 42, category: 'Travel', description: 'Train ticket', expense_date: threeDaysAgo });

  const e3 = await expectStatus('POST expense (Bills, prev month) → 201', 'POST', '/api/expenses', 201, {
    token: tokenA,
    body: { amount: 100, category: 'Bills', description: 'Internet', expense_date: prevMonthDay },
  });
  model.set(e3.json.id, { id: e3.json.id, amount: 100, category: 'Bills', description: 'Internet', expense_date: prevMonthDay });

  // Sneak a spoofed user_id into the body — server must ignore it.
  const e4 = await expectStatus('POST expense with spoofed user_id in body → 201', 'POST', '/api/expenses', 201, {
    token: tokenA,
    body: { amount: 7.25, category: 'Shopping', description: 'Notebook', expense_date: today, user_id: 999 },
  });
  check('created expense belongs to A (user_id ignored from body)', e4.json.user_id === aliceId, `got user_id ${e4.json?.user_id}`);
  model.set(e4.json.id, { id: e4.json.id, amount: 7.25, category: 'Shopping', description: 'Notebook', expense_date: today });

  // ---- 4. Validation failures (must not create anything) ------------------
  console.log('\n[Validation: create]');
  const invalidPosts = [
    ['negative amount → 400', { amount: -5, category: 'Food', expense_date: today }],
    ['zero amount → 400', { amount: 0, category: 'Food', expense_date: today }],
    ['non-numeric amount → 400', { amount: 'abc', category: 'Food', expense_date: today }],
    ['missing amount → 400', { category: 'Food', expense_date: today }],
    ['boolean amount → 400', { amount: true, category: 'Food', expense_date: today }],
    ['future date → 400', { amount: 10, category: 'Food', expense_date: futureDate }],
    ['impossible date 2026-02-30 → 400', { amount: 10, category: 'Food', expense_date: '2026-02-30' }],
    ['badly formatted date → 400', { amount: 10, category: 'Food', expense_date: '12/05/2026' }],
    ['invalid category → 400', { amount: 10, category: 'Groceries', expense_date: today }],
    ['missing category → 400', { amount: 10, expense_date: today }],
    ['empty body → 400', {}],
  ];
  for (const [name, body] of invalidPosts) {
    await expectStatus(`POST ${name}`, 'POST', '/api/expenses', 400, { token: tokenA, body });
  }
  const errSample = await api('POST', '/api/expenses', { token: tokenA, body: { amount: -5, category: 'Food', expense_date: futureDate } });
  check('errors are friendly JSON { error: "..." }', typeof errSample.json?.error === 'string' && errSample.json.error.includes('greater than zero') && errSample.json.error.includes('future'));

  const listAfterInvalid = await expectStatus('list still has 4 after failed creates', 'GET', '/api/expenses', 200, { token: tokenA });
  check('failed creates changed nothing', listAfterInvalid.json.length === model.size, `expected ${model.size}, got ${listAfterInvalid.json.length}`);

  // ---- 5. List ordering ---------------------------------------------------
  console.log('\n[List]');
  const listA = await expectStatus('GET expenses → 200', 'GET', '/api/expenses', 200, { token: tokenA });
  check('list is newest first (expense_date DESC, id DESC)',
    JSON.stringify(listA.json.map((e) => e.id)) === JSON.stringify(expectedOrder()),
    `expected [${expectedOrder()}], got [${listA.json.map((e) => e.id)}]`);
  check('list fields match model',
    listA.json.every((e) => {
      const m = model.get(e.id);
      return m && e.amount === m.amount && e.category === m.category && e.description === m.description && e.expense_date === m.expense_date;
    }));
  check('list is a plain array', Array.isArray(listA.json));

  // ---- 6. Filtering --------------------------------------------------------
  console.log('\n[Filters]');
  const byCat = await expectStatus('filter category=Food', 'GET', '/api/expenses?category=Food', 200, { token: tokenA });
  check('category filter returns only Food', byCat.json.length === 1 && byCat.json[0].id === e1.json.id);
  await expectStatus('filter category=Nope → 400', 'GET', '/api/expenses?category=Nope', 400, { token: tokenA });

  const fromToday = await expectStatus('filter startDate=today', 'GET', `/api/expenses?startDate=${today}`, 200, { token: tokenA });
  check('startDate filter keeps only today+ expenses',
    fromToday.json.every((e) => e.expense_date >= today) && fromToday.json.length === [...model.values()].filter((e) => e.expense_date >= today).length);
  await expectStatus('filter startDate=2026-02-30 → 400 (invalid date)', 'GET', '/api/expenses?startDate=2026-02-30', 400, { token: tokenA });
  await expectStatus('filter start > end → 400', 'GET', `/api/expenses?startDate=${threeDaysAgo}&endDate=${prevMonthDay}`, 400, { token: tokenA });

  const combined = await expectStatus('combined filters (category + range)', 'GET', `/api/expenses?category=Shopping&startDate=${today}&endDate=${today}`, 200, { token: tokenA });
  check('combined filter returns the Shopping expense from today', combined.json.length === 1 && combined.json[0].id === e4.json.id);

  // ---- 7. Summary -----------------------------------------------------------
  console.log('\n[Summary]');
  const summary = await expectStatus('GET summary (current month) → 200', 'GET', '/api/expenses/summary', 200, { token: tokenA });
  const expectedNow = modelSummary(currentMonth);
  check('summary month is current month', summary.json.month === currentMonth);
  check('summary totalSpent is correct', summary.json.totalSpent === expectedNow.totalSpent, `expected ${expectedNow.totalSpent}, got ${summary.json?.totalSpent}`);
  check('summary byCategory is correct', JSON.stringify(summary.json.byCategory) === JSON.stringify(expectedNow.byCategory), `expected ${JSON.stringify(expectedNow.byCategory)}, got ${JSON.stringify(summary.json?.byCategory)}`);

  const summaryPrev = await expectStatus('GET summary ?month=prev month → 200', 'GET', `/api/expenses/summary?month=${prevMonth}`, 200, { token: tokenA });
  const expectedPrev = modelSummary(prevMonth);
  check('prev-month summary is correct',
    summaryPrev.json.month === prevMonth && summaryPrev.json.totalSpent === expectedPrev.totalSpent &&
      JSON.stringify(summaryPrev.json.byCategory) === JSON.stringify(expectedPrev.byCategory),
    `expected total ${expectedPrev.totalSpent}, got ${summaryPrev.json?.totalSpent}`);
  await expectStatus('GET summary ?month=2026-13 → 400', 'GET', '/api/expenses/summary?month=2026-13', 400, { token: tokenA });
  await expectStatus('GET summary ?month=banana → 400', 'GET', '/api/expenses/summary?month=banana', 400, { token: tokenA });

  // ---- 8. Update -------------------------------------------------------------
  console.log('\n[Update]');
  const put = await expectStatus('PUT expense → 200', 'PUT', `/api/expenses/${e2.json.id}`, 200, {
    token: tokenA,
    body: { amount: 50, category: 'Travel', description: 'Train + metro', expense_date: threeDaysAgo },
  });
  check('PUT returns updated values', put.json.amount === 50 && put.json.description === 'Train + metro');
  model.set(e2.json.id, { id: e2.json.id, amount: 50, category: 'Travel', description: 'Train + metro', expense_date: threeDaysAgo });

  await expectStatus('PUT with negative amount → 400', 'PUT', `/api/expenses/${e2.json.id}`, 400, {
    token: tokenA,
    body: { amount: -1, category: 'Travel', description: 'Nope', expense_date: threeDaysAgo },
  });
  const afterBadPut = await api('GET', '/api/expenses', { token: tokenA });
  check('rejected PUT did not modify the expense', afterBadPut.json.find((e) => e.id === e2.json.id).amount === 50);

  await expectStatus('PUT nonexistent id → 404', 'PUT', '/api/expenses/999999999', 404, {
    token: tokenA,
    body: { amount: 10, category: 'Food', expense_date: today },
  });
  await expectStatus('PUT invalid id format → 400', 'PUT', '/api/expenses/abc', 400, {
    token: tokenA,
    body: { amount: 10, category: 'Food', expense_date: today },
  });

  // ---- 9. Delete --------------------------------------------------------------
  console.log('\n[Delete]');
  await expectStatus('DELETE expense → 200', 'DELETE', `/api/expenses/${e4.json.id}`, 200, { token: tokenA });
  model.delete(e4.json.id);
  await expectStatus('DELETE same expense again → 404', 'DELETE', `/api/expenses/${e4.json.id}`, 404, { token: tokenA });
  const listAfterDelete = await api('GET', '/api/expenses', { token: tokenA });
  check('deleted expense is gone', !listAfterDelete.json.some((e) => e.id === e4.json.id) && listAfterDelete.json.length === model.size);
  await expectStatus('DELETE nonexistent id → 404', 'DELETE', '/api/expenses/999999999', 404, { token: tokenA });

  // ---- 10. Summary reflects mutations ------------------------------------------
  const summaryAfter = await expectStatus('summary after update + delete → 200', 'GET', '/api/expenses/summary', 200, { token: tokenA });
  const expectedAfter = modelSummary(currentMonth);
  check('summary reflects mutations', summaryAfter.json.totalSpent === expectedAfter.totalSpent,
    `expected ${expectedAfter.totalSpent}, got ${summaryAfter.json?.totalSpent}`);

  // ---- 11. User isolation: User B ----------------------------------------------
  console.log('\n[User isolation]');
  const signupB = await expectStatus('signup B → 201', 'POST', '/api/auth/signup', 201, {
    body: { email: 'bob@test.local', password: 'password2' },
  });
  const tokenB = signupB.json.token;
  check('B has a different id than A', signupB.json.user.id !== aliceId);

  const listB = await expectStatus("GET B's expenses → 200 (empty)", 'GET', '/api/expenses', 200, { token: tokenB });
  check("B sees none of A's expenses", Array.isArray(listB.json) && listB.json.length === 0);

  const summaryB = await expectStatus("GET B's summary → 200", 'GET', '/api/expenses/summary', 200, { token: tokenB });
  check("B's summary is zeroed", summaryB.json.totalSpent === 0 && Object.values(summaryB.json.byCategory).every((v) => v === 0));

  await expectStatus("B updating A's expense → 404", 'PUT', `/api/expenses/${e1.json.id}`, 404, {
    token: tokenB,
    body: { amount: 999, category: 'Other', description: 'hijack', expense_date: today },
  });
  await expectStatus("B deleting A's expense → 404", 'DELETE', `/api/expenses/${e1.json.id}`, 404, { token: tokenB });

  const listAFinal = await api('GET', '/api/expenses', { token: tokenA });
  check("A's expenses are untouched after B's attempts", listAFinal.json.length === model.size && listAFinal.json.some((e) => e.id === e1.json.id && e.amount === 19.5));

  const postB = await expectStatus('B can create own expense → 201', 'POST', '/api/expenses', 201, {
    token: tokenB,
    body: { amount: 5, category: 'Other', description: '', expense_date: today },
  });
  const listB2 = await api('GET', '/api/expenses', { token: tokenB });
  check('B sees only their own expense', listB2.json.length === 1 && listB2.json[0].id === postB.json.id);
  const listAFinal2 = await api('GET', '/api/expenses', { token: tokenA });
  check("B's expense is invisible to A", listAFinal2.json.length === model.size && !listAFinal2.json.some((e) => e.id === postB.json.id));

  // ---- 12. Admin approval workflow ------------------------------------------
  console.log('\n[Admin]');
  await expectStatus('GET /api/admin/expenses without token → 401', 'GET', '/api/admin/expenses', 401);
  await expectStatus('GET /api/admin/expenses as normal user → 403', 'GET', '/api/admin/expenses', 403, {
    token: tokenA,
  });
  await expectStatus('PATCH approve as normal user → 403', 'PATCH', `/api/admin/expenses/${e1.json.id}/approve`, 403, {
    token: tokenA,
  });

  const admin1Login = await expectStatus('admin 1 login → 200', 'POST', '/api/auth/login', 200, {
    body: { email: ADMIN_1_EMAIL, password: ADMIN_1_PASSWORD },
  });
  const tokenAdmin1 = admin1Login.json.token;
  check('admin 1 response carries role admin', admin1Login.json?.user?.role === 'admin');

  const admin2Login = await expectStatus('admin 2 login → 200', 'POST', '/api/auth/login', 200, {
    body: { email: ADMIN_2_EMAIL, password: ADMIN_2_PASSWORD },
  });
  const tokenAdmin2 = admin2Login.json.token;
  check('admin 2 response carries role admin', admin2Login.json?.user?.role === 'admin');

  const expectedAdminRows = model.size + 1; // A's remaining expenses + B's one
  const adminList1 = await expectStatus('admin 1 lists all expenses → 200', 'GET', '/api/admin/expenses', 200, { token: tokenAdmin1 });
  const adminList2 = await expectStatus('admin 2 lists all expenses → 200', 'GET', '/api/admin/expenses', 200, { token: tokenAdmin2 });
  check(
    'both admins see every expense (A + B)',
    adminList1.json.length === expectedAdminRows && adminList2.json.length === expectedAdminRows,
    `expected ${expectedAdminRows}, got ${adminList1.json.length} / ${adminList2.json.length}`
  );
  const adminEmails = new Set(adminList1.json.map((e) => e.user_email));
  check('admin list shows both users with their emails', adminEmails.has('alice@test.local') && adminEmails.has('bob@test.local'));
  check(
    'admin rows carry status and are unreviewed',
    adminList1.json.every((e) => ['pending', 'approved', 'rejected'].includes(e.status)) &&
      adminList1.json.every((e) => e.reviewed_by == null)
  );

  const pendingList = await expectStatus('filter status=pending → 200', 'GET', '/api/admin/expenses?status=pending', 200, { token: tokenAdmin1 });
  check('pending filter returns only pending rows', pendingList.json.length === expectedAdminRows && pendingList.json.every((e) => e.status === 'pending'));
  await expectStatus('filter status=banana → 400', 'GET', '/api/admin/expenses?status=banana', 400, { token: tokenAdmin1 });

  const approvedRow = await expectStatus('admin 1 approves A expense → 200', 'PATCH', `/api/admin/expenses/${e1.json.id}/approve`, 200, { token: tokenAdmin1 });
  check('approved row has status approved', approvedRow.json?.status === 'approved');
  check('reviewed_by records admin 1', approvedRow.json?.reviewed_by === admin1Login.json.user.id);
  check('reviewed_by_email is admin 1 email', approvedRow.json?.reviewed_by_email === ADMIN_1_EMAIL);
  check('reviewed_at is stamped', typeof approvedRow.json?.reviewed_at === 'string' && approvedRow.json.reviewed_at.length > 0);

  const rejectedRow = await expectStatus('admin 2 rejects B expense → 200', 'PATCH', `/api/admin/expenses/${postB.json.id}/reject`, 200, { token: tokenAdmin2 });
  check('rejected row has status rejected', rejectedRow.json?.status === 'rejected');
  check('reviewed_by records admin 2', rejectedRow.json?.reviewed_by === admin2Login.json.user.id);
  check('reviewed_by_email is admin 2 email', rejectedRow.json?.reviewed_by_email === ADMIN_2_EMAIL);

  const approvedOnly = await expectStatus('filter status=approved → 200', 'GET', '/api/admin/expenses?status=approved', 200, { token: tokenAdmin2 });
  check('approved filter returns exactly the approved expense', approvedOnly.json.length === 1 && approvedOnly.json[0].id === e1.json.id);

  await expectStatus('user PUT approved expense → 403', 'PUT', `/api/expenses/${e1.json.id}`, 403, {
    token: tokenA,
    body: { amount: 25, category: 'Food', description: 'locked edit', expense_date: today },
  });
  await expectStatus('user DELETE approved expense → 403', 'DELETE', `/api/expenses/${e1.json.id}`, 403, { token: tokenA });
  const afterLock = await api('GET', '/api/expenses', { token: tokenA });
  const lockedRow = afterLock.json.find((e) => e.id === e1.json.id);
  check(
    'approved expense is unchanged after the 403s',
    Boolean(lockedRow) && lockedRow.amount === 19.5 && lockedRow.description === 'Lunch' && lockedRow.status === 'approved'
  );
  check('user list rows carry status', afterLock.json.every((e) => ['pending', 'approved', 'rejected'].includes(e.status)));

  await expectStatus('PATCH approve nonexistent id → 404', 'PATCH', '/api/admin/expenses/999999999/approve', 404, { token: tokenAdmin1 });
  await expectStatus('PATCH reject invalid id → 400', 'PATCH', '/api/admin/expenses/abc/reject', 400, { token: tokenAdmin1 });

  // ---- 13. One-click email action links --------------------------------------
  console.log('\n[Email actions]');
  const e5 = await expectStatus('POST expense for email action → 201', 'POST', '/api/expenses', 201, {
    token: tokenA,
    body: { amount: 88.25, category: 'Other', description: 'Email action expense', expense_date: today },
  });

  const approveToken = jwt.sign(
    { expenseId: e5.json.id, action: 'approve', adminEmail: ADMIN_1_EMAIL, purpose: 'email_action' },
    TEST_JWT_SECRET,
    { expiresIn: '7d' }
  );
  const approvePage = await apiPage(
    `/api/admin/expenses/email-action?token=${encodeURIComponent(approveToken)}`
  );
  check(
    'email-action link approves the expense → 200 HTML page',
    approvePage.status === 200 && approvePage.text.includes('Approved'),
    `status ${approvePage.status}`
  );
  check(
    'confirmation page shows the INR amount and submitter',
    approvePage.text.includes('₹88.25') && approvePage.text.includes('alice@test.local')
  );

  const e5Row = (await api('GET', '/api/admin/expenses', { token: tokenAdmin1 })).json.find(
    (e) => e.id === e5.json.id
  );
  check(
    'email action recorded reviewed_by as admin 1',
    e5Row?.status === 'approved' &&
      e5Row?.reviewed_by === admin1Login.json.user.id &&
      e5Row?.reviewed_by_email === ADMIN_1_EMAIL
  );

  const secondClick = await apiPage(
    `/api/admin/expenses/email-action?token=${encodeURIComponent(approveToken)}`
  );
  check(
    'clicking an already-approved link shows an already-reviewed page',
    secondClick.status === 200 && /already/i.test(secondClick.text)
  );
  const e5Again = (await api('GET', '/api/admin/expenses', { token: tokenAdmin1 })).json.find(
    (e) => e.id === e5.json.id
  );
  check(
    'already-approved page made no changes',
    e5Again?.status === 'approved' && e5Again?.reviewed_by === admin1Login.json.user.id
  );

  const e6 = await expectStatus('POST expense for email reject → 201', 'POST', '/api/expenses', 201, {
    token: tokenA,
    body: { amount: 12.5, category: 'Bills', description: 'Email reject expense', expense_date: threeDaysAgo },
  });
  const rejectToken = jwt.sign(
    { expenseId: e6.json.id, action: 'reject', adminEmail: ADMIN_2_EMAIL, purpose: 'email_action' },
    TEST_JWT_SECRET,
    { expiresIn: '7d' }
  );
  const rejectPage = await apiPage(
    `/api/admin/expenses/email-action?token=${encodeURIComponent(rejectToken)}`
  );
  check(
    'email-action link rejects the expense → 200 HTML page',
    rejectPage.status === 200 && rejectPage.text.includes('Rejected')
  );
  const e6Row = (await api('GET', '/api/admin/expenses', { token: tokenAdmin2 })).json.find(
    (e) => e.id === e6.json.id
  );
  check(
    'email reject recorded reviewed_by as admin 2',
    e6Row?.status === 'rejected' &&
      e6Row?.reviewed_by === admin2Login.json.user.id &&
      e6Row?.reviewed_by_email === ADMIN_2_EMAIL
  );

  const noToken = await apiPage('/api/admin/expenses/email-action');
  check('email-action without a token → 400 page', noToken.status === 400);

  const garbage = await apiPage('/api/admin/expenses/email-action?token=not-a-real-token');
  check('email-action with a garbage token → 401 page', garbage.status === 401);

  const tampered = await apiPage(
    `/api/admin/expenses/email-action?token=${encodeURIComponent(approveToken.slice(0, -6) + 'AAAAAA')}`
  );
  check('email-action with a tampered token → 401 page', tampered.status === 401);

  const wrongPurposeToken = jwt.sign(
    { expenseId: e5.json.id, action: 'approve', adminEmail: ADMIN_1_EMAIL, purpose: 'other-purpose' },
    TEST_JWT_SECRET
  );
  const wrongPurpose = await apiPage(
    `/api/admin/expenses/email-action?token=${encodeURIComponent(wrongPurposeToken)}`
  );
  check('email-action with a wrong-purpose token → 400 page', wrongPurpose.status === 400);

  const nonAdminToken = jwt.sign(
    { expenseId: e5.json.id, action: 'approve', adminEmail: 'alice@test.local', purpose: 'email_action' },
    TEST_JWT_SECRET
  );
  const nonAdmin = await apiPage(
    `/api/admin/expenses/email-action?token=${encodeURIComponent(nonAdminToken)}`
  );
  check('email-action for a non-admin account → 401 page', nonAdmin.status === 401);

  const expiredToken = jwt.sign(
    { expenseId: e5.json.id, action: 'approve', adminEmail: ADMIN_1_EMAIL, purpose: 'email_action' },
    TEST_JWT_SECRET,
    { expiresIn: -3600 }
  );
  const expired = await apiPage(
    `/api/admin/expenses/email-action?token=${encodeURIComponent(expiredToken)}`
  );
  check('email-action with an expired token → 401 page', expired.status === 401);
}

const child = spawn(process.execPath, ['src/server.js'], {
  cwd: backendDir,
  env: {
    ...process.env,
    PORT: String(PORT),
    DB_PATH: dbPath,
    // Seed the two admins with test-only credentials in the throwaway DB.
    ADMIN_1_EMAIL,
    ADMIN_1_PASSWORD,
    ADMIN_2_EMAIL,
    ADMIN_2_PASSWORD,
    // Fixed secret shared with the test process (which signs email-action
    // tokens itself); dotenv does not override keys that are already set.
    JWT_SECRET: TEST_JWT_SECRET,
    // Keep the test run hermetic: never send real email. The mailer skips
    // while SMTP_USER/SMTP_PASS are empty, and dotenv does not override
    // keys that are already set here.
    SMTP_USER: '',
    SMTP_PASS: '',
  },
  stdio: 'ignore',
});

try {
  await waitForServer();
  await runTests();
} catch (err) {
  failed += 1;
  console.error('\nTest run crashed:', err);
} finally {
  child.kill();
  await new Promise((resolve) => setTimeout(resolve, 500));
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    fs.rmSync(dbPath + suffix, { force: true });
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed > 0 ? 1 : 0;
}
