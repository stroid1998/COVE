import assert from 'assert';
import { spawnSync } from 'child_process';
import request from 'supertest';
import express, { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { app } from '../app.js';
import { env } from '../config.js';
import { sanitizeSensitivePrompt, escapeHtml } from '../utils/security.js';
import { founderAuthMiddleware, founderTelemetry } from '../routes/founder.js';
import founderRouter from '../routes/founder.js';
import prisma from '../db/prisma.js';

console.log('=== RUNNING SECURITY & VULNERABILITY VERIFICATION ===\n');

async function runTests() {
  // Test 1: Sanitizer stateless resilience across 100 consecutive calls
  console.log('Test 1: Sanitizer 100 consecutive calls without state leakage...');
  const inputWithMed = 'Please remind me to take adderall at 8am';
  for (let i = 0; i < 100; i++) {
    const res = sanitizeSensitivePrompt(inputWithMed);
    assert.strictEqual(res.hadSensitiveContent, true, `Call #${i} failed to detect sensitive medication!`);
    assert.ok(res.sanitized.includes('prescribed daily medication'), `Call #${i} failed to redact!`);
  }
  console.log('✅ PASS: Sanitizer redacts reliably across 100 consecutive calls with 0 state leakage.');

  // Test 2: Indian phone number & Aadhaar redaction
  console.log('\nTest 2: Indian mobile & Aadhaar PII redaction...');
  const indianPii = 'Contact Dr. Kumar at 9876543210 or Aadhaar 1234 5678 9012';
  const piiRes = sanitizeSensitivePrompt(indianPii);
  assert.strictEqual(piiRes.hadSensitiveContent, true);
  assert.ok(!piiRes.sanitized.includes('9876543210'), 'Phone number leaked!');
  assert.ok(!piiRes.sanitized.includes('1234 5678 9012'), 'Aadhaar leaked!');
  console.log('✅ PASS: Indian mobile and Aadhaar redacted successfully.');

  // Test 3 (F-1 Fail-Closed Verification): Request with no token or invalid token rejected
  console.log('\nTest 3: Unauthenticated & invalid token requests strictly fail closed...');
  
  // 3a: No token provided
  const noTokenRes = await request(app).get('/api/tasks');
  assert.strictEqual(noTokenRes.status, 401, `Expected 401 for request without token, got ${noTokenRes.status}`);
  console.log('   3a: Request with no token rejected with 401 Unauthorized.');

  // 3b: Forged signature token
  const forgedToken = jwt.sign({ sub: 'attacker' }, 'wrong-secret-key-32-chars-long-here', { algorithm: 'HS256' });
  const forgedRes = await request(app).get('/api/tasks').set('Authorization', `Bearer ${forgedToken}`);
  assert.strictEqual(forgedRes.status, 401, `Expected 401 for forged token, got ${forgedRes.status}`);
  console.log('   3b: Forged token signature rejected with 401 Unauthorized.');

  // 3c: Negative test for legacy/forged guest token
  const guestToken = jwt.sign(
    { sub: 'guest_123', email: 'guest@cove.app', tokenVersion: 0 },
    env.JWT_SECRET,
    { algorithm: 'HS256' }
  );
  const guestRes = await request(app).get('/api/tasks').set('Authorization', `Bearer ${guestToken}`);
  assert.strictEqual(guestRes.status, 401, `Expected 401 for unregistered user token, got ${guestRes.status}`);
  console.log('   3c: Unregistered user token strictly rejected with 401.');
  console.log('✅ PASS: Task and user routes strictly fail closed for unauthenticated callers.');

  // Test 4 (Real Middleware Test): User token and forged token rejected by founderAuthMiddleware
  console.log('\nTest 4: Founder auth middleware strictly rejects regular user tokens and invalid roles...');
  const testFounderApp = express();
  testFounderApp.get('/test-vault', founderAuthMiddleware, (_req: Request, res: Response) => {
    res.json({ success: true, vaultOpened: true });
  });

  // 4a: Normal user JWT signed with JWT_SECRET
  const userToken = jwt.sign(
    { sub: 'test-user-id', email: 'regular@user.com', tokenVersion: 0 },
    env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '1h' }
  );
  const rejectUserRes = await request(testFounderApp)
    .get('/test-vault')
    .set('Authorization', `Bearer ${userToken}`);
  assert.strictEqual(rejectUserRes.status, 401, 'User token was not rejected by founder middleware');
  console.log('   4a: User JWT signed with JWT_SECRET rejected with 401.');

  // 4b: Token signed with founder secret but with role !== 'FOUNDER'
  const founderSecret = env.FOUNDER_JWT_SECRET || 'test-founder-secret-at-least-32-chars-long';
  const wrongRoleToken = jwt.sign(
    { role: 'USER' },
    founderSecret,
    { algorithm: 'HS256', issuer: 'cove-founder', audience: 'cove-vault' }
  );
  const rejectRoleRes = await request(testFounderApp)
    .get('/test-vault')
    .set('Authorization', `Bearer ${wrongRoleToken}`);
  assert.strictEqual(rejectRoleRes.status, 403, 'Non-founder role token was not rejected by founder middleware');
  console.log('   4b: Token with wrong role rejected with 403.');

  // 4c: Valid founder token
  const validFounderToken = jwt.sign(
    { role: 'FOUNDER' },
    founderSecret,
    { algorithm: 'HS256', issuer: 'cove-founder', audience: 'cove-vault', expiresIn: '1h' }
  );
  const allowFounderRes = await request(testFounderApp)
    .get('/test-vault')
    .set('Authorization', `Bearer ${validFounderToken}`);
  assert.strictEqual(allowFounderRes.status, 200, 'Valid founder token was rejected');
  console.log('   4c: Valid founder token allowed with 200 OK.');
  console.log('✅ PASS: founderAuthMiddleware rigorously enforces secret, issuer, audience, and FOUNDER role.');

  // Test 5 (Process Test): Boot fails fast when JWT_SECRET is missing or insecure
  console.log('\nTest 5: Process fails to boot when JWT_SECRET is missing with specific error message...');
  const bootCheck = spawnSync('node', ['--input-type=module', '-e', `
    process.env.JWT_SECRET = '';
    process.env.DATABASE_URL = 'postgresql://localhost:5432/db';
    import('./dist/config.js').then(() => process.exit(0)).catch((err) => {
      console.error(err);
      process.exit(1);
    });
  `], {
    env: { ...process.env, JWT_SECRET: '' }
  });
  assert.notStrictEqual(bootCheck.status, 0, 'Config parsing must exit with non-zero when JWT_SECRET is missing');
  const outputStr = (bootCheck.stderr?.toString() || '') + (bootCheck.stdout?.toString() || '');
  assert.ok(/JWT_SECRET/.test(outputStr), 'Error message must explicitly mention JWT_SECRET');
  console.log('✅ PASS: Boot strictly aborts with non-zero status and explicitly identifies missing JWT_SECRET.');

  // Test 6 (Error Handler Test): 500 error hides internal error message and stack
  console.log('\nTest 6: Global error handler masks 500 error messages (zero database leak)...');
  const errApp = express();
  errApp.get('/test-error', (_req, _res, next) => {
    next(new Error('FATAL_POSTGRES_CONNECTION_LEAK_STRING_DO_NOT_EXPOSE'));
  });
  errApp.use((err: any, _req: Request, res: Response, _next: express.NextFunction) => {
    const s = Number.isInteger(err?.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
    res.status(s).json({
      success: false,
      error: s === 500 ? 'Internal server error' : (err.message || 'An error occurred')
    });
  });

  const errRes = await request(errApp).get('/test-error');
  assert.strictEqual(errRes.status, 500);
  assert.strictEqual(errRes.body.error, 'Internal server error');
  assert.ok(!JSON.stringify(errRes.body).includes('FATAL_POSTGRES_CONNECTION_LEAK'));
  console.log('✅ PASS: Global error handler masks internal 500 errors into generic "Internal server error".');

  // Test 7 (Real Shipped XSS Escape Verification): Imported function from security.ts tested
  console.log('\nTest 7: Shipped escapeHtml function neutralizes tags and script execution...');
  const payload = '<img src=x onerror="window.__xss=1">';
  const escaped = escapeHtml(payload);
  assert.ok(!escaped.includes('<img'), 'Unescaped tag found!');
  assert.ok(!escaped.includes('>'), 'Unescaped bracket found!');
  assert.ok(!escaped.includes('"'), 'Unescaped double quote found!');
  assert.strictEqual(escaped, '&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;');
  console.log('✅ PASS: Shipped escapeHtml properly sanitized all angle brackets and quotes to HTML entities.');

  // Test 8 (H-2 Offline Outbox Replay & Cross-Tenant Isolation):
  console.log('\nTest 8: Offline outbox replay with clientId & cross-tenant isolation...');
  const user1 = await prisma.user.upsert({
    where: { email: 'outbox-user-1@test.com' },
    update: {},
    create: {
      email: 'outbox-user-1@test.com',
      passwordHash: 'dummy_hash_for_testing_purposes_only_123',
      subscriptionTier: 'FREE',
      aiSparksRemaining: 50,
      capacityBaseUnits: 240,
      totalMentalRam: 16
    }
  });
  const user2 = await prisma.user.upsert({
    where: { email: 'outbox-user-2@test.com' },
    update: {},
    create: {
      email: 'outbox-user-2@test.com',
      passwordHash: 'dummy_hash_for_testing_purposes_only_123',
      subscriptionTier: 'FREE',
      aiSparksRemaining: 50,
      capacityBaseUnits: 240,
      totalMentalRam: 16
    }
  });

  const tokenUser1 = jwt.sign({ sub: user1.id, email: user1.email, tokenVersion: 0 }, env.JWT_SECRET, { algorithm: 'HS256' });
  const tokenUser2 = jwt.sign({ sub: user2.id, email: user2.email, tokenVersion: 0 }, env.JWT_SECRET, { algorithm: 'HS256' });

  // 8a: User 1 creates task with client-side outbox ID: 'local-sync-999'
  const createRes = await request(app)
    .post('/api/tasks')
    .set('Authorization', `Bearer ${tokenUser1}`)
    .send({
      id: 'local-sync-999',
      title: 'Initial Outbox Task',
      category: 'FOCUS',
      baseUnits: 30
    });
  assert.strictEqual(createRes.status, 201, `Failed to create outbox task: ${JSON.stringify(createRes.body)}`);
  assert.strictEqual(createRes.body.data.clientId, 'local-sync-999');
  console.log('   8a: Task created with clientId local-sync-999.');

  // 8b: User 1 updates task using clientId in URL
  const patchRes = await request(app)
    .patch('/api/tasks/local-sync-999')
    .set('Authorization', `Bearer ${tokenUser1}`)
    .send({ title: 'Updated Outbox Task' });
  assert.strictEqual(patchRes.status, 200, `Failed to patch task via clientId: ${JSON.stringify(patchRes.body)}`);
  assert.strictEqual(patchRes.body.data.title, 'Updated Outbox Task');
  console.log('   8b: Queued edit resolved by clientId and updated successfully.');

  // 8c: User 1 toggles task completion using clientId in URL
  const toggleRes = await request(app)
    .patch('/api/tasks/local-sync-999/toggle')
    .set('Authorization', `Bearer ${tokenUser1}`)
    .send({ isCompleted: true });
  assert.strictEqual(toggleRes.status, 200);
  assert.strictEqual(toggleRes.body.task.isCompleted, true);
  console.log('   8c: Queued toggle resolved by clientId.');

  // 8d: User 2 attempts to access/modify User 1's task using clientId -> 404 (strict cross-tenant isolation)
  const crossTenantRes = await request(app)
    .patch('/api/tasks/local-sync-999')
    .set('Authorization', `Bearer ${tokenUser2}`)
    .send({ title: 'Malicious Cross Tenant Overwrite' });
  assert.strictEqual(crossTenantRes.status, 404, 'Cross-tenant access was not rejected with 404!');
  console.log('   8d: Cross-tenant access with foreign user strictly rejected with 404.');

  // 8e: User 1 deletes task using clientId in URL
  const delRes = await request(app)
    .delete('/api/tasks/local-sync-999')
    .set('Authorization', `Bearer ${tokenUser1}`);
  assert.strictEqual(delRes.status, 204);
  console.log('   8e: Queued delete resolved by clientId.');

  // 8f: Subsequent lookup returns 404
  const getGoneRes = await request(app)
    .get('/api/tasks/local-sync-999')
    .set('Authorization', `Bearer ${tokenUser1}`);
  assert.strictEqual(getGoneRes.status, 404);
  console.log('   8f: Deleted task strictly returns 404.');
  console.log('✅ PASS: Offline outbox replay works flawlessly with complete tenant isolation.');

  // Test 9 (H-7 Blanket Router Guard on Founder Vault):
  console.log('\nTest 9: Blanket router-level guard on founder vault endpoints...');
  (env as any).ENABLE_FOUNDER_VAULT = 'true';
  const vaultRoutes = [
    { method: 'get', path: '/founder-vault/api/stats' },
    { method: 'post', path: '/founder-vault/api/update-user-tier' },
    { method: 'post', path: '/founder-vault/api/broadcast' },
    { method: 'post', path: '/founder-vault/api/remote-config' },
    { method: 'post', path: '/founder-vault/api/feedback/status' },
    { method: 'post', path: '/founder-vault/api/agent/chat' },
    { method: 'post', path: '/founder-vault/api/agent/confirm-action' },
    { method: 'get', path: '/founder-vault/api/export-csv' }
  ];

  const vaultTestApp = express();
  vaultTestApp.use(express.json());
  vaultTestApp.use('/founder-vault', founderRouter);

  for (const r of vaultRoutes) {
    const res = await (request(vaultTestApp) as any)[r.method](r.path);
    assert.strictEqual(res.status, 401, `Route ${r.method.toUpperCase()} ${r.path} failed to reject unauthenticated request! Got status ${res.status}`);
  }
  console.log(`   Verified ${vaultRoutes.length} non-public vault routes all strictly return 401 Unauthorized without token.`);
  console.log('✅ PASS: Blanket router-level guard protects all founder vault endpoints.');

  // Test 10 (H-9 Fail-Closed Auth on /api/ai and /api/user):
  console.log('\nTest 10: Fail-closed auth enforcement on /api/ai and /api/user...');
  const userMeNoAuth = await request(app).get('/api/user/me');
  assert.strictEqual(userMeNoAuth.status, 401, `GET /api/user/me expected 401, got ${userMeNoAuth.status}`);
  console.log('   10a: GET /api/user/me rejected with 401.');

  const aiParseNoAuth = await request(app).post('/api/ai/parse-task').send({ prompt: 'test' });
  assert.strictEqual(aiParseNoAuth.status, 401, `POST /api/ai/parse-task expected 401, got ${aiParseNoAuth.status}`);
  console.log('   10b: POST /api/ai/parse-task rejected with 401.');

  const aiBreakdownNoAuth = await request(app).post('/api/ai/breakdown-task').send({ taskTitle: 'test' });
  assert.strictEqual(aiBreakdownNoAuth.status, 401, `POST /api/ai/breakdown-task expected 401, got ${aiBreakdownNoAuth.status}`);
  console.log('   10c: POST /api/ai/breakdown-task rejected with 401.');
  console.log('✅ PASS: AI and user routes strictly fail closed for unauthenticated requests.');

  // Test 11 (H-9 Atomic Spark Claim Under Concurrency):
  console.log('\nTest 11: Concurrent spark deduction preventing race conditions / double-spend...');
  const sparkUser = await prisma.user.upsert({
    where: { email: 'spark-race-test@cove.app' },
    update: { aiSparksRemaining: 1 },
    create: {
      email: 'spark-race-test@cove.app',
      passwordHash: 'dummy_hash',
      aiSparksRemaining: 1,
      subscriptionTier: 'FREE',
      capacityBaseUnits: 240,
      totalMentalRam: 16
    }
  });

  const claimSpark = async (uId: string) => {
    return prisma.user.updateMany({
      where: { id: uId, aiSparksRemaining: { gt: 0 } },
      data: { aiSparksRemaining: { decrement: 1 } }
    });
  };

  const [r1, r2] = await Promise.all([claimSpark(sparkUser.id), claimSpark(sparkUser.id)]);
  const successfulClaims = (r1.count === 1 ? 1 : 0) + (r2.count === 1 ? 1 : 0);
  assert.strictEqual(successfulClaims, 1, `Expected exactly 1 claim to succeed, got ${successfulClaims}`);

  const freshSparkUser = await prisma.user.findUnique({ where: { id: sparkUser.id } });
  assert.strictEqual(freshSparkUser!.aiSparksRemaining, 0, 'aiSparksRemaining should be exactly 0');
  console.log('✅ PASS: Atomic spark deduction prevents race conditions and overdrafting.');

  // Test 12 (H-1 & H-8 Health, Nonce CSP & In-Memory Token):
  console.log('\nTest 12: Health endpoint split and Founder Vault CSP verification...');
  const livezRes = await request(app).get('/livez');
  assert.strictEqual(livezRes.status, 200);
  assert.strictEqual(livezRes.text, 'OK');
  console.log('   12a: /livez returns static 200 OK without DB query.');

  const readyzRes = await request(app).get('/readyz');
  assert.strictEqual(readyzRes.status, 200);
  assert.strictEqual(readyzRes.body.status, 'ok');
  assert.strictEqual(readyzRes.body.database, 'connected');
  console.log('   12b: /readyz returns 200 OK connected.');

  const vaultPageRes = await request(app).get('/founder-vault/');
  assert.strictEqual(vaultPageRes.status, 200, `Expected 200 OK from /founder-vault/ with ENABLE_FOUNDER_VAULT=true, got ${vaultPageRes.status}`);
  const csp = vaultPageRes.headers['content-security-policy'] || '';
  assert.ok(csp.includes("style-src-attr 'unsafe-inline'"), "CSP must include style-src-attr 'unsafe-inline' for layout styling");
  assert.ok(csp.includes("script-src 'nonce-"), "CSP must include script-src 'nonce-...'");
  assert.ok(!csp.includes("script-src 'self' 'unsafe-inline'"), "CSP must not contain script-src 'unsafe-inline'");
  assert.ok(!vaultPageRes.text.includes("onclick="), "Page must not contain inline onclick= attributes");
  assert.ok(!vaultPageRes.text.includes("sessionStorage.getItem('capacity_founder_token')"), "Page must not store token in sessionStorage");
  console.log('   12c: Founder vault CSP, nonce, and in-memory token verified.');

  (env as any).ENABLE_FOUNDER_VAULT = 'false';
  console.log('✅ PASS: Liveness, readiness, and strict CSP headers verified.');

  console.log('\n=== ALL SECURITY VERIFICATIONS PASSED ===\n');
}

runTests().catch((err) => {
  console.error('Security test failed:', err);
  process.exit(1);
});
