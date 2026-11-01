# Project "Cove" — The Neurodivergent Daily Planner

**Cove** is a cross-platform mobile daily planner (iOS, Android, and Web) engineered for users with ADHD, autism, and executive dysfunction. Rather than inducing guilt or sensory overload, Cove functions as a calming cognitive prosthetic built on a strict **Zero-Error Protocol**.

---

## 1. Technology Stack & Architecture

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React Native (Expo SDK 52) — Cross-platform iOS, Android, Web |
| **Language** | Strict TypeScript (`strict: true`, `noImplicitAny: true`, zero `any` types) |
| **State & Offline** | Zustand + `@react-native-async-storage/async-storage` persistence |
| **Backend** | Node.js + Express + Zod payload validation |
| **Database** | PostgreSQL (`postgres:16-alpine`) + Prisma ORM |
| **AI Integration** | Google Gemini Flash-Lite (`gemini-2.0-flash-lite`) with strict JSON schema + deterministic local NLP fallback |

---

## 2. Core Psychology & App Mechanics

1. **Mental RAM Budgeting (Not Time Management)**
   - Users set their daily cognitive capacity (`8 GB` Low Capacity to `32 GB` Full Capacity).
   - Every scheduled task drains Mental RAM (`ramCost`).
   - Visual **RAM Usage Battery** tracks live load. Exceeding daily RAM gently blocks scheduling and suggests moving the task to tomorrow or saving to the Universal Inbox.
2. **Visual Timeline & Automatic 15-Minute Transition Buffers**
   - Tasks render as calm visual blocks on the timeline.
   - Whenever two consecutive scheduled tasks change context/category (e.g., `ADMIN` -> `FOCUS`), the engine automatically injects a **15-minute Transition Buffer** (`15-minute transition buffer. Context change between task categories.`).
3. **The Snowplow (Guilt-Free Rollover)**
   - Unfinished tasks **never** turn red or display "Overdue".
   - A single click on the **Snowplow** button rolls all incomplete tasks forward to tomorrow (`isRolledOver: true`).
4. **Anti-Streak XP System**
   - Completing tasks awards XP (`ramCost * 10`).
   - Extended absences never reset streaks or deduct XP.
5. **Emergency "Bad Day" Button**
   - One-tap panic button that immediately halves the day's Mental RAM budget by 50%, hides professional/heavy tasks, and leaves only essential survival routines (`isSurvivalTask: true`).
6. **Hyperfocus ("Riding the Wave")**
   - Active tasks feature a `Hyperfocus: Extend time (+15m)` control that extends the current task block and silently pushes all subsequent tasks forward so nothing overlaps.
7. **Universal Inbox & External Connectors**
   - Unscheduled tasks live in the Universal Inbox (`startTime: null`) until scheduled onto the timeline.
   - Includes API hooks for **GitHub**, **Upwork**, and **Notion** (`/api/integrations/:provider/status` & `/api/integrations/:provider/sync`).

---

## 3. UI/UX "Soft Structure" Design System

- **Sensory-Safe Backgrounds:** Warm off-white (`#F7F5F0`) in Light Mode and warm dark gray (`#1C1C1E`) in Dark Mode. No pure white (`#FFFFFF`) or pure black (`#000000`).
- **Pastel Category Palette:**
  - `FOCUS` (Deep Work) -> Sage Green (`#9CAF88`)
  - `ADMIN` (Chores) -> Muted Lavender (`#B5A6C9`)
  - `MEETINGS` (Social) -> Warm Terracotta (`#D99C78`)
  - `REST` (Recovery) -> Pale Sky Blue (`#A8C6D9`)
- **The "Now" Anchor:** Only the currently active task block renders with high contrast and active timer controls; all other blocks remain softly muted.
- **Progressive Disclosure & Literal Microcopy:** Single text input (*"What's on your mind?"*) and strictly literal microcopy (`"Task saved"`, `"Schedule full"`, `"Move to tomorrow"`).

---

## 4. Running the Project

### 1. Start PostgreSQL Database
```bash
docker compose up -d
```

### 2. Start Backend API Server
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run dev
```

### 3. Start Expo Mobile / Web App
```bash
cd frontend
npm install --legacy-peer-deps
npm run start
```

---

## 5. Database Roles, Isolation & Deployment Security

### Principle of Least Privilege
The backend application connects to PostgreSQL using the unprivileged `cove_app` role:
- `cove_app` has **zero DDL privileges** (`CREATE`, `DROP`, `ALTER` revoked on schema `public`).
- Access to migration tracking (`_prisma_migrations`) is revoked.
- Permissions are strictly limited to DML (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) on application tables (`"User"`, `"Task"`).

### Environment-Specific Database Grants (`scripts/db-grants.sql`)
1. **Local Development & Test Isolation:**
   To guarantee local test runners (`npm run test:security`, `npm run test:e2e`) never touch or contaminate development data, `cove_app` has `CONNECT` revoked on `capacity_db` and granted strictly on `capacity_test`. The local dev server connects as `postgres` or via a dedicated dev role.
2. **Staging & Production Deployment:**
   In staging or production environments, execute:
   ```sql
   GRANT CONNECT ON DATABASE cove_production TO cove_app;
   \i scripts/db-grants.sql
   ```
   Do not run the local test-isolation revoke command against staging or production databases.

### Security & Mutation Testing
```bash
# Run security invariant and vulnerability regression suite
npm --prefix backend run test:security

# Run reproducible security mutation suite (11/11 production targets)
node scripts/mutate.mjs
```
