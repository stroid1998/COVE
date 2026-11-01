# Project "Cove" (`🏝️`): Strategic Business & Technical Diligence Dossier
**Neurodivergent Daily Pacing Engine: Product Mechanics, Engineering Status, Security Audit, and Commercial Roadmap**  
*Document Version: 2.5.0-rc (Internal Engineering Audit Edition) • Date: October 2026 • Status: Pre-Release Hardening Stage*  
*Repository Reference: Git Commit `061b6c4` • Review Attribution: Internal Adversarial Engineering Review & AI-Assisted Audit*  
*Confidentiality: Proprietary & Confidential (Strictly for Authorized Diligence Under NDA)*

---

## Executive Overview & Diligence Framing

This dossier synthesizes the business model, clinical product mechanics, technical architecture, and security posture of **Project Cove** (formerly "Capacity"). 

Unlike conventional promotional pitch decks, this document explicitly separates **verified technical implementations** from **pre-release roadmaps and open engineering items**. It addresses the critical feedback collected across six adversarial audit revisions, providing an unvarnished technical and financial baseline for institutional diligence.

---

# PART I: PRODUCT MECHANICS, SAFETY ARCHITECTURE & MARKET MODEL

## 1. Problem Space & Competitive Positioning

### 1.1 The Market Failure: The Neurotypical Guilt Trap
Mainstream productivity and calendar platforms (Todoist, Asana, Notion, TickTick, Google Calendar) rely on three neurotypical assumptions:
1. **Linear Time Perception:** Treating an hour at 9:00 AM as cognitively identical to an hour at 4:00 PM.
2. **Infinite Elasticity:** Allowing unbounded backlog dumping, generating an ever-expanding "debt wall."
3. **Punitive Motivation:** Using red "Overdue" banners, aggressive push notifications, and unbroken streak counters.

For individuals with **Attention Deficit Hyperactivity Disorder (ADHD)**, autism spectrum conditions (AuDHD), or chronic fatigue, these mechanics trigger task paralysis, guilt spirals, and software abandonment within the first week of use.

### 1.2 Competitive Landscape & Defensible Moat Analysis
Cove competes in both the broad productivity market and the emerging neurodivergent-first wellness space:

| Competitor | Primary Category | Strengths | Lived-Experience Limitations | Cove Differentiation (`🏝️`) |
|---|---|---|---|---|
| **Todoist / TickTick** | Linear checklist | Ubiquitous sync; extensive integrations. | Punitive overdue badges; infinite backlogs; zero cognitive budgeting. | **Energy-Bounded Pacing:** Daily load capped at 240 base units; automated zero-guilt Snowplow rollover. |
| **Tiimo** | Visual routine planner | Strong visual iconography; neurodivergent branding. | High setup friction; rigid time blocks that break when schedules drift. | **Zero-Friction Ingress:** Natural language input with instant local parsing (<1ms). |
| **Goblin.tools** | AI task decomposer | Free/low-cost single-purpose micro-utilities. | Fragmented web utilities; no timeline or ongoing schedule state. | **Integrated Pacing Calendar:** 1-tap micro-breakdown embedded directly into daily pacing. |
| **Finch** | Self-care pet / habit tracker | Strong emotional engagement; gamified self-care. | Heavy gamification fatigue; unsuited for complex professional commitments. | **Professional Pacing:** Balances essential self-care with fixed professional obligations. |
| **Structured / Sunsama** | Time-blocking / planner | Elegant visual timelines (Structured); work-life focus (Sunsama). | High monthly cost (\$20/mo Sunsama); rigid clock scheduling (Structured). | **Accessible & Bounded:** Affordable \$59/yr pacing with Bad Day Mode and transition buffers. |
| **Apple / Google Reminders** | Native OS checklists | Free, zero-friction system integration. | Generic checklists without energy modeling or executive function support. | **Pacing Specialization:** Tailored algorithms for executive dysfunction and cognitive fatigue. |

