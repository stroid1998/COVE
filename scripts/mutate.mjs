// scripts/mutate.mjs: Comprehensive reproducible mutation testing runner
// Every security mutation must turn the security test suite RED (killed).
// Reverting must restore GREEN (0 survived).

import { spawnSync, execSync } from 'node:child_process';
import fs from 'node:fs';

const M = [
  [
    'backend/src/app.ts',
    'authenticate, requireAccount, tasksRouter',
    'tasksRouter',
    'Unauthenticated tasks route access'
  ],
  [
    'backend/src/routes/founder.ts',
    "decoded?.role !== 'FOUNDER'",
    'false',
    'Founder role enforcement bypass'
  ],
  [
    'backend/src/routes/ai.ts',
    'aiSparksRemaining: { gt: 0 } }',
    '}',
    'Atomic spark claim condition drop'
  ],
  [
    'backend/src/middleware/rateLimit.ts',
    "const rateLimitKey = keyGenerator ? keyGenerator(req) : (req.ip || req.socket.remoteAddress || 'unknown-ip').trim();",
    "const rateLimitKey = String(req.headers['x-forwarded-for'] || 'unknown-ip').trim();",
    'Rate limiter proxy IP spoofing bypass'
  ],
  [
    'backend/src/config.ts',
    "JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),",
    "JWT_SECRET: z.string().default('insecure-fallback-secret-for-jwt-signing'),",
    'JWT_SECRET boot validation removal'
  ],
  [
    'backend/src/routes/founder.ts',
    'founderAuthMiddleware(req, res, next);',
    'next();',
    'Blanket vault router guard bypass'
  ],
  [
    'backend/src/routes/tasks.ts',
    'OR: [{ id: key }, { clientId: key }]',
    'id: key',
    'Offline sync clientId lookup removal'
  ]
];

console.log('=== RUNNING REPRODUCIBLE SECURITY MUTATION RUNNER ===\n');

let bad = 0;
let killedCount = 0;

for (const [file, original, mutated, description] of M) {
  let content = fs.readFileSync(file, 'utf8');
  
  // Normalize CRLF / LF for matching
  const hasCRLF = content.includes('\r\n');
  const target = hasCRLF ? original : original.replace(/\r\n/g, '\n');
  const replacement = hasCRLF ? mutated : mutated.replace(/\r\n/g, '\n');

  if (!content.includes(target)) {
    console.error(`[STALE] Target string not found in ${file}: "${target.slice(0, 40)}..."`);
    bad = 1;
    continue;
  }

  // Apply mutation
  fs.writeFileSync(file, content.replace(target, replacement));

  // Run security verification test suite
  const res = spawnSync('npm', ['--prefix', 'backend', 'run', 'test:security'], {
    shell: true,
    stdio: 'pipe',
    encoding: 'utf8'
  });

  // Revert immediately
  execSync(`git checkout -- ${file}`);

  const isKilled = res.status !== 0;

  if (isKilled) {
    killedCount++;
    console.log(`killed    ${file.padEnd(36)} -> ${description}`);
  } else {
    bad = 1;
    console.error(`SURVIVED  ${file.padEnd(36)} -> ${description}`);
  }
}

console.log(`\n======================================================`);
console.log(`Mutation Test Results: ${killedCount}/${M.length} killed, ${bad} survived.`);
console.log(`======================================================\n`);

process.exit(bad);
