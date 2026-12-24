import { addDays, parseLocalDay } from './matrix/week';

export const attendanceLockPrefix = 'attendance_lock:';
export const attendanceLockedError = 'This record is finalized and cannot be changed.';

/** Lock metadata lives in app_settings so existing backups preserve it. */
export function attendanceLockKey(employeeId: string, attendanceDate: string): string {
  return `${attendanceLockPrefix}${attendanceDate}:${employeeId}`;
}

export function attendanceLockRangeStart(attendanceDate: string): string {
  return `${attendanceLockPrefix}${attendanceDate}:`;
}

export interface AttendanceLockReader {
  getAllAsync<T>(sql: string, ...params: (string | number)[]): Promise<T[]>;
}

/** Return employee IDs whose records were finalized on one local calendar day. */
export async function lockedEmployeeIdsForDate(db: AttendanceLockReader, attendanceDate: string): Promise<Set<string>> {
  parseLocalDay(attendanceDate);
  const start = attendanceLockRangeStart(attendanceDate);
  const end = attendanceLockRangeStart(addDays(attendanceDate, 1));
  const rows = await db.getAllAsync<{ key: string }>('SELECT key FROM app_settings WHERE key>=? AND key<?', start, end);
  return new Set(rows.map(row => row.key.slice(start.length)));
}