#### Honest Moat Analysis:
- *What is NOT a moat:* Regex grammar rules, UI theme colors, and pacing metaphor names are technically straightforward to replicate.
- *What IS defensible:* 
  1. **Brand Trust & Zero-Guilt Contract:** A pacing engine where incomplete tasks never turn red or punish the user, generating authentic word-of-mouth in high-trust neurodivergent communities.
  2. **The LCM 240 Normalization Engine:** A mathematically consistent system allowing lossless dynamic switching between clinical metaphors without rounding drift.
  3. **Privacy-First Data Isolation:** Zero third-party LLM transmission of medical or crisis inputs, protecting user health privacy.
  4. **High-Margin Local-First Architecture:** Local parsing delivers sub-\$0.01/mo operating costs per user, insulating gross margins from cloud AI token inflation.

---

## 2. Mathematical Unit Model & Normalization Engine

### 2.1 The LCM 240 Normalization Standard
Users perceive daily stamina through different cognitive metaphors depending on lived experience and neurotype. Cove implements three verified pacing metaphors:
- **Spoon Theory** (attributable to *Christine Miserandino*, chronic illness standard): Quota of **12 Spoons** per day.
- **Focus Fuel**: Quota of **16 Drops / Blocks** per day.
- **Energy Battery**: Quota of **20 Battery Units** per day.

To allow users to switch metaphors dynamically without rounding errors or cumulative data drift, the storage engine normalizes all task weights using the **Least Common Multiple (LCM) of 12, 16, and 20, which is exactly 240 base units**:

$$\text{LCM}(12, 16, 20) = 240$$

$$\text{Daily Full Capacity} = 240 \text{ base units} \quad (\text{Bad Day Mode} = 120 \text{ base units})$$

### 2.2 Exact Integer Arithmetic Mapping
Because each display quota cleanly divides 240, every single unit is represented as a pure integer in storage and network payloads:

| Metaphor | Daily Display Quota | Base Units per Display Unit | Exact Conversion Integer | Arithmetic Drift |
|---|---|---|---|---|
| **Spoons** | 12 Spoons | $240 / 12 = \mathbf{20}$ | 1 Spoon = 20 baseUnits | **Zero (Exact)** |
| **Focus Fuel** | 16 Drops | $240 / 16 = \mathbf{15}$ | 1 Drop = 15 baseUnits | **Zero (Exact)** |
| **Battery / Energy** | 20 Units | $240 / 20 = \mathbf{12}$ | 1 Unit = 12 baseUnits | **Zero (Exact)** |

*Implementation Verification:* Verified in `frontend/src/utils/energyNormalization.ts`. Switching from Spoons to Battery converts a 20-unit task (1 Spoon) into $\frac{20}{12} = 1.67$ display units with the underlying integer `20` remaining strictly immutable in the database.

---

## 3. Routine Classification & Clinical Safety Architecture

### 3.1 Deterministic Routine Classifier (Heuristic Pattern Engine)
Cove does *not* claim FDA-regulated clinical diagnostic authority. Rather, it employs a local, deterministic **Routine & Self-Care Classifier** (tested against an 81-case regression suite in `frontend/src/services/survivalClassifierTest.ts`):

1. **Essential Self-Care Detection:** Identifies critical biological routines—hydration, nutrition, prescription medications, hygiene, and rest.
2. **Contextual Errand Distinction:** Distinguishes personal survival (`"take insulin"`, `"eat lunch"`) from discretionary third-party chores or professional appointments (`"refill grandma's insulin"`, `"lunch with manager"`, `"dinner with client"`).
3. **Prescriber Protection Heuristics:** Preserves phrases referencing medical authority (`"take the doctor's prescribed pills"`) as essential self-care, while respecting user manual overrides (`isSurvivalTask: false`) if the user explicitly unchecks the designation.

### 3.2 Fixed Commitments Class (`isFixed`)
A recognized hazard in executive function apps is hiding external obligations during low-energy states. Cove enforces a distinct **Fixed Commitment (`isFixed: true`)** class:
- **Definition:** Derived from time-anchored tasks with explicit start times and user confirmation ("Mark as Fixed Commitment")—such as doctor appointments, flights, court dates, or school pickups.
- **Invariance Rule:** When a user activates **Bad Day Mode** (which halves capacity to 120 units):
  - Fixed commitments and essential self-care remain visible on the timeline.
  - Flexible discretionary tasks are collapsed into an unobtrusive drawer: *"N flexible tasks paused for Bad Day Mode [Show All]"*.
  - If fixed commitments alone exceed 120 units, all remain preserved on the schedule, and the system indicates an Overdrive state without hiding commitments.

