/**
 * Attendance v3 keeps one daily location value per employee/date.
 * Existing timed, absent, leave and calculated records are intentionally discarded.
 */
export const MIGRATION_V3 = `
  DROP TABLE attendance;
  CREATE TABLE attendance (
    id TEXT PRIMARY KEY NOT NULL,
    employeeId TEXT NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
    attendanceDate TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('remote','on_site')),
    source TEXT NOT NULL DEFAULT 'manual',
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL,
    UNIQUE(employeeId, attendanceDate)
  );
  CREATE INDEX attendance_date_idx ON attendance(attendanceDate);
  CREATE INDEX attendance_employee_date_idx ON attendance(employeeId, attendanceDate);
  PRAGMA user_version = 3;
`;
