export const attendanceStatuses = ['remote', 'on_site'] as const;
export type AttendanceStatus = (typeof attendanceStatuses)[number];

/** A daily location record. Check-in/out timestamps and working-hour calculations are deliberately not part of this model. */
export type AttendanceRecord = {
  id: string;
  employeeId: string;
  attendanceDate: string;
  status: AttendanceStatus;
  source: string;
  createdAt: string;
  updatedAt: string;
};

export function isAttendanceStatus(value: string): value is AttendanceStatus {
  return (attendanceStatuses as readonly string[]).includes(value);
}

/** Legacy cycle helper retained for callers; the matrix UI sets an exact status with explicit buttons. */
export function nextAttendanceStatus(status: AttendanceStatus | null): AttendanceStatus | null {
  return status === null ? 'remote' : status === 'remote' ? 'on_site' : null;
}

/** Persian presentation marks; the database always stores the stable English codes. */
export function attendanceMark(status: string | null): string {
  if (status === null) return '—';
  if (status === 'remote') return 'د';
  if (status === 'on_site') return 'ح';
  return '•';
}