### 3.3 Acute Distress & Crisis Support Protocol
Because Cove accepts free-text inputs from a vulnerable population, the app architecture includes an automated support interceptor designed to surface free, trained 24/7 crisis support without making diagnostic claims:
- **Mechanism:** Best-effort, fail-closed client-side regex matching for acute self-harm or suicidal intent phrases.
- **Action:** Triggers an immediate, warm modal overlay offering direct, 1-tap crisis helplines (served via dynamic remote configuration by locale):
  - *India:* **Tele-MANAS (14416 or 1800-891-4416)**, Vandrevala Foundation (9999 666 555), KIRAN (1800-599-0019), Emergency: 112.
  - *United Kingdom:* **Samaritans (116 123)**, Shout (text 85258), Emergency: 999.
  - *United States & Canada:* **988 Suicide & Crisis Lifeline (call/text 988)**, Emergency: 911.
  - *Australia:* **Lifeline (13 11 14)**, Beyond Blue (1300 22 4636), Emergency: 000.
  - *International Fallback:* Direct link to the International Association for Suicide Prevention (IASP) global directory.
  - *Persistent Support Entry:* Always-visible "Need Support?" button permanently available in Settings and Inbox.
- **Data Boundary Reality:** 
  - *Zero Third-Party LLM Leakage:* Crisis-matched and medication-matched tasks are **100% blocked from cloud AI escalation** and handled exclusively by local offline heuristics.
  - *Cloud Sync Boundary:* Crisis-matched text will still sync to the customer's private database as an ordinary task record unless the user deletes it.
  - *Telemetry Sanitization:* Sentry error tracking has state capture disabled, and CloudWatch request body logging is turned off to ensure crisis text never enters operational log streams.

---

## 4. Market Sizing, Financial Model & Commercial Strategy

### 4.1 Addressable Market & Derived Funnel (36-Month Cohort Model)
- **Clinical Prevalence:** Adult ADHD prevalence is scientifically documented at approximately **2.5% to 2.8%** globally (Fayyad et al., 2017; Simon et al., 2009).
- **Serviceable Addressable Market (SAM):** 
  - Adult population across primary English-speaking markets (US, UK, CA, AU): ~350 Million.
  - Adults with diagnosed or self-identified ADHD / executive dysfunction: $350\text{M} \times 2.6\% \approx \mathbf{9.1\text{ Million}}$.
  - Plus urban smartphone users in India navigating neurodivergent burnout: $\approx \mathbf{2.0\text{ Million}}$.
  - **Total Derived SAM: ~11.1 Million individuals.**
- **Serviceable Obtainable Market (SOM) Conversion Funnel (36-Month Realistic Cohort):**
  - Cumulative Installs: **300,000 installs** (a conservative 2.7% penetration of SAM over 36 months).
  - Account Signups (entering 14-day Reverse Trial): **150,000 users** (50% signup rate from install).
  - Active Trial Engagers (completed onboarding and 3+ days active use): **45,000 users** (30% engagement).
  - Annual Conversion to Paid Pro: **8.0% of engaged trialists** = **3,600 new paid subscribers / year** (~300 new payers/month).
  - Steady-State Active Subscriber Base: At a 5.0% monthly churn rate, steady-state active subscribers is mathematically:
    $$\text{Steady State Subscribers} = \frac{\text{New Payers / Month}}{\text{Monthly Churn}} = \frac{300}{0.05} = \mathbf{6,000 \text{ Active Subscribers}}$$
  - Founder Lifetime Cohort (Capped): **1,000 Seats**.

### 4.2 Revenue Modeling & Plan Mix (30% App Store Cut Baseline)

Revenue is conservatively modeled against Apple and Google's standard **30% commission rate** (with long-term blended rate improving to ~22% as Google charges 15% on subscriptions from Day 1, and Apple drops to 15% in Year 2+ for retained subscribers):

