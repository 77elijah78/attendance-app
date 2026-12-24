import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { localDate } from '../features/attendance/calculations';
import { assertAttendanceDateAllowed } from '../features/attendance/dateRules';
import { attendanceLockKey, attendanceLockedError } from '../features/attendance/locks';
import type { AttendanceRecord, AttendanceStatus } from '../features/attendance/model';
import { parseEmployeeInput, type Employee, type EmployeeInput } from '../features/employees/schema';
import { nextNumericCode } from '../features/employees/code';
import { MIGRATION_V2 } from './migrations/v2';
import { MIGRATION_V3 } from './migrations/v3';

export type DB = SQLite.SQLiteDatabase;
export type AttendanceRow = AttendanceRecord & { firstName?: string; lastName?: string; employeeCode?: string };

export async function migrate(db: DB) {
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const initialVersion = version?.user_version ?? 0;
  if (initialVersion > 3) throw new Error('Database version is newer than this app.');
  if (initialVersion === 0) await db.withExclusiveTransactionAsync(async tx => {
    await tx.execAsync(`
      CREATE TABLE employees (id TEXT PRIMARY KEY NOT NULL, employeeCode TEXT NOT NULL UNIQUE COLLATE NOCASE, firstName TEXT NOT NULL, lastName TEXT NOT NULL, phoneNumber TEXT NOT NULL DEFAULT '', department TEXT NOT NULL DEFAULT '', jobTitle TEXT NOT NULL DEFAULT '', hireDate TEXT NOT NULL, salary REAL, profilePhotoUri TEXT, notes TEXT NOT NULL DEFAULT '', isActive INTEGER NOT NULL CHECK(isActive IN (0,1)), createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL);
      CREATE TABLE attendance (id TEXT PRIMARY KEY NOT NULL, employeeId TEXT NOT NULL REFERENCES employees(id) ON DELETE RESTRICT, attendanceDate TEXT NOT NULL, checkInTime TEXT, checkOutTime TEXT, totalWorkingMinutes INTEGER NOT NULL DEFAULT 0 CHECK(totalWorkingMinutes >= 0), overtimeMinutes INTEGER NOT NULL DEFAULT 0 CHECK(overtimeMinutes >= 0), lateMinutes INTEGER NOT NULL DEFAULT 0 CHECK(lateMinutes >= 0), earlyDepartureMinutes INTEGER NOT NULL DEFAULT 0 CHECK(earlyDepartureMinutes >= 0), status TEXT NOT NULL CHECK(status IN ('present','absent','late','on_leave','half_day','holiday','day_off','incomplete')), notes TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'automatic', scheduleSnapshot TEXT, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, UNIQUE(employeeId,attendanceDate));
      CREATE INDEX attendance_date_idx ON attendance(attendanceDate); CREATE INDEX attendance_employee_date_idx ON attendance(employeeId, attendanceDate);
      CREATE INDEX employee_name_idx ON employees(lastName, firstName); CREATE INDEX employee_department_idx ON employees(department);
      CREATE TABLE departments (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL UNIQUE COLLATE NOCASE);
      CREATE TABLE work_schedules (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, config TEXT NOT NULL);
      CREATE TABLE leaves (id TEXT PRIMARY KEY NOT NULL, employeeId TEXT NOT NULL REFERENCES employees(id) ON DELETE RESTRICT, startDate TEXT NOT NULL, endDate TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', CHECK(endDate >= startDate));
      CREATE TABLE holidays (id TEXT PRIMARY KEY NOT NULL, holidayDate TEXT NOT NULL UNIQUE, name TEXT NOT NULL);
      CREATE TABLE app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      CREATE TABLE audit_history (id TEXT PRIMARY KEY NOT NULL, entityType TEXT NOT NULL, entityId TEXT NOT NULL, action TEXT NOT NULL, details TEXT NOT NULL, createdAt TEXT NOT NULL);
      PRAGMA user_version = 1;
    `);
  });
  if (initialVersion < 2) await db.withExclusiveTransactionAsync(async tx => {
    const current = await tx.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if (current?.user_version === 1) await tx.execAsync(MIGRATION_V2);
    else if (current?.user_version !== 2) throw new Error('Unexpected database version during migration.');
  });
  if (initialVersion < 3) await db.withExclusiveTransactionAsync(async tx => {
    const current = await tx.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if (current?.user_version === 2) await tx.execAsync(MIGRATION_V3);
    else if (current?.user_version !== 3) throw new Error('Unexpected database version during migration.');
  });
}

