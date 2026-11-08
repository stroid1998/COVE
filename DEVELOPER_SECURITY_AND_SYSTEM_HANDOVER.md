# Comprehensive Developer Handover & Security Hardening Dossier

**Target Application:** Cove — The Neurodivergent Capacity & Focus Planner  
**Date of Audit & Hardening:** November 6, 2026  
**Document Type:** Production Security Review & Technical Architecture Handover  
**Intended Audience:** Engineering Leads, Full-Stack Developers, DevOps/SREs, and Security Reviewers  

---

## 1. Executive Summary & Application Overview

### 1.1 Problem Space & Philosophy
Cove is an offline-first mobile and web application engineered specifically for individuals navigating ADHD, executive dysfunction, and burnout. Unlike standard productivity apps that rely on high-stress backlogs, overdue badges, and notifications, Cove is built around neurodivergent cognitive ergonomics:
- **Finite "Mental RAM" Budgeting:** Energy is treated as a finite resource (measured in Capacity Units / GB). When a user's planned tasks exceed their daily mental capacity, the system visually warns them to prevent overcommitment.
- **Decomposition without Overwhelm:** Generates 3–4 micro-actions where the very first step takes under 60 seconds, lowering the activation energy barrier for task paralysis.
- **Non-Punitive "Snowplow" Rollover:** Incomplete tasks gently push forward into tomorrow's buffer without shame banners or overdue tallies.
- **Bad Day Mode:** When triggered, non-essential discretionary tasks are halved or deferred, leaving only survival routines (medication, food, water, rest).
- **Crisis Safety Net:** Distress and crisis phrases are trapped deterministically on-device, immediately routing to local crisis resources without transmitting text off-device.

### 1.2 Technology Architecture
```
┌────────────────────────────────────────────────────────┐
│               FRONTEND CLIENT (iOS / Android / Web)   │
│  - Expo SDK 52 / React Native 0.76.9 / TypeScript 5.3  │
│  - Zustand 5.0 with Encrypted Storage Middleware       │
│  - XChaCha20-Poly1305 (24-byte CSPRNG nonces)          │
│  - Keys: Apple Keychain / Android Keystore (SecureStore)│
└──────────────────────────┬─────────────────────────────┘
                           │ HTTPS / Fail-Closed CORS / Strict CSP
┌──────────────────────────▼─────────────────────────────┐
│                 BACKEND SERVICE (Express API)          │
│  - Node.js / Express 4.21.2 / TypeScript 5.8           │
│  - Global Sliding-Window Rate Limiter (120 req/min/IP) │
│  - OWASP scrypt (N=65536, r=8, p=1, maxmem: 128MB)     │
│  - Stateless HS256 JWT + DB tokenVersion Revocation    │
│  - SHA-256 Hashed Expiring Verification & Reset Tokens │
│  - GDPR Art. 9 PII & Medication Redaction Engine       │
└──────────────────────────┬─────────────────────────────┘
                           │ Parameterized Prisma Client (v6.19.3)
┌──────────────────────────▼─────────────────────────────┐
│             POSTGRESQL DATABASE ENGINE                 │
│  - Multi-tenant Row Level Security (FORCE RLS)         │
│  - Policies keyed on per-session app.current_user_id   │
│  - Append-Only Tamper-Resistant AuditLog Table         │
│  - Task Soft-Delete (deletedAt) Disaster Recovery      │
│  - Idempotent Outbox Unique Constraints (userId, client)│
└────────────────────────────────────────────────────────┘
```

---

## 2. Master Security Review & Action Matrix (25 Controls)

This matrix incorporates the recent enterprise-grade fixes and addresses external review feedback:

| # | Security Control | Status | Concrete Implementation in Codebase |
| :-: | :--- | :---: | :--- |
| **1** | **Admin Route & Privilege Protection** | **APPLIED** | `backend/src/routes/founder.ts`: Disabled by default (`ENABLE_FOUNDER_VAULT !== 'true'` yields 404). Gated with `founderAuthMiddleware` verifying dedicated `FOUNDER_JWT_SECRET` and asserting `role === 'FOUNDER'`. |
| **2** | **Server-Side RBAC Enforcement** | **APPLIED** | `backend/src/routes/user.ts`: User tenancy is strictly extracted from verified JWT (`req.user.id`). Self-elevation of subscriptions is locked (`POST /api/user/upgrade` returns 501 Not Implemented). |
| **3** | **Database Row Level Security (RLS)** | **APPLIED** | `backend/prisma/migrations/2_security_hardening/migration.sql`: Added `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` on `User`, `Task`, and `AuditLog`. Multi-tenant policies enforce `id = current_setting('app.current_user_id')`. |
| **4** | **Object-Level Authorization (BOLA/IDOR)** | **APPLIED** | `backend/src/routes/tasks.ts`: Every query routes through `findOwnedTask(userId, key)` which checks `where: { userId, OR: [{ id: key }, { clientId: key }] }`. Returns 404 on cross-user queries. |
| **5** | **Email Verification & Token Hashing** | **APPLIED** | `backend/src/routes/auth.ts`: `POST /api/auth/verify-email` verifies single-use tokens. Stored tokens (`verificationToken`, `passwordResetToken`) are **strictly SHA-256 hashed** in PostgreSQL via `hashToken()`. `config.ts` refuses to boot in production if `REQUIRE_EMAIL_VERIFICATION !== 'true'`. |
| **6** | **Secure Password Hashing** | **APPLIED** | `backend/src/utils/security.ts`: Async `crypto.scrypt` with OWASP-recommended cost parameters (`N=65536`, `r=8`, `p=1`, `maxmem: 128MB`), 16-byte random salts, and constant-time verification (`crypto.timingSafeEqual`). Includes timing equalization on login against user enumeration. |
| **7** | **Auth Token Storage & Web Cookies** | **APPLIED** | Mobile uses Apple Keychain & Android Keystore via `expo-secure-store`. `POST /api/auth/login` sets `httpOnly; Secure; SameSite=Strict` cookies for web clients while providing Bearer JWT for native clients. |
| **8** | **Session Revocation Hygiene** | **APPLIED** | `backend/src/middleware/auth.ts` & `routes/auth.ts`: Stateful `tokenVersion` stored on `User` model. `POST /api/auth/logout` atomically increments `tokenVersion` and purges the 60s in-memory session cache (`invalidateSessionCache(userId)`). |
| **9** | **Secrets & Environment Management** | **APPLIED** | `backend/src/config.ts`: Boot-time Zod schema validation halts process on missing or weak (<32 char) secrets. Distinguishes `JWT_SECRET` from `FOUNDER_JWT_SECRET`. Client bundles contain zero private credentials. |
| **10** | **Git Hygiene & Credential Scanning** | **APPLIED** | `.gitignore` excludes `.env`, `.env.*`, and `*.env`. `gitleaks.toml` configures automated scanning for PostgreSQL URIs and legacy credentials. Real `.env` files confirmed untracked. |
| **11** | **Audit Logging & Tamper Resistance** | **APPLIED** | `backend/prisma/schema.prisma` & `backend/prisma/migrations/2_security_hardening/migration.sql`: Dedicated `AuditLog` table. `REVOKE UPDATE, DELETE ON "AuditLog" FROM PUBLIC` makes audit logs immutable and append-only. Logs auth successes, failures, email verifications, and resets. |
| **12** | **SQL Injection Prevention** | **APPLIED** | 100% of queries use Prisma ORM prepared statements or tagged templates (`prisma.$queryRaw\`SELECT 1\``). Zero raw string concatenation or `$queryRawUnsafe`. |
| **13** | **Form Input Validation & Sanitization** | **APPLIED** | Comprehensive Zod schemas on all endpoints (`loginSchema`, `taskCreateSchema`, `parseAiTaskSchema`). Enforces string length caps (e.g. 500 characters on AI input), integer bounds, and enum checks. |
| **14** | **XSS & Content Security Policy (CSP)** | **APPLIED** | `backend/src/app.ts`: Helmet configured with strict CSP without `'unsafe-inline'` in `scriptSrc` (`scriptSrc: ["'self'"]`, `objectSrc: ["'none'"]`, `frameAncestors: ["'none'"]`). Server templates use `escapeHtml()`. |
| **15** | **CSRF Defense** | **APPLIED** | API routes rely on `Authorization: Bearer <token>` for native clients and `SameSite=Strict` on web session cookies. |
| **16** | **Idempotency & Race Condition Defense** | **APPLIED** | Offline outbox deduplication via unique DB index `(userId, clientId)`. Atomic conditional update (`prisma.user.updateMany`) for referral claims and AI spark deductions. |
| **17** | **File Upload Security** | **N/A** | The application exposes no file upload or multipart endpoints. |
| **18** | **Webhook Signature Verification** | **PENDING** | Direct self-upgrades return HTTP 501. HMAC SHA-256 signature verification will be wired up upon integrating live Apple StoreKit 2 or Google Play webhooks. |
| **19** | **SSRF Defense** | **N/A** | Server never fetches user-provided URLs; external HTTP calls are restricted exclusively to official Google Gemini endpoints. |
| **20** | **Rate Limiting & Brute-Force Defense** | **APPLIED** | Global sliding-window rate limiter (120 req/min/IP) on `/api` (`backend/src/app.ts`), plus strict auth rate limiter (20 req/15min) on `/api/auth/login` and registration. |
| **21** | **CORS Restrictions** | **APPLIED** | `backend/src/app.ts`: Fail-closed CORS: `origin: false` unless explicitly configured in `CORS_ORIGINS`. Disallows wildcard origins (`*`). |
| **22** | **Client Offline Storage Encryption** | **APPLIED** | `frontend/src/services/encryptedStorage.ts`: Zustand stores encrypted with authenticated **XChaCha20-Poly1305** (`@noble/ciphers`) using 24-byte CSPRNG nonces per write. Master key held in `expo-secure-store`. |
| **23** | **Production Build Hardening** | **APPLIED** | `app.disable('x-powered-by')`, error handler suppresses 500 stack traces, Android auto-backup disabled (`"allowBackup": false` in `app.json`). |
| **24** | **Dependency Currency & Consistency** | **APPLIED** | `@prisma/client` and `prisma` CLI strictly pinned to matching `6.19.3`. Modern ecosystem libraries: Express 4.21, Helmet 8.3, Zod 3.24, Expo 52. |
| **25** | **Disaster Recovery & Erasure Hygiene** | **APPLIED** | `deletedAt` timestamp column added to `Task` table for soft-delete safety; supported by compliant account erasure flow (`/delete-account`). |

