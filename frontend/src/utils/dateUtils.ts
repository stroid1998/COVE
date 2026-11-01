/**
 * Timezone-aware date utilities for neurodivergent daily pacing.
 * Correctly avoids `toISOString().split('T')[0]` which evaluates in UTC and
 * shifts dates forward for evening users in the Americas (9 PM EDT -> next day UTC)
 * or backward for early morning users in Asia/Pacific.
 */

/**
 * Returns YYYY-MM-DD for a given date in the user's local timezone.
 */
export function getLocalDateString(dateInput: Date | string | number = new Date()): string {
  const d = new Date(dateInput);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the logical date string (YYYY-MM-DD) taking dayRolloverHour into account.
 * For night-owl users, tasks scheduled between midnight and dayRolloverHour (e.g., 4:00 AM)
 * belong to the previous day's waking cycle.
 */
export function getLogicalDateString(
  dateInput: Date | string | number = new Date(),
  rolloverHour: number = 4
): string {
  const d = new Date(dateInput);
  if (d.getHours() < rolloverHour) {
    d.setDate(d.getDate() - 1);
  }
  return getLocalDateString(d);
}

/**
 * Returns tomorrow's logical date string relative to a base logical date.
 */
export function getTomorrowLogicalDateString(
  baseLogicalDateStr: string = getLogicalDateString()
): string {
  const [y, m, d] = baseLogicalDateStr.split('-').map(Number);
  const next = new Date(y, m - 1, d);
  next.setDate(next.getDate() + 1);
  return getLocalDateString(next);
}

/**
 * Checks whether a task's startTime or plannedDate falls on a specific logical day.
 */
export function isTaskOnLogicalDay(
  task: { startTime?: string | null; plannedDate?: string | null },
  targetLogicalDateStr: string,
  rolloverHour: number = 4
): boolean {
  if (task.plannedDate) {
    return task.plannedDate === targetLogicalDateStr;
  }
  if (!task.startTime) return false;
  return getLogicalDateString(task.startTime, rolloverHour) === targetLogicalDateStr;
}

/**
 * Constructs an ISO string for 9:00 AM local time on the given YYYY-MM-DD date.
 */
export function createLocalNineAmIso(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d, 9, 0, 0, 0);
  return target.toISOString();
}

/**
 * Returns the 4:00 AM boundary ISO string for the given waking session.
 */
export function getBedtimeBoundaryMs(
  taskStartIso: string,
  rolloverHour: number = 4
): number {
  const d = new Date(taskStartIso);
  const boundary = new Date(d);
  if (d.getHours() < rolloverHour) {
    boundary.setHours(rolloverHour, 0, 0, 0);
  } else {
    boundary.setDate(boundary.getDate() + 1);
    boundary.setHours(rolloverHour, 0, 0, 0);
  }
  return boundary.getTime();
}
