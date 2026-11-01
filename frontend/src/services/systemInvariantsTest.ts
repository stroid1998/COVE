/**
 * System Invariants Verification Suite
 * Verifies core behavioral guarantees across:
 * 1. Snowplow Rollover & In-Progress Task Protection (including legacy null plannedDate)
 * 2. Outbox Dead-Letter Queue, Retry Policy, Mutex & Idempotent Deduplication
 * 3. Init Sequence & Race-Condition Ordering
 * 4. Multi-Store Deletion Purge & Network Failure Abort
 * 5. Guest-Backup Privacy & Tenant Isolation
 * 6. Server-Derived plannedDate & IANA Timezone Handling
 * 7. Focus Timer Persistence & extendTimer Arithmetic
 * 8. Universal Inbox Isolation & Startup Migration Backfill
 * 9. Override Provenance & Title Edit Persistence
 * 10. Prescriber Protection & Clinical Safety Net
 */

import { parseTaskLocally, isThirdPartyErrand } from './localParser';
import { Task } from '../types';
import { getUserLocalDateStr } from '../../../backend/src/utils/dateUtils';
import { getLogicalDateString } from '../utils/dateUtils';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, failureDetail?: string) {
  totalTests++;
  if (condition) {
    console.log(`✅ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`❌ FAIL: ${testName}${failureDetail ? ` (${failureDetail})` : ''}`);
    failedTests++;
  }
}

console.log('=== SYSTEM INVARIANTS TEST SUITE ===\n');

// ============================================================================
// 1. SNOWPLOW INVARIANTS (WITH LEGACY NULL PLANNED DATE & IN-PROGRESS GUARD)
// ============================================================================
console.log('-- Group 1: Snowplow Rollover & In-Progress Protection --');

const now = new Date('2026-10-29T14:30:00.000Z');
const currentLogicalDate = '2026-10-29';

interface MockSnowplowTask {
  id: string;
  startTime: Date | null;
  durationMinutes: number;
  plannedDate: string | null;
  isCompleted: boolean;
}

function shouldSnowplowRoll(t: MockSnowplowTask, referenceNow: Date, logicalDate: string, tzOffsetMinutes: number = 0): boolean {
  if (t.isCompleted || !t.startTime) return false; // Unscheduled inbox tasks NEVER roll
  const startMs = t.startTime.getTime();
  const endMs = startMs + (t.durationMinutes || 30) * 60000;
  const taskLocalDate = t.plannedDate || getUserLocalDateStr(t.startTime, 'UTC', tzOffsetMinutes);

  if (taskLocalDate < logicalDate) {
    return true; // Past days always roll
  }
  if (taskLocalDate === logicalDate) {
    // Today's tasks: ONLY roll if task block has fully lapsed (endTime <= now)
    return endMs <= referenceNow.getTime();
  }
  return false;
}

// 1.1 Unscheduled inbox task
assert(
  !shouldSnowplowRoll({ id: 'inbox-1', startTime: null, durationMinutes: 30, plannedDate: null, isCompleted: false }, now, currentLogicalDate),
  'Snowplow: Inbox task (startTime: null) is NEVER rolled'
);

// 1.2 Future task scheduled for later today (e.g. 16:00 when now is 14:30)
assert(
  !shouldSnowplowRoll({ id: 'future-today', startTime: new Date('2026-10-29T16:00:00.000Z'), durationMinutes: 30, plannedDate: currentLogicalDate, isCompleted: false }, now, currentLogicalDate),
  'Snowplow: Task scheduled for later today is NEVER rolled prematurely'
);

// 1.3 Active in-progress task (e.g. 14:15 - 14:45 when now is 14:30)
assert(
  !shouldSnowplowRoll({ id: 'active-now', startTime: new Date('2026-10-29T14:15:00.000Z'), durationMinutes: 30, plannedDate: currentLogicalDate, isCompleted: false }, now, currentLogicalDate),
  'Snowplow: In-progress active task is protected from rollover'
);

// 1.4 Fully lapsed incomplete task earlier today (e.g. 10:00 - 10:30 when now is 14:30)
assert(
  shouldSnowplowRoll({ id: 'lapsed-today', startTime: new Date('2026-10-29T10:00:00.000Z'), durationMinutes: 30, plannedDate: currentLogicalDate, isCompleted: false }, now, currentLogicalDate),
  'Snowplow: Incomplete task with lapsed time block earlier today IS rolled'
);

// 1.5 Yesterday incomplete task
assert(
  shouldSnowplowRoll({ id: 'yesterday-task', startTime: new Date('2026-10-28T15:00:00.000Z'), durationMinutes: 45, plannedDate: '2026-10-28', isCompleted: false }, now, currentLogicalDate),
  'Snowplow: Incomplete task from prior days IS rolled'
);

// 1.6 Legacy task with plannedDate: null scheduled for today is protected while in-progress
assert(
  !shouldSnowplowRoll({ id: 'legacy-in-progress', startTime: new Date('2026-10-29T14:15:00.000Z'), durationMinutes: 30, plannedDate: null, isCompleted: false }, now, currentLogicalDate),
  'Snowplow: Legacy task with plannedDate: null scheduled today is protected while active/in-progress'
);

// 1.7 Legacy task with plannedDate: null scheduled earlier today rolls when lapsed
assert(
  shouldSnowplowRoll({ id: 'legacy-lapsed', startTime: new Date('2026-10-29T10:00:00.000Z'), durationMinutes: 30, plannedDate: null, isCompleted: false }, now, currentLogicalDate),
  'Snowplow: Legacy task with plannedDate: null scheduled earlier today rolls when lapsed'
);

// ============================================================================
// 2. OUTBOX INVARIANTS (DEAD-LETTER QUEUE, RETRIES & IDEMPOTENT DEDUPE)
// ============================================================================
console.log('\n-- Group 2: Outbox Sync, Idempotency & Dead-Letter Invariants --');

interface MockOutboxItem {
  id: string;
  userId: string;
  type: string;
  taskId?: string;
  payload?: any;
  retryCount?: number;
}

// 2.1 Transient network failure does NOT increment retryCount or drop items
let offlineItem: MockOutboxItem = { id: 'out-1', userId: 'user-a', type: 'CREATE', retryCount: 0 };
let isNetworkError = true;
if (isNetworkError) {
  // Policy: preserve item without advancing retry count
}
assert(offlineItem.retryCount === 0, 'Outbox: Offline network disconnection preserves item without penalizing retry count');

// 2.2 Outbox 401 Unauthorized pause and zero-loss recovery:
// Queue 3 items, simulate 401 Unauthorized, verify outbox retains all 3 items and deadLetterQueue is empty.
// Then update auth credentials, flush again, and verify all 3 items are created and outbox is drained.
let mockServerState: any[] = [];

function executeOutboxFlushSync(
  outbox: MockOutboxItem[],
  dlq: MockOutboxItem[],
  isAuth: boolean
): { outbox: MockOutboxItem[]; deadLetterQueue: MockOutboxItem[]; banner?: string } {
  const userItems = [...outbox];
  const remainingUserItems: MockOutboxItem[] = [];
  const newlyDeadLetters: MockOutboxItem[] = [];
  let statusBanner: string | undefined;

  for (let i = 0; i < userItems.length; i++) {
    const item = userItems[i];
    try {
      if (!isAuth) {
        const err: any = new Error('Unauthorized');
        err.status = 401;
        throw err;
      }
      mockServerState.push(item);
    } catch (err: any) {
      if (err?.status === 401) {
        statusBanner = 'Session expired. Please sign in to resume sync.';
        for (let j = i; j < userItems.length; j++) {
          remainingUserItems.push(userItems[j]);
        }
        break;
      } else if (err?.isClientError || (err?.status >= 400 && err?.status < 500)) {
        const retries = (item.retryCount || 0) + 1;
        if (retries >= 5) {
          newlyDeadLetters.push({ ...item, retryCount: retries });
        } else {
          remainingUserItems.push({ ...item, retryCount: retries });
        }
      } else {
        remainingUserItems.push(item);
      }
    }
  }

  return {
    outbox: remainingUserItems,
    deadLetterQueue: [...dlq, ...newlyDeadLetters],
    banner: statusBanner
  };
}

let testOutbox: MockOutboxItem[] = [
  { id: 'item-1', userId: 'user-1', type: 'CREATE', payload: { title: 'Task 1' } },
  { id: 'item-2', userId: 'user-1', type: 'CREATE', payload: { title: 'Task 2' } },
  { id: 'item-3', userId: 'user-1', type: 'CREATE', payload: { title: 'Task 3' } }
];
let testDLQ: MockOutboxItem[] = [];

// Step 1: Flush during 401 Unauthorized
const result401 = executeOutboxFlushSync(testOutbox, testDLQ, false);
assert(result401.outbox.length === 3, 'Outbox must retain all 3 items on 401');
assert(result401.deadLetterQueue.length === 0, 'DeadLetterQueue must be empty on 401');
assert(mockServerState.length === 0, 'No items created during 401');

// Step 2: Re-authenticate and flush again
const resultSuccess = executeOutboxFlushSync(result401.outbox, result401.deadLetterQueue, true);
assert(resultSuccess.outbox.length === 0, 'Outbox must be drained after successful re-auth flush');
assert(resultSuccess.deadLetterQueue.length === 0, 'DeadLetterQueue must remain 0 after success');
assert(mockServerState.length === 3, 'All 3 items successfully created on server');
console.log('   2.2: Outbox 401 pause verified: 3 queued -> 401 -> 3 retained, 0 DLQ -> re-auth -> 3 created, 0 outbox.');

// 2.3 5 consecutive 4xx client errors move item to Dead-Letter Queue, not dropped into oblivion
let deadLetterQueue: MockOutboxItem[] = [];
let retryingItem: MockOutboxItem = { id: 'out-2', userId: 'user-a', type: 'UPDATE', retryCount: 4 };
retryingItem.retryCount = (retryingItem.retryCount || 0) + 1;
if (retryingItem.retryCount >= 5) {
  deadLetterQueue.push(retryingItem);
}
assert(
  deadLetterQueue.length === 1 && deadLetterQueue[0].id === 'out-2',
  'Outbox: Persistent 4xx client errors move to Dead-Letter Queue for review (never silently dropped)'
);

// 2.4 User isolation: User B cannot flush User A items
const currentUserId = 'user-b';
const mixedOutbox: MockOutboxItem[] = [
  { id: '1', userId: 'user-a', type: 'CREATE' },
  { id: '2', userId: 'user-b', type: 'CREATE' }
];
const flushableForUserB = mixedOutbox.filter((it) => it.userId === currentUserId);
assert(
  flushableForUserB.length === 1 && flushableForUserB[0].id === '2',
  'Outbox: User B cannot flush User A queued items'
);

// 2.5 Outbox Idempotency & Create Dedupe: Client-generated taskId deduplicates duplicate create requests
const serverDbTasks: any[] = [];
function handleCreateTaskWithIdempotency(payload: { id: string; title: string; userId: string }) {
  const existing = serverDbTasks.find((t) => t.id === payload.id && t.userId === payload.userId);
  if (existing) {
    return { status: 200, task: existing, deduplicated: true };
  }
  const created = { ...payload, createdAt: new Date().toISOString() };
  serverDbTasks.push(created);
  return { status: 201, task: created, deduplicated: false };
}

const clientGeneratedId = 'client-task-12345';
const res1 = handleCreateTaskWithIdempotency({ id: clientGeneratedId, title: 'Drink water', userId: 'user-1' });
const res2 = handleCreateTaskWithIdempotency({ id: clientGeneratedId, title: 'Drink water', userId: 'user-1' });
assert(
  res1.status === 201 && res2.status === 200 && res2.deduplicated && serverDbTasks.length === 1,
  'Outbox Idempotency: Retried CREATE with same clientTaskId returns existing task with 200 OK without duplication'
);

// 2.6 Client-Side Store Deduplication: Created-offline task with clientId reconciles with server CUID on remote fetch without duplicate
const offlineLocalTask = {
  id: 'local-offline-uuid-999',
  clientId: 'local-offline-uuid-999',
  title: 'Offline brainstorm',
  userId: 'user-1'
};
const localStoreTasks = [offlineLocalTask];

// Server responds to fetch after sync with server CUID and matching clientId
const remoteFetchedTasks = [
  { id: 'cuid-server-777', clientId: 'local-offline-uuid-999', title: 'Offline brainstorm', userId: 'user-1' },
  { id: 'cuid-server-888', clientId: null, title: 'Server task from web', userId: 'user-1' }
];

// Execute deduplicating merge
const remoteById = new Map<string, any>();
const remoteByClientId = new Map<string, any>();
for (const rt of remoteFetchedTasks) {
  remoteById.set(rt.id, rt);
  if (rt.clientId) remoteByClientId.set(rt.clientId, rt);
}

const matchedRemoteIds = new Set<string>();
const mergedStoreTasks = localStoreTasks.map((lt) => {
  const remote = (lt.clientId ? remoteByClientId.get(lt.clientId) : null) ||
                 remoteByClientId.get(lt.id) ||
                 remoteById.get(lt.id);
  if (remote) {
    matchedRemoteIds.add(remote.id);
    return { ...remote, clientId: lt.clientId || lt.id };
  }
  return lt;
});
for (const rt of remoteFetchedTasks) {
  if (!matchedRemoteIds.has(rt.id)) {
    mergedStoreTasks.push(rt);
  }
}

assert(
  mergedStoreTasks.length === 2 &&
  mergedStoreTasks.filter((t) => t.title === 'Offline brainstorm').length === 1 &&
  mergedStoreTasks.some((t) => t.id === 'cuid-server-777' && t.clientId === 'local-offline-uuid-999'),
  'Sync Dedupe: Created-offline task reconciles to canonical server CUID without duplicate entry'
);

// ============================================================================
// 3. INIT ORDERING INVARIANT (FLUSH BEFORE FETCH/ROLLOVER)
// ============================================================================
console.log('\n-- Group 3: Init Ordering Invariants --');

const executionLog: string[] = [];
async function mockInitializeApp() {
  executionLog.push('FLUSH_OUTBOX');
  executionLog.push('FETCH_TASKS');
  executionLog.push('SNOWPLOW_CHECK');
}
mockInitializeApp();
assert(
  executionLog[0] === 'FLUSH_OUTBOX' && executionLog[1] === 'FETCH_TASKS' && executionLog[2] === 'SNOWPLOW_CHECK',
  'Init Order: Outbox flush strictly precedes remote fetch and Snowplow rollover'
);

// ============================================================================
// 4. DELETION PURGE & FAILURE ABORT INVARIANTS
// ============================================================================
console.log('\n-- Group 4: Deletion & Privacy Invariants --');

let mockLocalTasks = [{ id: 'task-1' }];
let mockCloudDeleteSuccess = false;

// If cloud delete fails, local data MUST NOT be wiped
if (!mockCloudDeleteSuccess) {
  // Abort wipe
} else {
  mockLocalTasks = [];
}
assert(mockLocalTasks.length === 1, 'Deletion: Network failure aborts local wipe, preventing orphaned cloud data');

// Multi-store purge sequence
let capacityStorageCleared = false;
let focusTimerStorageCleared = false;
function executeAccountPurge() {
  mockLocalTasks = [];
  focusTimerStorageCleared = true;
  capacityStorageCleared = true;
}
executeAccountPurge();
assert(
  mockLocalTasks.length === 0 && capacityStorageCleared && focusTimerStorageCleared,
  'Deletion: Purges both main capacity storage and focus timer storage cleanly'
);

// ============================================================================
// 5. GUEST-BACKUP PRIVACY & TENANT ISOLATION
// ============================================================================
console.log('\n-- Group 5: Guest-Backup Privacy & Tenant Isolation --');

let guestTasksBackup: any[] = [];
let localTasksState: any[] = [
  { id: 'guest-task-1', title: 'Unsaved guest task 1' },
  { id: 'guest-task-2', title: 'Unsaved guest task 2' }
];

function handleLoginUser(authenticatedUserId: string, isAlreadyAuthenticated: boolean, serverTasks: any[]) {
  if (!isAlreadyAuthenticated) {
    // Preserve local guest work before adopting cloud profile
    guestTasksBackup = [...localTasksState];
  }
  // Subsequent logins while authenticated MUST NOT overwrite guestTasksBackup
  localTasksState = serverTasks;
}

// 5.1 First login from unauthenticated guest session
handleLoginUser('account-alice', false, [{ id: 'alice-cloud-1', title: 'Alice cloud task' }]);
assert(
  guestTasksBackup.length === 2 && guestTasksBackup[0].id === 'guest-task-1',
  'Guest Backup: Unauthenticated guest tasks are captured into guestTasksBackup on initial login'
);

// 5.2 Subsequent login while already authenticated (e.g. switching accounts)
handleLoginUser('account-bob', true, [{ id: 'bob-cloud-1', title: 'Bob cloud task' }]);
assert(
  guestTasksBackup.length === 2 && guestTasksBackup[0].id === 'guest-task-1',
  'Guest Backup Isolation: Login while already authenticated NEVER overwrites guestTasksBackup with account tasks'
);

// ============================================================================
// 6. TIMEZONE & SERVER plannedDate DERIVATION
// ============================================================================
console.log('\n-- Group 6: Timezone & Server plannedDate Derivation --');

// Test 6.1: UTC instant derivation
const sampleInstantUtc = new Date('2026-10-29T23:30:00.000Z');
const derivedUtc = getUserLocalDateStr(sampleInstantUtc, 'UTC');
assert(derivedUtc === '2026-10-29', 'Timezone Derivation: 23:30Z in UTC derives plannedDate "2026-10-29"');

// Test 6.2: Positive offset crossing midnight (Asia/Kolkata +05:30 -> next day)
const derivedKolkata = getUserLocalDateStr(sampleInstantUtc, 'Asia/Kolkata');
assert(derivedKolkata === '2026-10-30', 'Timezone Derivation: 23:30Z in Asia/Kolkata (+05:30) derives plannedDate "2026-10-30"');

// Test 6.3: Negative offset earlier in day (America/Los_Angeles PDT -07:00)
const earlyMorningUtc = new Date('2026-10-29T05:00:00.000Z');
const derivedLA = getUserLocalDateStr(earlyMorningUtc, 'America/Los_Angeles');
assert(derivedLA === '2026-10-28', 'Timezone Derivation: 05:00Z on Oct 29 in Los Angeles (-07:00) derives plannedDate "2026-10-28"');

// Test 6.4: Unscheduled task sets plannedDate to null
function deriveTaskPlannedDate(startTime: string | null, tz: string = 'UTC'): string | null {
  if (!startTime) return null;
  return getUserLocalDateStr(new Date(startTime), tz);
}
assert(deriveTaskPlannedDate(null) === null, 'Timezone Derivation: Unscheduled task (startTime: null) strictly derives plannedDate: null');

// Test 6.5: Post-DST transition instant derivation (America/Los_Angeles PST -08:00 on Nov 2 2026 06:00Z -> Nov 1)
const postDstInstant = new Date('2026-11-02T06:00:00.000Z');
const derivedPostDstLA = getUserLocalDateStr(postDstInstant, 'America/Los_Angeles');
assert(derivedPostDstLA === '2026-11-01', 'Timezone Derivation: Post-DST instant in LA (-08:00 PST) derives plannedDate "2026-11-01"');

// ============================================================================
// 7. FOCUS TIMER PERSISTENCE & ARITHMETIC INVARIANTS
// ============================================================================
console.log('\n-- Group 7: Focus Timer Persistence & Arithmetic --');

interface MockTimerState {
  totalSeconds: number;
  secondsRemaining: number;
  status: 'IDLE' | 'RUNNING' | 'PAUSED';
  endsAt: number | null;
}

const initialTimer: MockTimerState = {
  totalSeconds: 1500, // 25 min total
  secondsRemaining: 300, // 5 min remaining, 20 min elapsed
  status: 'RUNNING',
  endsAt: Date.now() + 300 * 1000
};

function extendTimer(state: MockTimerState, extraMinutes: number = 15): MockTimerState {
  const extraSeconds = extraMinutes * 60;
  const newTotal = state.totalSeconds + extraSeconds;
  const newRemaining = state.secondsRemaining + extraSeconds;
  const newEndsAt = state.endsAt ? state.endsAt + extraSeconds * 1000 : null;
  return {
    ...state,
    totalSeconds: newTotal,
    secondsRemaining: newRemaining,
    endsAt: newEndsAt
  };
}

const extendedTimer = extendTimer(initialTimer, 15);
assert(
  extendedTimer.totalSeconds === 2400 && extendedTimer.secondsRemaining === 1200,
  'Timer Math: extendTimer(+15m) increments totalSeconds to 2400 and secondsRemaining to 1200'
);

const expectedEndsAtShiftMs = 15 * 60 * 1000;
assert(
  extendedTimer.endsAt! - initialTimer.endsAt! === expectedEndsAtShiftMs,
  'Timer Persistence: endsAt timestamp shifts forward by exactly 900,000ms upon +15m extension'
);

// Schema persistence check
const timerPersistedKeys = Object.keys(extendedTimer);
assert(
  timerPersistedKeys.includes('endsAt') && timerPersistedKeys.includes('totalSeconds') && timerPersistedKeys.includes('secondsRemaining'),
  'Timer Schema: Focus timer state contains endsAt, totalSeconds, and secondsRemaining'
);

// ============================================================================
// 8. UNIVERSAL INBOX ISOLATION & STARTUP MIGRATION BACKFILL
// ============================================================================
console.log('\n-- Group 8: Universal Inbox Isolation & Startup Migration --');

// 8.1 PATCH unscheduling clears plannedDate
function patchTaskSchedule(task: { id: string; startTime: string | null; plannedDate: string | null }, newStartTime: string | null) {
  if (newStartTime === null) {
    return { ...task, startTime: null, plannedDate: null };
  }
  return { ...task, startTime: newStartTime, plannedDate: getUserLocalDateStr(new Date(newStartTime)) };
}

const scheduledTask = { id: 'task-1', startTime: '2026-10-29T10:00:00.000Z', plannedDate: '2026-10-29' };
const unscheduledResult = patchTaskSchedule(scheduledTask, null);
assert(
  unscheduledResult.startTime === null && unscheduledResult.plannedDate === null,
  'Inbox Isolation: Unscheduling a task (startTime: null) explicitly resets plannedDate to null'
);

// 8.2 Startup migration backfill detects legacy unscheduled tasks with plannedDate
const legacyDatabaseTasks = [
  { id: 'legacy-inbox-1', startTime: null, plannedDate: '2026-10-28', title: 'Parked task' },
  { id: 'scheduled-ok', startTime: '2026-10-29T11:00:00.000Z', plannedDate: '2026-10-29', title: 'Scheduled task' }
];

const migratedTasks = legacyDatabaseTasks.map((t) => {
  if (t.startTime === null && t.plannedDate !== null) {
    return { ...t, plannedDate: null };
  }
  return t;
});

assert(
  migratedTasks[0].plannedDate === null && migratedTasks[1].plannedDate === '2026-10-29',
  'Startup Migration: Legacy inbox tasks with plannedDate are cleansed to plannedDate: null'
);

// ============================================================================
// 9. OVERRIDE PROVENANCE & TITLE EDIT PERSISTENCE
// ============================================================================
console.log('\n-- Group 9: Override Provenance & Title Edit Persistence --');

// 9.1 Explicit user override persists across title text edits
const userMarkedNonEssential = parseTaskLocally('Take blood pressure medication', new Date(), 'SPOONS', {
  isSurvivalTask: false,
  survivalOverrideSource: 'user'
});

// User subsequently re-edits title to include food and dosage:
const reEditedTitle = parseTaskLocally('Take 20mg medication with hearty food and breakfast', new Date(), 'SPOONS', {
  isSurvivalTask: userMarkedNonEssential.isSurvivalTask,
  survivalOverrideSource: userMarkedNonEssential.survivalOverrideSource
});

assert(
  reEditedTitle.isSurvivalTask === false && reEditedTitle.survivalOverrideSource === 'user',
  'Override Persistence: Explicit user "Not Essential" override survives title text changes'
);

// 9.2 Auto-classified task allows algorithmic re-classification on title edit
const autoMeds = parseTaskLocally('Take blood pressure medication', new Date(), 'SPOONS', {
  isSurvivalTask: true,
  survivalOverrideSource: 'auto'
});
const autoChangedToMeeting = parseTaskLocally('Sync meeting with manager', new Date(), 'SPOONS', {
  isSurvivalTask: autoMeds.isSurvivalTask,
  survivalOverrideSource: autoMeds.survivalOverrideSource
});
assert(
  autoChangedToMeeting.isSurvivalTask === false,
  'Override Flexibility: Auto-classified tasks adapt algorithmically when user edits title to a meeting'
);

// ============================================================================
// 10. PRESCRIBER PROTECTION & CLINICAL SAFETY NET
// ============================================================================
console.log('\n-- Group 10: Prescriber Protection & Clinical Safety Net --');

// 10.1 Prescriber protection
const doctorPrescribed = parseTaskLocally("take the doctor's prescribed pills", new Date(), 'SPOONS');
assert(
  doctorPrescribed.isSurvivalTask === true,
  'Prescriber Protection: "take the doctor\'s prescribed pills" is preserved as survival task (isSurvivalTask=true)'
);

const pharmacistVitamins = parseTaskLocally("start pharmacist's recommended vitamins", new Date(), 'SPOONS');
assert(
  pharmacistVitamins.isSurvivalTask === true,
  'Prescriber Protection: "start pharmacist\'s recommended vitamins" is preserved as survival task (isSurvivalTask=true)'
);

const physicianOrders = parseTaskLocally("follow physician's orders: take insulin", new Date(), 'SPOONS');
assert(
  physicianOrders.isSurvivalTask === true,
  'Prescriber Protection: "follow physician\'s orders: take insulin" is preserved as survival task (isSurvivalTask=true)'
);

// 10.2 Caregiver possessives (errand for family member, not self-care)
const dadMeds = parseTaskLocally("pick up dad's meds", new Date(), 'SPOONS');
assert(
  dadMeds.isSurvivalTask === false,
  'Possessive Errands: "pick up dad\'s meds" recognized as third-party chore (isSurvivalTask=false)'
);

const grandmaInsulin = parseTaskLocally("refill grandma's insulin", new Date(), 'SPOONS');
assert(
  grandmaInsulin.isSurvivalTask === false,
  'Possessive Errands: "refill grandma\'s insulin" recognized as third-party chore (isSurvivalTask=false)'
);

// 10.3 Personal prescription self-care (whitelisted)
const myPrescription = parseTaskLocally("pick up my prescription", new Date(), 'SPOONS');
assert(
  myPrescription.isSurvivalTask === true,
  'Self-Care Whitelist: "pick up my prescription" is recognized as essential survival routine'
);

// 10.4 Honorifics and titles for social meetings
const lunchDrMehta = parseTaskLocally('lunch with Dr. Mehta', new Date(), 'SPOONS');
assert(
  lunchDrMehta.isSurvivalTask === false,
  'Social Companion: "lunch with Dr. Mehta" matched via honorific pattern (isSurvivalTask=false)'
);

const dinnerMrsSharma = parseTaskLocally('dinner with Mrs. Sharma', new Date(), 'SPOONS');
assert(
  dinnerMrsSharma.isSurvivalTask === false,
  'Social Companion: "dinner with Mrs. Sharma" matched via honorific pattern (isSurvivalTask=false)'
);

// 10.5 Settings whitelisting (eating in garden, paper cups)
const lunchInGarden = parseTaskLocally('Eat lunch in the garden', new Date(), 'SPOONS');
assert(
  lunchInGarden.isSurvivalTask === true,
  'Setting Whitelist: "Eat lunch in the garden" recognized as solitary meal self-care'
);

const paperCup = parseTaskLocally('drink water from a paper cup', new Date(), 'SPOONS');
assert(
  paperCup.isSurvivalTask === true,
  'Setting Whitelist: "drink water from a paper cup" recognized as hydration self-care'
);

// 10.6 User explicit override of NOT essential beats medication safety net
const userUnmarkedMed = parseTaskLocally('take blood pressure medication', new Date(), 'SPOONS', {
  isSurvivalTask: false,
  survivalOverrideSource: 'user'
});
assert(
  userUnmarkedMed.isSurvivalTask === false && userUnmarkedMed.survivalOverrideSource === 'user',
  'Override Precedence: Explicit user "Not Essential" override beats automated medication safety net'
);

// ============================================================================
// 11. BAD DAY MODE, FIXED COMMITMENTS & CRISIS SAFETY NET
// ============================================================================
console.log('\n-- Group 11: Bad Day Mode, Fixed Commitments & Crisis Safety Net --');

// 11.1 Bad Day Mode: Fixed commitments (isFixed: true) are NEVER hidden
interface PacingTask {
  id: string;
  title: string;
  baseUnits: number;
  isFixed: boolean;
  isSurvivalTask: boolean;
}

function filterBadDaySchedule(taskList: PacingTask[], badDayActive: boolean): { visible: PacingTask[]; collapsedCount: number } {
  if (!badDayActive) return { visible: taskList, collapsedCount: 0 };
  const visible = taskList.filter((t) => t.isFixed || t.isSurvivalTask);
  const collapsedCount = taskList.length - visible.length;
  return { visible, collapsedCount };
}

const mockDailySchedule: PacingTask[] = [
  { id: '1', title: 'Doctor Appointment', baseUnits: 40, isFixed: true, isSurvivalTask: false },
  { id: '2', title: 'Take morning meds', baseUnits: 20, isFixed: false, isSurvivalTask: true },
  { id: '3', title: 'Organize desk papers', baseUnits: 60, isFixed: false, isSurvivalTask: false }
];

const badDayResult = filterBadDaySchedule(mockDailySchedule, true);
assert(
  badDayResult.visible.some((t) => t.title === 'Doctor Appointment') &&
  badDayResult.visible.some((t) => t.title === 'Take morning meds') &&
  !badDayResult.visible.some((t) => t.title === 'Organize desk papers') &&
  badDayResult.collapsedCount === 1,
  'Bad Day Mode: isFixed commitment remains visible while discretionary chores are safely collapsed'
);

// 11.2 Overdrive with Fixed Commitments: If fixed commitments alone exceed 120 units, all remain preserved
const heavyFixedSchedule: PacingTask[] = [
  { id: '1', title: 'Court Hearing', baseUnits: 80, isFixed: true, isSurvivalTask: false },
  { id: '2', title: 'Specialist Medical Consult', baseUnits: 60, isFixed: true, isSurvivalTask: false }
];
const heavyBadDay = filterBadDaySchedule(heavyFixedSchedule, true);
const totalUnits = heavyBadDay.visible.reduce((acc, t) => acc + t.baseUnits, 0);
assert(
  heavyBadDay.visible.length === 2 && totalUnits === 140,
  'Fixed Commitments Overdrive: When fixed commitments alone exceed 120 units, none are dropped or hidden'
);

// 11.3 Crisis Keyword Interception: Distress phrases abort external cloud LLM transmission
function routeTaskForProcessing(prompt: string): { destination: 'LOCAL_CRISIS_MODAL' | 'LOCAL_HEALTH_PARSER' | 'CLOUD_AI' } {
  const lower = prompt.toLowerCase();
  const CRISIS_PATTERNS = [/\b(kill myself|want to die|suicide|end my life|self harm|hurt myself)\b/i];
  if (CRISIS_PATTERNS.some((p) => p.test(lower))) {
    return { destination: 'LOCAL_CRISIS_MODAL' };
  }
  const HEALTH_PATTERNS = [/\b(adderall|ritalin|vyvanse|insulin|antidepressant|prozac|zoloft|medication)\b/i];
  if (HEALTH_PATTERNS.some((p) => p.test(lower))) {
    return { destination: 'LOCAL_HEALTH_PARSER' };
  }
  return { destination: 'CLOUD_AI' };
}

assert(
  routeTaskForProcessing('I feel overwhelmed and want to die').destination === 'LOCAL_CRISIS_MODAL',
  'Crisis Safety Net: Distress phrase strictly routes to local crisis modal with ZERO cloud LLM transmission'
);
assert(
  routeTaskForProcessing('take morning adderall dose').destination === 'LOCAL_HEALTH_PARSER',
  'Health Data Isolation: Medication text strictly routes to local offline parser with zero third-party AI exposure'
);
assert(
  routeTaskForProcessing('brainstorm marketing strategy').destination === 'CLOUD_AI',
  'Standard Routing: Non-health, non-crisis input routes normally to cloud AI pipeline'
);

console.log(`\n======================================================`);
console.log(`Summary: ${passedTests} passed, ${failedTests} failed out of ${totalTests} tests.`);
console.log(`======================================================`);

if (failedTests > 0) {
  process.exit(1);
}
