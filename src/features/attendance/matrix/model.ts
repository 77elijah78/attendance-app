import { attendanceMark, isAttendanceStatus, nextAttendanceStatus, type AttendanceRecord, type AttendanceStatus } from '../model';

export type MatrixStatus = AttendanceStatus;
export type MatrixRecord = AttendanceRecord;

export function matrixStatus(record: MatrixRecord | null): MatrixStatus | null {
  if (!record || !isAttendanceStatus(record.status)) return null;
  return record.status;
}

/** Schema v3 records have a simple location; persistent finalization is checked separately. */
export function matrixEditable(record: MatrixRecord | null): boolean {
  return record === null || isAttendanceStatus(record.status);
}

export function nextStatus(status: MatrixStatus | null): MatrixStatus | null {
  return nextAttendanceStatus(status);
}

export function displayStatus(record: MatrixRecord | null): string {
  return record ? attendanceMark(record.status) : '—';
}