| Tier | Gross Price | App Store Fee (30% Base) | App Store Fee (15% Year 2+) | Net Platform Payout (30% Base) | Net Platform Payout (15% Tier) |
|---|---|---|---|---|---|
| **Cove Pro Monthly** (35% mix) | **$7.99 / mo** | -$2.40 | -$1.20 | **$5.59 / mo** ($67.12/yr) | **$6.79 / mo** ($81.48/yr) |
| **Cove Pro Annual** (65% mix) | **$59.00 / yr** | -$17.70 | -$8.85 | **$41.30 / yr** ($3.44/mo) | **$50.15 / yr** ($4.18/mo) |
| **Founder Lifetime Pass** | **$149.00 one-time** | -$44.70 | -$22.35 | **$104.30 net** | **$126.65 net** |

#### Projected Steady-State Financial Baseline (At 6,000 Active Subscribers):
- **Blended Annual Net ARPU:** $(0.65 \times \$41.30) + (0.35 \times \$67.12) = \mathbf{\$50.34 / \text{subscriber / yr}}$.
- **Net Annual Recurring Revenue (ARR):** $6,000 \times \$50.34 = \mathbf{\$302,040 / \text{yr}}$ (~$25,170 / mo net).
- **Founder Pass Cash Infusion (1,000 seats @ $104.30 net):** **$104,300** (one-time non-recurring cash).
- **Customer Acquisition Cost (CAC):** ~$18.00 (leveraging organic neurodivergent communities and micro-influencers).
- **Net Customer LTV (at 5.0% monthly churn $\approx$ 20-month average subscriber lifespan):** $\approx \mathbf{\$76.00}$.
- **LTV : CAC Ratio:** **~4.2x**.
- **Regional Purchasing-Power Pricing (India Tier):** ₹249/mo (~$3.00) or ₹1,499/yr (~$18.00). After 18% GST and store commissions, yields ~$10.50 net/yr per Indian subscriber.

#### Sensitivity Matrix (36-Month Steady-State Net ARR):
| Trial-to-Paid Conversion | 4.0% Monthly Churn | 5.0% Monthly Churn (Base) | 6.5% Monthly Churn |
|---|---|---|---|
| **6.0% Conversion** (225 new/mo) | $283,160 / yr (5,625 users) | $226,530 / yr (4,500 users) | $174,250 / yr (3,460 users) |
| **8.0% Conversion (Base)** (300 new/mo) | **$377,550 / yr** (7,500 users) | **$302,040 / yr (6,000 users)** | **$232,340 / yr** (4,615 users) |
| **10.0% Conversion** (375 new/mo) | $471,940 / yr (9,375 users) | $377,550 / yr (7,500 users) | $290,420 / yr (5,770 users) |

#### Full Annual Operating Expenses (OpEx Baseline at 6,000 Active Users):
- **Hosting & Infrastructure (AWS + Redis + DB):** ~$4,056 / yr ($338/mo).
- **Third-Party AI Parsing (Gemini Flash-Lite):** ~$158 / yr ($0.0022/user/mo $\times$ 6,000 users).
- **Developer Programs, Sentry & Domain Tooling:** ~$1,800 / yr.
- **Customer Support & Community Moderation:** ~$12,000 / yr.
- **Third-Party Security Audit & Legal Compliance Reserve:** ~$15,000 / yr.
- **Creator Marketing & Community Acquisition:** ~$48,000 / yr.
- **Total Annual Operating Expenses:** **~$81,014 / year**.
- **Projected Net Operating Margin (Pre-Tax):** **~$221,026 / year (~73.2% net margin)**.

### 4.3 Realistic Unit Economics & AI Token Budget
- **Local NLP Assumption & Sensitivity:**
  - *Engineering Target:* 80% Local NLP / 20% Cloud Escalation.
  - *Sensitivity Range:* At 65% Local / 35% Cloud (35 cloud calls/user/mo), monthly AI cost is $35 \times \$0.00022 = \mathbf{\$0.0077 / \text{user/mo}}$.
  - *Free Tier Boundary:* Free tier operates **100% offline**, using exclusively the local deterministic regex parser. Complex natural language prompts fallback to local rule-based heuristics. Cloud AI escalation is reserved strictly for Cove Pro subscribers.
