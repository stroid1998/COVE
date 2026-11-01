# Project "Capacity" — System Architecture Dossier
**Version:** 1.0.0 (Candidate Architecture)  
**Target Environments:** Apple App Store (iOS), Google Play Store (Android), Web (Desktop/Mobile)  
**Philosophy:** Daily Energy Budgeting • Zero-Guilt Protocol • Hybrid Architecture (Local-First Offline Resilience + Optional Cloud Sync)

---

## 1. System Overview & Cognitive Ergonomics

Traditional daily planners and calendar blocking tools are built around rigid clock grids, red "Overdue" badges, and broken streaks. For individuals who experience cognitive overload, executive dysfunction, or time blindness, these anti-patterns provoke task paralysis and avoidance.

**Capacity** replaces rigid time allocation with a **finite daily energy budget**:
- **Spoon Theory:** 12 spoons daily
- **Focus Fuel / Mental RAM:** 16 drops / GB daily
- **Energy Battery:** 20 energy units daily

Every commitment is budgeted against the user's finite daily capacity. When plans fall behind, the app never shows alarming red badges or broken streaks; instead, it offers the **Zero-Guilt Snowplow** to roll unfinished commitments forward with staggered transition buffers.

---

## 2. Hybrid Architecture & Network Boundary Guarantees

To ensure complete transparency regarding data safety and privacy:

```
┌────────────────────────────────────────────────────────┐
│                      CAPACITY                          │
├───────────────────────────┬────────────────────────────┤
│   GUEST MODE (Default)    │   ACCOUNT MODE (Optional)  │
│   • 100% On-Device        │   • Opt-In Cloud Backup    │
│   • Zero Network Calls    │   • Tenant-Scoped Prisma   │
│   • Sandboxed AsyncStorage│   • PostgreSQL Database    │
│   • On-Device Regex Engine│   • Cascading Account Wipe │
└───────────────────────────┴────────────────────────────┘
```

1. **Guest Mode (Default):**
   - Operates 100% locally on-device.
   - All store mutations (`addTask`, `deleteTask`, `updateTask`, `snowplow`, `toggleCompletion`) are strictly guarded (`if (state.isAuthenticated)`).
   - In Guest Mode, **zero network calls** are transmitted. All data persists in platform-sandboxed `AsyncStorage`.
2. **Account Mode (Optional):**
   - When a user explicitly signs in, tasks and profile settings synchronize to a PostgreSQL database via an Express REST API over TLS (HTTPS).
   - Every database query is strictly tenant-scoped (`where: { userId: req.user.id }`), completely preventing Insecure Direct Object References (IDOR).
   - Storage is **not** end-to-end encrypted (E2EE), but encrypted in transit via TLS and protected at rest within PostgreSQL with user-scoped isolation.
3. **Natural Language Parsing & Privacy Disclosure:**
   - By default, all task estimation runs 100% on-device using a deterministic regex tokenizer (`InvisibleAIEstimator`). No prompt text leaves the device.
   - An optional **Cloud AI Assist** toggle is available in Settings. When enabled by the user, task prompt text is sent to Google's Gemini API for semantic parsing. When disabled, zero external AI calls occur.

---

## 3. Mathematical Normalization: The LCM(240) Base Unit Scale

### The Problem
Converting weights directly between metaphors using floating-point math and `Math.round()` caused cumulative rounding drift:
$$\text{Spoons (12)} \longrightarrow \text{Battery (20)} \longrightarrow \text{Fuel (16)} \longrightarrow \text{Spoons (12)}$$
Over multiple switches, a 1-spoon task either collapsed to zero or inflated irreversibly.

### The Solution: Canonical Integer Units
$$\text{LCM}(12, 16, 20) = 240$$

All task effort is stored internally in Zustand and in PostgreSQL as an immutable integer `baseUnits` ($1 \le \text{baseUnits} \le 240$):
- **1 Spoon** = $240 / 12 = 20\text{ base units}$
- **1 Drop (Fuel/RAM)** = $240 / 16 = 15\text{ base units}$
- **1 Energy Unit** = $240 / 20 = 12\text{ base units}$

### Render-Time Derivation & Visual List Parity
Individual task cards display integer units derived from canonical base units:
$$\text{DisplayWeight} = \max\left(1, \operatorname{round}\left(\frac{\text{baseUnits}}{240 / \text{maxQuota}}\right)\right)$$

To eliminate cognitive dissonance between individual task cards and the daily meter, the capacity meter sums the visible task display units directly:
$$\text{UsedUnits} = \sum_{\text{tasks}} \text{task.ramCost}$$
$$\text{UsagePercentage} = \min\left(100, \max\left(0, \operatorname{round}\left(\frac{\text{UsedUnits}}{\text{DailyQuota}} \times 100\right)\right)\right)$$

This ensures that if a user sees tasks weighted 1, 1, and 1 spoon on screen, the header meter displays exactly **3 / 12 Spoons**, eliminating fractional visual discrepancies.

---

## 4. Bounded, Capacity-Capped & Timezone-Aware Snowplow

