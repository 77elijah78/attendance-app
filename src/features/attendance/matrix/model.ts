import { attendanceMark, isAttendanceStatus, nextAttendanceStatus, type AttendanceRecord, type AttendanceStatus } from '../model';

export type MatrixStatus = AttendanceStatus;
export type MatrixRecord = AttendanceRecord;

export function matrixStatus(record: MatrixRecord | null): MatrixStatus | null {
  if (!record || !isAttendanceStatus(record.status)) return null;
  return record.status;
}

/** All records in schema v3 are simple location records and can be edited. */
export function matrixEditable(record: MatrixRecord | null): boolean {
  return record === null || isAttendanceStatus(record.status);
}

export function nextStatus(status: MatrixStatus | null): MatrixStatus | null {
  return nextAttendanceStatus(status);
}

export function displayStatus(record: MatrixRecord | null): string {
  return record ? attendanceMark(record.status) : '—';
}
