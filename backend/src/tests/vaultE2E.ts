import fs from 'fs';
import path from 'path';
import http from 'http';
import assert from 'assert';
import { chromium } from 'playwright';
import request from 'supertest';

// Strict fail-closed check: .env.test must exist and be explicitly active
const testEnvPath = path.resolve(process.cwd(), '.env.test');
if (!fs.existsSync(testEnvPath)) {
  console.error('FATAL: .env.test file is missing! Aborting test execution immediately to prevent falling back to development or production config.');
  process.exit(1);
}

if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.includes('/capacity_test')) {
  console.error('FATAL: test:e2e must execute strictly against capacity_test! Refusing to run against:', process.env.DATABASE_URL);
  process.exit(1);
}

import app from '../app.js';
import { env } from '../config.js';
import prisma from '../db/prisma.js';

async function runE2E() {
  console.log('=== RUNNING VAULT PLAYWRIGHT E2E & REAL XSS VERIFICATION ===\n');

  // 1. Enable Founder Vault in config
  (env as any).ENABLE_FOUNDER_VAULT = 'true';
  const founderPasscode = env.FOUNDER_SECRET_KEY || 'MasterAuditSecretPass2026!';
  (env as any).FOUNDER_SECRET_KEY = founderPasscode;

  // 2. Real Attacker Vector: Register malicious user through real public API
  const xssPayload = '<img src=x onerror="window.__xss=1">';
  const evilEmail = `evil-xss-${Date.now()}@attacker.com`;
  
  // Clean up any previous test user
  await prisma.user.deleteMany({ where: { email: evilEmail } });

  const registerRes = await request(app)
    .post('/api/auth/register')
    .send({
      email: evilEmail,
      password: 'EvilPassword123!',
      name: xssPayload
    });
  assert.strictEqual(registerRes.status, 201, `Failed to register test user with evil payload: ${JSON.stringify(registerRes.body)}`);
  console.log(`1. Successfully registered real user via API with name: ${xssPayload}`);

  // 3. Start test HTTP server
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address() as any;
  const port = address.port;
  const baseUrl = `http://127.0.0.1:${port}/founder-vault/`;
  console.log(`2. Test backend started at ${baseUrl}`);

  // 4. Launch headless browser
  console.log('3. Launching headless Chromium...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const pageErrors: Error[] = [];
  const consoleErrors: string[] = [];
  const cspViolations: string[] = [];

  page.on('pageerror', (err) => {
    console.error('Page error detected:', err);
    pageErrors.push(err);
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      consoleErrors.push(text);
      if (text.toLowerCase().includes('content security policy') || text.toLowerCase().includes('violates')) {
        cspViolations.push(text);
      }
    }
  });

  try {
    // 5. Navigate to vault and verify CSP headers
    console.log('4. Navigating to /founder-vault/...');
    const response = await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    assert.strictEqual(response?.status(), 200, 'Expected 200 OK for /founder-vault/');
    
    const cspHeader = response?.headers()['content-security-policy'] || '';
    console.log('   Content-Security-Policy header:', cspHeader);
    assert.ok(cspHeader.includes("style-src-attr 'unsafe-inline'"), "CSP MUST include style-src-attr 'unsafe-inline'");
    assert.ok(cspHeader.includes("script-src 'nonce-"), "CSP MUST include script-src nonce");

    // 6. Fill passcode and unlock
    console.log('5. Submitting passcode and unlocking vault...');
    await page.fill('#secretInput', founderPasscode);
    await page.click('#unlockBtn');

    // 7. Wait for dashboard view to become visible
    await page.waitForSelector('#dashboardView', { state: 'visible', timeout: 8000 });
    console.log('   Dashboard successfully unlocked and visible.');

    // 8. Navigate through tabs
    const tabs = ['overview', 'broadcast', 'users', 'feedback', 'agent', 'system'];
    for (const tab of tabs) {
      await page.click(`button[data-tab="${tab}"]`);
      await page.waitForTimeout(100);
    }
    console.log('6. Navigated through all 6 dashboard tabs with zero errors.');

    // 9. Inspect Users tab: Real registered user table
    await page.click('button[data-tab="users"]');
    await page.waitForSelector('#userTableBody tr', { timeout: 5000 });

    // 10. Strict Verification: Assert <img src=x> did NOT render as an HTML DOM element
    const imgElementCount = await page.locator('img[src="x"]').count();
    assert.strictEqual(imgElementCount, 0, `CRITICAL XSS FAILURE: Found ${imgElementCount} raw <img> DOM elements from user name!`);
    console.log(`7. Verified page.locator('img[src="x"]').count() === 0 (user.name was safely HTML-escaped, NOT an element).`);

    // 11. Strict Verification: window.__xss is strictly undefined
    const xssFlag = await page.evaluate(() => (window as any).__xss);
    assert.strictEqual(xssFlag, undefined, 'CRITICAL FAILURE: window.__xss was defined! XSS executed!');
    console.log('8. Verified window.__xss is undefined (XSS was neutralized).');

    // 12. Assert no uncaught page errors or CSP violations
    assert.strictEqual(pageErrors.length, 0, `Detected ${pageErrors.length} uncaught page errors: ${pageErrors.map(e => e.message).join('; ')}`);
    assert.strictEqual(cspViolations.length, 0, `Detected CSP violations: ${cspViolations.join('; ')}`);
    console.log('9. Verified 0 page errors and 0 CSP violations.');

    console.log('\n✅ PASS: Vault UI loaded, tabs cycled, and real API-registered user XSS strictly prevented.\n');
  } finally {
    await browser.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    (env as any).ENABLE_FOUNDER_VAULT = 'false';
  }
}

runE2E().catch((err) => {
  console.error('E2E Test Failed:', err);
  process.exit(1);
});