The Snowplow rolls forward unfinished tasks without shame, backed by four critical safeguards:

1. **Strict Date Bounds:** The query filters tasks where `isCompleted: false` and either `plannedDate <= currentLogicalDate` or `startTime <= now`. Future appointments (e.g., next week) are never moved.
2. **Capacity Capping & Universal Inbox Overflow:**
   - To prevent an overwhelming "13-hour day" when rolling over a large backlog, tomorrow's schedule is capped at the user's daily capacity (240 base units).
   - Tasks that fit are scheduled starting at 9:00 AM with 10-minute restorative transition buffers.
   - Any excess backlog tasks are **safely parked into the Universal Inbox** (`startTime: null`, `plannedDate: null`), protecting the user from morning panic.
3. **Timezone Awareness & Schedule Collision:**
   - The client passes `timezoneOffsetMinutes` (e.g. `new Date().getTimezoneOffset()`). The server computes 9:00 AM in the user's local timezone.
   - Rolled tasks inspect tomorrow's existing scheduled appointments to sequence after morning commitments without collisions.
4. **Client & Server Parity:** Both `backend/src/routes/tasks.ts` and `frontend/src/store/useCapacityStore.ts` execute the exact same capping, buffer, and inbox overflow logic.

```typescript
// Excerpt from backend/src/routes/tasks.ts
const existingTomorrowTasks = await prisma.task.findMany({
  where: {
    userId,
    isCompleted: false,
    OR: [
      { plannedDate: nextPlannedDate, startTime: { not: null } },
      { startTime: { gte: new Date(userNineAmUtcMs), lte: new Date(bedtimeUtcMs) } }
    ]
  },
  orderBy: { startTime: 'asc' }
});

const existingCapacityUsed = existingTomorrowTasks.reduce((acc, t) => acc + (t.baseUnits || 30), 0);
let remainingCapacity = Math.max(0, 240 - existingCapacityUsed);

const updates = tasksToRoll.map((t) => {
  const taskBaseUnits = t.baseUnits || 30;
  const dur = t.durationMinutes || 30;

  if (taskBaseUnits <= remainingCapacity && (cursorMs + dur * 60000) <= bedtimeUtcMs) {
    const taskStart = new Date(cursorMs);
    cursorMs += (dur + 10) * 60000; // 10m restorative transition buffer
    remainingCapacity -= taskBaseUnits;

    return prisma.task.update({
      where: { id: t.id },
      data: { startTime: taskStart, plannedDate: nextPlannedDate, isRolledOver: true }
    });
  } else {
    // Gracefully overflow excess tasks into Universal Inbox
    return prisma.task.update({
      where: { id: t.id },
      data: { startTime: null, plannedDate: null, isRolledOver: true }
    });
  }
});
```

---

## 5. Context-Aware Physiological Shield & Automated Test Corpus

The `InvisibleAIEstimator` protects essential physiological routines during **Emergency Bad Day Mode** (-50% capacity).

To eliminate false positive traps (e.g. "dinner with in-laws", "lunch with CEO", "hydrate the plants", "bath mat to laundromat"), a two-tier classification pipeline is used:

1. **Negative Context Guard:** Interpersonal, social, business, gardening, and domestic cleaning patterns immediately disqualify tasks from survival classification.
2. **Positive Context Matching:** Solo bodily nourishment, hydration, personal hygiene, and medication/vitamin intake are identified.
3. **Automated Test Corpus:** Verified against a 58-phrase automated test suite (`frontend/src/services/survivalClassifierTest.ts`) with 100% pass rate.

---

## 6. Account Erasure & Data Deletion Compliance

- **Apple Guideline 5.1.1(v):** The Settings screen provides a dedicated *"Delete Account & Wipe Local Data"* action.
- **Foreign Key Cascading:** `schema.prisma` applies `onDelete: Cascade` on the `Task` model relation. Deleting a user instantly wipes all associated tasks, sessions, and records in PostgreSQL without orphan data.
- **Web Account Deletion (Google Play Data Safety):** A public endpoint at `https://capacity.app/delete-account` allows users to request account deletion with identity verification.
- **Data Retention Disclosure:** Upon account deletion, live database records are immediately purged. Encrypted database backups expire automatically within a 30-day retention window.

---

## 7. Known Limitations & Active Roadmap

1. **Expo SDK Toolchain Roadmap:**
   - Current development environment runs on Expo SDK 52.
   - For final App Store Connect (Xcode 26 / iOS 26 SDK) and Google Play (Android 16 / API 36) submissions, the repository is architected for zero-breaking-change upgrade to Expo SDK 54 (`npx expo install expo@^54.0.0`).
2. **Long-Term Trend Insights:**
   - Future versions will introduce a multi-day pacing trendline to gently surface when a user has operated in overdrive for 3 consecutive days.
3. **Regulatory Status:**
   - Capacity is a self-directed wellness and organization tool designed to support cognitive pacing. It is not a medical device and is not intended to diagnose, treat, cure, or prevent any medical condition.