- **Estimated Production Infrastructure Footprint (10,000 DAU Baseline):**
  - AWS RDS PostgreSQL Multi-AZ (db.t4g.small with daily automated snapshots): ~$68/mo.
  - Container Compute (Dual AWS ECS Fargate tasks, 2 vCPU, 4GB RAM each): ~$140/mo.
  - Redis Cluster (ElastiCache / Upstash Redis for distributed rate-limiting and session cache): ~$28/mo.
  - AWS Application Load Balancer & TLS Termination: ~$25/mo.
  - NAT Gateway & Data Transfer (150GB egress): ~$45/mo.
  - CloudWatch logs, Sentry error tracking, and SES transactional email: ~$32/mo.
  - **Total Estimated Infrastructure Cost: ~$338 / month** (untested baseline; scales to ~$950/mo at 50,000 DAU).

### 4.4 Tier Boundaries & Data Lifecycle
- **Free Forever ($0):**
  - Operates **100% offline-first**. 
  - Snowplow rollover runs locally on-device via shared pure TypeScript function `computeSnowplowRollover()` executed upon app foregrounding, requiring zero server calls.
  - *Data Boundary:* No cloud backup is provided on Free. Device loss without local JSON/CSV export results in permanent data loss.
- **14-Day Reverse Trial Downgrade Lifecycle:**
  - On Day 15, un-upgraded accounts revert to Free Forever.
  - Primary device retains 100% of tasks locally with zero data loss.
  - Multi-device sync pauses; secondary devices become read-only.
  - Cloud database replica is held for a 30-day grace period to allow re-activation, then purged under DPDP/GDPR storage limitation requirements.
- **Founder Lifetime Pass ($149):**
  - Capped at 1,000 seats enforced via a database transaction counter (`SELECT id FROM "SystemConfig" FOR UPDATE`).
  - Pre-purchase availability check endpoint (`GET /api/billing/founder-availability`) prevents purchase initiation if cap is reached. Refund policy defined for store race conditions.
  - Annual fair-use cloud AI cap: 10,000 task decompositions/year ($2.20 annualized AI liability against $104.30 net revenue).
  - Grants access to a private Discord/community channel with active moderation rules (no access to internal administrative consoles).

---

# PART II: TECHNICAL STATUS, ARCHITECTURAL AUDIT & DILIGENCE MATRIX

## 5. Architectural Verification & Security Posture

### 5.1 Concurrency, Cryptography & Threat Neutralization

```
┌────────────────────────────────────────────────────────────────────────┐
│               CONCURRENCY & SECURITY MITIGATION MATRIX                 │
├─────────────────────────┬──────────────────────┬───────────────────────┤
│ Risk Domain             │ Failure Mode         │ Implemented Control   │
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Event Loop Starvation   │ CPU-bound scryptSync │ promisify(scrypt)     │
│ (DoS on auth routes)    │ freezes Node loop    │ offloaded to libuv    │
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Referral TOCTOU Race    │ Parallel claims      │ Atomic conditional    │
│ (Exploiting XP bounty)  │ bypass 24h cooldown  │ updateMany predicate  │
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Stateless JWT Session   │ Lost/stolen tokens   │ tokenVersion in DB    │
│ Hijacking               │ valid for 30 days    │ with Redis TTL cache  │
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Prompt Injection &      │ Adversarial escape   │ Delimiter stripping,  │
│ System Prompt Leakage   │ & payload injection  │ local regex WAF + Zod │
└─────────────────────────┴──────────────────────┴───────────────────────┘
```

#### Detailed Threat Evaluation:
1. **Event Loop Starvation & scrypt Semaphore:**
   - Password hashing uses asynchronous `promisify(crypto.scrypt)` on Node's C++ `libuv` threadpool.
   - *Cryptographic Configuration:* Target production parameters conform to OWASP recommendations: $N = 131,072$ ($2^{17}$), $r = 8$, $p = 1$, with `maxmem: 256 * 1024 * 1024` (128MB per derivation).
   - *Concurrency Semaphore:* To prevent container memory exhaustion, a concurrency semaphore limits simultaneous derivations to 4 threads; queue is capped at 20 requests, rejecting excess bursts with HTTP 503 `Retry-After: 5`.