const id = () => Crypto.randomUUID();
const employeeFromRow = (row: Employee & { isActive: boolean | number }): Employee => ({ ...row, nationalId: row.nationalId ?? '', isActive: Boolean(row.isActive) });

export async function listEmployees(db: DB, query = '', limit = 100, offset = 0): Promise<Employee[]> {
  const term = `%${query.trim().replace(/[\\%_]/g, '\\$&')}%`;
  const rows = await db.getAllAsync<Employee & { isActive: number }>(`SELECT * FROM employees WHERE firstName LIKE ? ESCAPE '\\' OR lastName LIKE ? ESCAPE '\\' OR employeeCode LIKE ? ESCAPE '\\' OR phoneNumber LIKE ? ESCAPE '\\' OR nationalId LIKE ? ESCAPE '\\' OR companyCode LIKE ? ESCAPE '\\' ORDER BY lastName COLLATE NOCASE, firstName COLLATE NOCASE LIMIT ? OFFSET ?`, term, term, term, term, term, term, limit, offset);
  return rows.map(employeeFromRow);
}

export async function getEmployee(db: DB, employeeId: string): Promise<Employee | null> {
  const row = await db.getFirstAsync<Employee & { isActive: number }>('SELECT * FROM employees WHERE id = ?', employeeId);
  return row ? employeeFromRow(row) : null;
}

export async function nextCode(db: DB) {
  const rows = await db.getAllAsync<{ employeeCode: string }>('SELECT employeeCode FROM employees');
  return nextNumericCode(rows.map(row => row.employeeCode));
}

export async function saveEmployee(db: DB, raw: EmployeeInput, employeeId?: string) {
  const existing = employeeId
    ? await db.getFirstAsync<{ employeeCode: string }>('SELECT employeeCode FROM employees WHERE id=?', employeeId)
    : null;
  const parsed = parseEmployeeInput(raw, existing?.employeeCode);
  if (!parsed.success) throw parsed.error;
  const e = parsed.data;
  const now = new Date().toISOString();
  if (employeeId) {
    const result = await db.runAsync('UPDATE employees SET employeeCode=?,firstName=?,lastName=?,fatherName=?,nationalId=?,companyCode=?,bankAccount=?,phoneNumber=?,department=?,jobTitle=?,hireDate=?,notes=?,isActive=?,updatedAt=? WHERE id=?', e.employeeCode, e.firstName, e.lastName, e.fatherName, e.nationalId, e.companyCode, e.bankAccount, e.phoneNumber, e.department, e.jobTitle, e.hireDate, e.notes, e.isActive ? 1 : 0, now, employeeId);
    if (!result.changes) throw new Error('Employee no longer exists');
  } else await db.runAsync('INSERT INTO employees(id,employeeCode,firstName,lastName,fatherName,nationalId,companyCode,bankAccount,phoneNumber,department,jobTitle,hireDate,notes,isActive,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', id(), e.employeeCode, e.firstName, e.lastName, e.fatherName, e.nationalId, e.companyCode, e.bankAccount, e.phoneNumber, e.department, e.jobTitle, e.hireDate, e.notes, e.isActive ? 1 : 0, now, now);
}

export async function removeEmployee(db: DB, employeeId: string) {
  await db.runAsync('DELETE FROM employees WHERE id=?', employeeId);
}