---

## 3. Deep-Dive: Health Data & AI Privacy Guarantees

Because Cove handles neurodivergent mental health workflows, special-category health data protections (GDPR Article 9 & India DPDP Act 2023) are enforced through defense-in-depth:

### 3.1 Three-Tier Privacy Pipeline
1. **100% On-Device Mode (User Opt-Out):**
   Users can disable Cloud AI at any time in Settings. In this mode, tasks are parsed entirely through local deterministic regular expressions and NLP rules in `frontend/src/services/localParser.ts` with **zero network dispatch**.
2. **Deterministic Pre-Flight Jailbreak Interceptor (`backend/src/utils/security.ts`):**
   Before calling any external model, the backend regex engine scans for prompt injection and roleplay bypass patterns (`ignore previous instructions`, `dan mode`, etc.). If triggered, cloud calls are bypassed ($0 quota spent), and the task is handed to the local deterministic rule engine.
3. **Special-Category Medication & PII Redaction Engine:**
   `sanitizeSensitivePrompt()` automatically scrubs psychiatric and ADHD medications (Adderall, Ritalin, Vyvanse, Concerta, Strattera, Wellbutrin, etc.) into generic terms (`prescribed daily medication`), doctor/therapist titles into `healthcare provider`, and masks emails and telephone numbers before external transmission.
4. **Strict Output Schema Stripping:**
   `geminiTaskOutputSchema.strip()` discards any unrecognized properties injected by external model responses before returning data to the client.

---

## 4. Developer Quickstart & Verification Commands

### 4.1 Running the Applications
```bash
# 1. Start Backend API Server (Port 4000)
cd backend
npm install
npm run dev

# 2. Start Frontend App (iOS / Android / Web)
cd ../frontend
npm install
npm start
```

### 4.2 Running Automated Security & Regression Suites
```bash
# Compile Backend TypeScript (Strict Mode)
npm run build --prefix backend

# Run Backend Security & Boundary Verification Tests
npm run test:security --prefix backend

# Run Frontend Automated Invariant & Classifier Suite (120 Tests)
npm test --prefix frontend
```

### 4.3 Database Migrations
To apply versioned PostgreSQL migrations to a connected database:
```bash
cd backend
npx prisma migrate deploy
```
Included migrations:
1. `0_init`: Base User and Task models.
2. `1_invariants`: Password hash requirement, check constraints, and task idempotency unique index.
3. `2_security_hardening`: Native PostgreSQL `FORCE ROW LEVEL SECURITY`, tenant isolation policies, append-only `AuditLog`, soft-delete `deletedAt`, and SHA-256 hashed verification columns.

---

## 5. Non-Negotiable Invariants for Future Development
1. **Never Store Unhashed Tokens:** All email verification, password reset, or magic link tokens must be SHA-256 hashed before writing to the database.
2. **Never Log Sensitive Payloads:** Do not add request body logging for auth or task endpoints. Always maintain PII scrubbing in application logs.
3. **Always Scope by `userId`:** Never use bare `prisma.task.findUnique({ where: { id } })`. Always use `findOwnedTask(userId, key)` or supply `where: { userId: req.user.id }`.
4. **Preserve Offline Idempotency:** Client writes must continue providing a unique `clientId` to ensure outbox retries never duplicate user tasks.