2. **Referral TOCTOU Race Mitigation:**
   - Evaluated via an atomic conditional `updateMany` mutation in `backend/src/routes/user.ts`:
   ```typescript
   const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
   const result = await prisma.user.updateMany({
     where: {
       id: userId,
       OR: [
         { lastReferralShareTime: null },
         { lastReferralShareTime: { lte: twentyFourHoursAgo } }
       ]
     },
     data: {
       xpPoints: { increment: 250 },
       lastReferralShareTime: new Date()
     }
   });
   if (result.count === 0) {
     res.status(429).json({ success: false, error: 'Referral cooldown active' });
     return;
   }
   ```
   This executes as a single atomic SQL `UPDATE ... WHERE ...` statement evaluated inside PostgreSQL's transaction engine. Duplicate parallel requests return HTTP 429.
3. **Session Invalidation & Redis Token Cache:**
   - JWT payloads encode `userId` and an integer `tokenVersion`. On each authenticated request, `tokenVersion` is verified against an in-memory TTL cache (backed by Redis in multi-node deployments). Revoking a user's sessions globally requires incrementing `tokenVersion` in PostgreSQL and deleting the Redis key, terminating tokens across all devices within sub-second latency.
4. **Proxy Trust & Rate Limiting:**
   - Backend Express configuration sets `app.set('trust proxy', 1)` in `backend/src/index.ts`, ensuring client IP headers from AWS ALB are accurately mapped.
   - Authentication routes use **exponential backoff tarpitting** backed by shared Redis counters, preventing brute-force attacks without enabling targeted account lockouts of legitimate users.
5. **LLM Ingress Sanitization & Boundary Delimiters:**
   - Untrusted inputs strip delimiter strings (`<<<` and `>>>`) before interpolation into prompt wrappers (`<<<USER_UNTRUSTED_INPUT>>>`).
   - Tasks identified as containing sensitive medication, health, or crisis indicators are **100% intercepted and parsed via local offline heuristics**, with zero cloud LLM transmission (`backend/src/routes/ai.ts`).
   - Responses are strictly validated via Zod `.strip()`, discarding unexpected JSON keys or injected executable strings. Output is rendered strictly as plain text on the client.

---

## 6. Founder Command Center: Hardening & Isolation Roadmap

The prototype admin console is located at `/founder-vault`. In production, this route is disabled by default across all environments:

```
CURRENT DEVELOPMENT CONFIGURATION
┌────────────────────────────────────────────────────────┐
│ Public API Host (:4000)                                │
│   ├── /api/auth, /api/tasks, /api/user                 │
│   └── /founder-vault (Disabled across all environments  │
│       unless ENABLE_FOUNDER_VAULT=true is set)         │
└────────────────────────────────────────────────────────┘

TARGET PRODUCTION ARCHITECTURE
┌────────────────────────────────────────────────────────┐
│ Public Customer API Host (:4000)                       │
│   └── /api/auth, /api/tasks, /api/user                 │
└────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────┐
│ Isolated Admin Container (Internal VPC / Port 4001)    │
│   ├── Gated behind Corporate SSO / Hardware MFA        │
│   ├── Strict VPN / IP Allowlisting                     │
│   ├── Two-Person Approval for Global Broadcast Banners │
│   ├── Formula-Injection Shield on CSV Exports          │
│   └── Ops Copilot restricted to aggregated numbers     │
└────────────────────────────────────────────────────────┘
```

### 6.1 Admin Hardening Checklist
- [x] **Global Environment Killswitch:** Implemented `ENABLE_FOUNDER_VAULT` flag check in `backend/src/routes/founder.ts`, disabling the admin portal by default across all environments.
- [x] **CSV Formula Injection Shield:** Implemented sanitization escaping leading arithmetic and control characters (`=`, `+`, `-`, `@`, `\t`, `\r`) with a leading single quote (`'`).
- [x] **Broadcast Text Restriction:** Broadcast announcements are restricted to plain text (no HTML, no links) to prevent phishing vectors.
- [x] **Proxy Header Resolution:** `app.set('trust proxy', 1)` configured for accurate admin session auditing.
- [ ] **Physical Service Separation (Release Blocker):** Move `/founder-vault` out of the public customer API process to an internal, VPN-gated administration service.
- [ ] **Admin AI Copilot Isolation:** The administrative AI copilot receives strictly aggregated numerical metrics (e.g. `"DAU: 1280, ActiveBroadcast: none"`). Raw user task strings must be excluded from admin copilot context.
- [ ] **Cookie Hardening:** In staging/production, admin cookies must enforce `SameSite=Strict`, `Secure=true`, `HttpOnly=true`, and CSRF token verification.