export async function historyCount(db: DB, employeeId: string) {
  const row = await db.getFirstAsync<{ n: number }>('SELECT (SELECT count(*) FROM attendance WHERE employeeId=?) + (SELECT count(*) FROM leaves WHERE employeeId=?) as n', employeeId, employeeId);
  return row?.n ?? 0;
}

export async function attendanceForDate(db: DB, attendanceDate: string): Promise<AttendanceRow[]> {
  return db.getAllAsync<AttendanceRow>('SELECT a.*,e.firstName,e.lastName,e.employeeCode FROM attendance a JOIN employees e ON e.id=a.employeeId WHERE a.attendanceDate=? ORDER BY a.updatedAt DESC', attendanceDate);
}

export async function todayAttendance(db: DB): Promise<AttendanceRow[]> {
  return attendanceForDate(db, localDate());
}

export async function employeeHistory(db: DB, employeeId: string): Promise<AttendanceRow[]> {
  return db.getAllAsync<AttendanceRow>('SELECT * FROM attendance WHERE employeeId=? ORDER BY attendanceDate DESC LIMIT 200', employeeId);
}

/** Set, change, or clear one employee's location for one local calendar day. */
export async function setAttendanceLocation(db: DB, employeeId: string, attendanceDate: string, status: AttendanceStatus | null) {
  assertAttendanceDateAllowed(attendanceDate);
  const now = new Date().toISOString();
  await db.withExclusiveTransactionAsync(async tx => {
    const employee = await tx.getFirstAsync<{ id: string }>('SELECT id FROM employees WHERE id=? AND isActive=1', employeeId);
    if (!employee) throw new Error('Employee not found or inactive');
    const lock = await tx.getFirstAsync<{ key: string }>('SELECT key FROM app_settings WHERE key=?', attendanceLockKey(employeeId, attendanceDate));
    if (lock) throw new Error(attendanceLockedError);
    const old = await tx.getFirstAsync<AttendanceRecord>('SELECT id,employeeId,attendanceDate,status,source,createdAt,updatedAt FROM attendance WHERE employeeId=? AND attendanceDate=?', employeeId, attendanceDate);
    if (status === null) {
      if (old) await tx.runAsync('DELETE FROM attendance WHERE id=?', old.id);
    } else if (old) {
      await tx.runAsync("UPDATE attendance SET status=?,source='daily',updatedAt=? WHERE id=?", status, now, old.id);
    } else {
      await tx.runAsync("INSERT INTO attendance(id,employeeId,attendanceDate,status,source,createdAt,updatedAt) VALUES(?,?,?,?,'daily',?,?)", id(), employeeId, attendanceDate, status, now, now);
    }
    await tx.runAsync('INSERT INTO audit_history(id,entityType,entityId,action,details,createdAt) VALUES(?,?,?,?,?,?)', id(), 'attendance', old?.id ?? employeeId, 'location_set', JSON.stringify({ employeeId, attendanceDate, before: old ?? null, after: status }), now);
  });
}

export async function dashboard(db: DB) {
  const employees = await db.getFirstAsync<{ total: number; active: number }>('SELECT count(*) AS total, COALESCE(sum(isActive),0) AS active FROM employees');
  const attendance = await db.getFirstAsync<{ remote: number; on_site: number; recorded: number }>(`SELECT COALESCE(sum(CASE WHEN status='remote' THEN 1 ELSE 0 END),0) AS remote, COALESCE(sum(CASE WHEN status='on_site' THEN 1 ELSE 0 END),0) AS on_site, count(*) AS recorded FROM attendance WHERE attendanceDate=?`, localDate());
  return { ...employees, ...attendance };
}

export async function attendanceRange(db: DB, from: string, to: string) {
  return db.getAllAsync<AttendanceRow>('SELECT a.*,e.firstName,e.lastName,e.employeeCode FROM attendance a JOIN employees e ON e.id=a.employeeId WHERE attendanceDate >= ? AND attendanceDate <= ? ORDER BY attendanceDate, e.lastName,e.firstName', from, to);
}
