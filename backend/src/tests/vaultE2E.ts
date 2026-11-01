import http from 'http';
import assert from 'assert';
import { chromium } from 'playwright';
import app from '../app.js';
import { env } from '../config.js';
import { founderTelemetry } from '../routes/founder.js';

async function runE2E() {
  console.log('=== RUNNING VAULT PLAYWRIGHT E2E & CSP VERIFICATION ===\n');

  // 1. Enable Founder Vault in config
  (env as any).ENABLE_FOUNDER_VAULT = 'true';
  const founderPasscode = env.FOUNDER_SECRET_KEY || 'MasterAuditSecretPass2026!';
  (env as any).FOUNDER_SECRET_KEY = founderPasscode;

  // 2. Inject XSS payload into feedback telemetry
  const xssPayload = '<img src=x onerror="window.__xss=1">';
  founderTelemetry.feedbacks.unshift({
    id: 'fb-xss-test',
    userEmail: 'attacker@evil.com',
    category: 'BUG_REPORT',
    subject: xssPayload,
    message: '<script>window.__xss=2</script><img src=x onerror="window.__xss=3">',
    status: 'NEW',
    createdAt: new Date().toISOString()
  });

  // 3. Start test HTTP server
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address() as any;
  const port = address.port;
  const baseUrl = `http://127.0.0.1:${port}/founder-vault/`;
  console.log(`1. Test backend started at ${baseUrl}`);

  // 4. Launch headless browser
  console.log('2. Launching headless Chromium...');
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
    // 5. Navigate to vault
    console.log('3. Navigating to /founder-vault/...');
    const response = await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    assert.strictEqual(response?.status(), 200, 'Expected 200 OK for /founder-vault/');

    // 6. Fill passcode and unlock
    console.log('4. Submitting passcode and unlocking vault...');
    await page.fill('#secretInput', founderPasscode);
    await page.click('#unlockBtn');

    // 7. Wait for dashboard view to become visible
    await page.waitForSelector('#dashboardView', { state: 'visible', timeout: 8000 });
    console.log('   Dashboard successfully unlocked and visible.');

    // 8. Click through all tabs
    const tabs = ['overview', 'broadcast', 'users', 'feedback', 'agent', 'system'];
    for (const tab of tabs) {
      await page.click(`button[data-tab="${tab}"]`);
      await page.waitForTimeout(100);
    }
    console.log('5. Navigated through all 6 dashboard tabs with zero errors.');

    // 9. Return to feedback tab to ensure feedback list rendered
    await page.click('button[data-tab="feedback"]');
    await page.waitForSelector('#feedbackList .feedback-item', { timeout: 5000 });

    // 10. Check if XSS executed
    const xssFlag = await page.evaluate(() => (window as any).__xss);
    assert.strictEqual(xssFlag, undefined, 'CRITICAL FAILURE: window.__xss was defined! XSS executed!');
    console.log('6. Verified window.__xss is undefined (XSS was neutralized).');

    // 11. Check escaped rendering in DOM
    const feedbackListHtml = await page.innerHTML('#feedbackList');
    assert.ok(feedbackListHtml.includes('&lt;img src=x onerror='), 'Expected &lt;img to be escaped in feedback HTML');
    assert.ok(!feedbackListHtml.includes('<img src=x onerror='), 'Unescaped raw <img tag found in HTML!');
    console.log('7. Verified feedback HTML safely escaped entities: &lt;img src=x onerror=...&gt;');

    // 12. Assert no page errors or CSP violations
    assert.strictEqual(pageErrors.length, 0, `Detected ${pageErrors.length} uncaught page errors: ${pageErrors.map(e => e.message).join('; ')}`);
    assert.strictEqual(cspViolations.length, 0, `Detected CSP violations: ${cspViolations.join('; ')}`);
    console.log('8. Verified 0 page errors and 0 CSP violations.');

    console.log('\n✅ PASS: Vault UI loaded, tabs cycled, and XSS strictly prevented by escapeHtml and CSP.\n');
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