---

## 7. Privacy, Compliance & Data Governance

### 7.1 Cross-Border Regulatory Matrix & Age Policy

| Regulation | Jurisdiction | Architecture Compliance Mandate | Status |
|---|---|---|---|
| **Audience Age Policy** | Global | Target audience: **18+ adults**. Neutral age gate implemented at signup. Cleanly complies with DPDP Act 2023 parental consent rules and COPPA without requiring digital guardian verification infrastructure. | **Policy Mandate:** App Store age rating set to **17+ (Adult/Wellness)**; Terms of Service restrict registration to adults 18+. |
| **DPDP Act 2023** | India | Notice, affirmative consent, purpose specification, user erasure rights. | **Partial:** One-tap complete account and data wipe implemented (`DELETE /api/user/account`). Notice & pre-trial consent flow is a Release Blocker. |
| **GDPR (Art. 9)** | EU / UK | Special-category health data classification requires explicit, revocable consent before processing. | **Roadmap:** Granular client-side opt-in modal before enabling cloud backup or AI task breakdown. |
| **FTC Health Breach** | USA | Regulates consumer wellness applications collecting health telemetry outside HIPAA. | **Roadmap:** Incident response procedure and 60-day notification protocol. |

### 7.2 Subprocessors & Data Pipeline
Task and operational telemetry is strictly compartmentalized across approved subprocessors:

| Subprocessor | Purpose | Data Transmitted | Privacy Safeguard |
|---|---|---|---|
| **Google Cloud / Vertex AI** (us-central1) | Cognitive task breakdown (opt-in) | Pseudonymized & minimized discretionary task titles (Zero health/crisis data) | Enterprise paid API agreement; prompts contractually excluded from model training. |
| **Amazon Web Services (AWS)** (us-east-1) | Hosting (ECS) & managed PostgreSQL (RDS) | Encrypted user records, email, task schedule | AES-256 database encryption at rest; TLS 1.3 in transit. |
| **Upstash / AWS ElastiCache** | Distributed Redis rate limiting & session cache | Hashed user IDs & IP rate-limit counters | Ephemeral in-memory data with TTL eviction; zero task content stored. |
| **Sentry** | Crash reporting & error diagnostics | Exception stack traces & application state | **State capture disabled;** breadcrumb scrubbing filters out task text, emails, and health tokens. |
| **Amazon SES / Resend** | Transactional authentication emails | User email address & 6-digit one-time passcodes | Zero task content transmitted; delivery logs retained for 30 days only. |
| **Apple App Store & Google Play** | Subscription billing & in-app purchases | Anonymized store receipt tokens | No task or schedule data transmitted; handled via native store APIs. |
| **Discord / Slack** | Founder community forum | User handle & community chat messages | Completely decoupled from production infrastructure; governed by Code of Conduct. |

---

## 8. Verification Audit & Pre-Release Gap Analysis

