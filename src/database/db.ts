import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { calculateAttendance, localDate, type Schedule } from '../features/attendance/calculations';
import { employeeSchema, type Employee, type EmployeeInput } from '../features/employees/schema';
import { getSchedule } from '../features/settings/repository';
import { scheduleSnapshot } from '../features/settings/schedule';
import { MIGRATION_V2 } from './migrations/v2';

export type DB = SQLite.SQLiteDatabase;
export type AttendanceRow = { id: string; employeeId: string; attendanceDate: string; checkInTime: string | null; checkOutTime: string | null; totalWorkingMinutes: number; overtimeMinutes: number; lateMinutes: number; earlyDepartureMinutes: number; status: string; notes: string; firstName?: string; lastName?: string; employeeCode?: string };
export async function migrate(db: DB) {
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  const version = await db.getFirstAsync<{user_version:number}>('PRAGMA user_version');
  if ((version?.user_version ?? 0) > 2) throw new Error('Database version is newer than this app.');
  if ((version?.user_version ?? 0) === 0) await db.withExclusiveTransactionAsync(async tx => {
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
  if ((version?.user_version ?? 0) < 2) await db.withExclusiveTransactionAsync(async tx => {
    const current=await tx.getFirstAsync<{user_version:number}>('PRAGMA user_version');
    if(current?.user_version===1)await tx.execAsync(MIGRATION_V2);
    else if(current?.user_version!==2)throw new Error('Unexpected database version during migration.');
  });
}
const id = () => Crypto.randomUUID();
const employeeFromRow = (row: Employee & {isActive: boolean | number}): Employee => ({...row, nationalId: row.nationalId ?? '', isActive: Boolean(row.isActive)});
export async function listEmployees(db: DB, query = '', limit = 100, offset = 0): Promise<Employee[]> {
  const term = `%${query.trim().replace(/[\\%_]/g, '\\$&')}%`;
  const rows = await db.getAllAsync<Employee & {isActive: number}>(`SELECT * FROM employees WHERE firstName LIKE ? ESCAPE '\\' OR lastName LIKE ? ESCAPE '\\' OR employeeCode LIKE ? ESCAPE '\\' OR phoneNumber LIKE ? ESCAPE '\\' OR nationalId LIKE ? ESCAPE '\\' OR companyCode LIKE ? ESCAPE '\\' ORDER BY lastName COLLATE NOCASE, firstName COLLATE NOCASE LIMIT ? OFFSET ?`, term,term,term,term,term,term,limit,offset);
  return rows.map(employeeFromRow);
}
export async function getEmployee(db: DB, employeeId: string): Promise<Employee | null> { const row = await db.getFirstAsync<Employee & {isActive:number}>('SELECT * FROM employees WHERE id = ?', employeeId); return row ? employeeFromRow(row) : null; }
export async function nextCode(db: DB) { const n = await db.getFirstAsync<{n:number}>("SELECT COALESCE(MAX(CAST(SUBSTR(employeeCode,5) AS INTEGER)),0)+1 AS n FROM employees WHERE employeeCode GLOB 'EMP-[0-9]*'"); return `EMP-${String(n?.n ?? 1).padStart(5,'0')}`; }
export async function saveEmployee(db: DB, raw: EmployeeInput, employeeId?: string) {
  const e = employeeSchema.parse(raw); const now = new Date().toISOString();
  if (employeeId) {
    const result = await db.runAsync('UPDATE employees SET employeeCode=?,firstName=?,lastName=?,fatherName=?,nationalId=?,companyCode=?,bankAccount=?,phoneNumber=?,department=?,jobTitle=?,hireDate=?,notes=?,isActive=?,updatedAt=? WHERE id=?',e.employeeCode,e.firstName,e.lastName,e.fatherName,e.nationalId,e.companyCode,e.bankAccount,e.phoneNumber,e.department,e.jobTitle,e.hireDate,e.notes,e.isActive?1:0,now,employeeId);
    if (!result.changes) throw new Error('Employee no longer exists');
  } else await db.runAsync('INSERT INTO employees(id,employeeCode,firstName,lastName,fatherName,nationalId,companyCode,bankAccount,phoneNumber,department,jobTitle,hireDate,notes,isActive,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id(),e.employeeCode,e.firstName,e.lastName,e.fatherName,e.nationalId,e.companyCode,e.bankAccount,e.phoneNumber,e.department,e.jobTitle,e.hireDate,e.notes,e.isActive?1:0,now,now);
}
export async function removeEmployee(db: DB, employeeId: string) { await db.runAsync('DELETE FROM employees WHERE id=?',employeeId); }
export async function historyCount(db: DB, employeeId: string) { const row = await db.getFirstAsync<{n:number}>('SELECT (SELECT count(*) FROM attendance WHERE employeeId=?) + (SELECT count(*) FROM leaves WHERE employeeId=?) as n',employeeId,employeeId); return row?.n ?? 0; }
export async function todayAttendance(db: DB): Promise<AttendanceRow[]> { return db.getAllAsync<AttendanceRow>('SELECT a.*,e.firstName,e.lastName,e.employeeCode FROM attendance a JOIN employees e ON e.id=a.employeeId WHERE attendanceDate=? ORDER BY a.updatedAt DESC',localDate()); }
export async function employeeHistory(db: DB, employeeId:string): Promise<AttendanceRow[]> { return db.getAllAsync<AttendanceRow>('SELECT * FROM attendance WHERE employeeId=? ORDER BY attendanceDate DESC LIMIT 200', employeeId); }
export async function checkIn(db: DB, employeeId: string) {
  const now = new Date(); const date = localDate(now);
  await db.withExclusiveTransactionAsync(async tx => {
    const schedule = scheduleSnapshot(await getSchedule(tx));
    const calc=calculateAttendance(date, now.toISOString(), null, schedule);
    const open = await tx.getFirstAsync<{id:string}>('SELECT id FROM attendance WHERE employeeId=? AND checkInTime IS NOT NULL AND checkOutTime IS NULL LIMIT 1', employeeId);
    if (open) throw new Error('This employee already has an open shift. Check out first.');
    const result = await tx.runAsync(`INSERT INTO attendance(id,employeeId,attendanceDate,checkInTime,totalWorkingMinutes,overtimeMinutes,lateMinutes,earlyDepartureMinutes,status,scheduleSnapshot,createdAt,updatedAt) SELECT ?,id,?,?,?,?,?,?,?,?,?,? FROM employees WHERE id=? AND isActive=1`,id(),date,now.toISOString(),calc.totalWorkingMinutes,calc.overtimeMinutes,calc.lateMinutes,calc.earlyDepartureMinutes,calc.status,JSON.stringify(schedule),now.toISOString(),now.toISOString(),employeeId);
    if (!result.changes) throw new Error('Employee not found or inactive');
  });
}
export async function checkOut(db: DB, attendanceId: string) {
  await db.withExclusiveTransactionAsync(async tx => {
    const row = await tx.getFirstAsync<AttendanceRow & {scheduleSnapshot:string}>('SELECT * FROM attendance WHERE id=?',attendanceId);
    if (!row || !row.checkInTime || row.checkOutTime) throw new Error('This record is not checked in, or has already been checked out');
    const now = new Date().toISOString(); const calc=calculateAttendance(row.attendanceDate,row.checkInTime,now,JSON.parse(row.scheduleSnapshot) as Schedule);
    await tx.runAsync('UPDATE attendance SET checkOutTime=?,totalWorkingMinutes=?,overtimeMinutes=?,lateMinutes=?,earlyDepartureMinutes=?,status=?,updatedAt=? WHERE id=?',now,calc.totalWorkingMinutes,calc.overtimeMinutes,calc.lateMinutes,calc.earlyDepartureMinutes,calc.status,now,attendanceId);
  });
}
export async function dashboard(db: DB) {
  const employees = await db.getFirstAsync<{total:number;active:number}>('SELECT count(*) AS total, COALESCE(sum(isActive),0) AS active FROM employees');
  const attendance = await db.getFirstAsync<{present:number;late:number;open:number;overtime:number;absent:number}>(`SELECT COALESCE(sum(CASE WHEN checkInTime IS NOT NULL OR status IN ('present','late') THEN 1 ELSE 0 END),0) AS present, COALESCE(sum(CASE WHEN lateMinutes>0 THEN 1 ELSE 0 END),0) AS late, COALESCE(sum(CASE WHEN checkInTime IS NOT NULL AND checkOutTime IS NULL THEN 1 ELSE 0 END),0) AS open, COALESCE(sum(overtimeMinutes),0) AS overtime, COALESCE(sum(CASE WHEN status='absent' THEN 1 ELSE 0 END),0) AS absent FROM attendance WHERE attendanceDate=?`,localDate());
  return {...employees,...attendance};
}
export async function openAttendance(db: DB): Promise<AttendanceRow[]> { return db.getAllAsync<AttendanceRow>(`SELECT a.*,e.firstName,e.lastName,e.employeeCode FROM attendance a JOIN employees e ON e.id=a.employeeId WHERE a.checkInTime IS NOT NULL AND a.checkOutTime IS NULL ORDER BY a.attendanceDate DESC`); }
export async function markAbsent(db: DB, employeeId:string) { const now=new Date().toISOString(); const result=await db.runAsync(`INSERT INTO attendance(id,employeeId,attendanceDate,status,source,createdAt,updatedAt) SELECT ?,id,?,'absent','manual',?,? FROM employees WHERE id=? AND isActive=1`, id(),localDate(),now,now,employeeId); if(!result.changes) throw new Error('Employee not found or inactive'); }
export async function attendanceRange(db:DB, from:string, to:string) {return db.getAllAsync<AttendanceRow>(`SELECT a.*,e.firstName,e.lastName,e.employeeCode FROM attendance a JOIN employees e ON e.id=a.employeeId WHERE attendanceDate >= ? AND attendanceDate <= ? ORDER BY attendanceDate, e.lastName,e.firstName`,from,to);}
