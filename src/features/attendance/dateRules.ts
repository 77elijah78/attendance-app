import { localDate } from './calculations';
import { addDays, parseLocalDay } from './matrix/week';

export const ATTENDANCE_WINDOW_DAYS = 10;
export const attendanceDateTooOldError = 'Attendance cannot be recorded before the last 10 days.';

/** The first editable day is nine days before today; today is included. */
export function earliestAttendanceDate(today = localDate()): string {
  parseLocalDay(today);
  return addDays(today, -(ATTENDANCE_WINDOW_DAYS - 1));
}

/** Future dates remain editable; only dates before the lookback window are rejected. */
export function isAttendanceDateAllowed(value: string, today = localDate()): boolean {
  try {
    parseLocalDay(value);
    parseLocalDay(today);
  } catch {
    return false;
  }
  return value >= earliestAttendanceDate(today);
}

export function assertAttendanceDateAllowed(value: string, today = localDate()): void {
  parseLocalDay(value);
  parseLocalDay(today);
  if (!isAttendanceDateAllowed(value, today)) throw new Error(attendanceDateTooOldError);
}