### 8.1 Automated Test Suite Verification (126 Tests)
Executed via `frontend/run_all_tests.js` anchored at commit `061b6c4` with **100% pass rate (126/126 passing)**:
- **Classifier Regression Suite (81 Tests in `survivalClassifierTest.ts`):** Validates essential self-care routines (vitamins, hydration, meals, hygiene, rest), social dining exceptions, third-party errands, and prescriber protection.
- **System Invariants Suite (45 Tests in `systemInvariantsTest.ts` across 11 Groups):**
  - *Group 1:* Snowplow rollover, in-progress active task protection, and midnight derivations.
  - *Group 2:* Offline outbox idempotency, client-task UUID matching, and dead-letter queue (DLQ) preservation.
  - *Group 3:* Execution ordering (outbox synchronization strictly precedes remote fetch).
  - *Group 4:* Deletion & privacy verification (local store wipe + cloud database purge).
  - *Group 5:* Guest task isolation during account creation.
  - *Group 6:* Timezone derivation (UTC, Asia/Kolkata +05:30, America/Los_Angeles -07:00 PDT, and post-DST -08:00 PST).
  - *Group 7:* Focus timer arithmetic and endsAt timestamp shifting.
  - *Group 8:* Universal Inbox isolation and plannedDate normalization.
  - *Group 9:* User override persistence across task title edits.
  - *Group 10:* Prescriber authority protection and social companion matching.
  - *Group 11:* Bad Day Mode `isFixed` commitment preservation, fixed commitments overdrive handling, and crisis/medication zero third-party LLM leakage routing.

### 8.2 Comprehensive Pre-Release Gap Matrix (Release-Blocking Checklist)

| Component | Current State | Production Release Requirement | Priority |
|---|---|---|---|
| **Mobile Runtime & SDK** | Expo SDK 52 (Development) | Upgrade to current Expo SDK release meeting latest App Store minimums (Xcode 16+ / latest iOS SDK, Android API 35/36 targetSdk). | **BLOCKER** |
| **Database Tier** | Local Docker PostgreSQL | Managed PostgreSQL (AWS RDS Multi-AZ) with automated daily snapshots and point-in-time recovery. | **BLOCKER** |
| **Admin Surface** | `/founder-vault` behind env flag | Decoupled admin container on internal VPC behind corporate SSO/MFA and IP allowlisting. | **BLOCKER** |
| **At-Rest Storage (Mobile)** | Plaintext AsyncStorage | Encrypted local storage on iOS/Android using AES-256 with key stored in hardware SecureStore / Keychain, paired with 1-tap manual JSON export/import. | **BLOCKER** |
| **Consent & Privacy Policy** | Terms of Service draft | Pre-trial affirmative consent modal (GDPR Art. 9 / DPDP) and published Privacy Policy / Store Privacy Labels. | **BLOCKER** |
| **In-App Billing Validation** | Server-managed trial | In-app purchase receipt validation for StoreKit 2 and Google Play Billing (`/api/billing/verify-receipt`). | **BLOCKER** |
| **Redis Distributed Cache** | In-memory maps | Redis deployment for shared IP rate limiting, login tarpitting, and tokenVersion session cache. | **BLOCKER** |
| **Server Capacity Gate** | Client-enforced capacity | Express middleware audit flag: soft advisory warning (`capacityWarning: true`) without rejecting overdriven tasks with 4xx. | High |
| **Task Cascade Limits** | Single-task shift (+15m) | Boundary test verifying cascading downstream shifts push past 240 units into Gentle Overdrive without corrupting day boundaries. | High |
| **Network Telemetry** | Local interval check | Native `NetInfo` listener integration for instantaneous offline transitions. | High |
| **Push Notifications** | In-app visual timer | Native Expo Notifications for transition buffer countdowns and focus timer completion. | Medium |
| **Apple Authentication** | Native email/password + guest | Sign in with Apple (SIWA) + Apple token revocation endpoint (conditional upon adding Google OAuth). | Medium |
| **Independent Security Audit** | Internal adversarial reviews | Third-party accredited penetration test of authentication, API endpoints, and admin surface. | Medium |

---

## 9. Technical & Executive Summary

Project Cove has completed six cycles of internal adversarial review and architectural hardening, evolving into an **internally reviewed, mathematically verified pre-release software candidate (v2.5.0-rc, Commit `061b6c4`)**.

By anchoring its value proposition in **exact LCM 240 energy arithmetic**, **zero-guilt cognitive pacing heuristics**, a **cost-efficient local-first parsing architecture ($0.0022/user/mo)**, and **hardened concurrency controls**, Cove presents a defensible, high-retention alternative to conventional productivity applications. Completing the release-blocking checklist (Expo runtime upgrade, managed database migration, Redis caching, and admin VPC isolation) will position the company for an enterprise-ready commercial launch.
