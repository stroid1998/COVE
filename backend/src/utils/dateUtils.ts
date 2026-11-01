/**
 * Timezone & Local Date utilities for Backend Express API
 */

export function getUserLocalDateStr(date: Date = new Date(), timezone: string = 'UTC', offsetMinutes?: number): string {
  if (typeof offsetMinutes === 'number') {
    // Client passed explicit timezoneOffsetMinutes:
    // client local time = utc - offsetMinutes
    const localMs = date.getTime() - offsetMinutes * 60000;
    const d = new Date(localMs);
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    return formatter.format(date); // en-CA returns YYYY-MM-DD
  } catch {
    return date.toISOString().split('T')[0];
  }
}

export function getUserNineAmUtc(dateStr: string, offsetMinutes: number = 0): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  // 9:00 AM local time in UTC:
  const utcMs = Date.UTC(y, m - 1, d, 9, 0, 0, 0) + (offsetMinutes * 60000);
  return new Date(utcMs);
}
