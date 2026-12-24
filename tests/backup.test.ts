import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseBackup, sealBackup, type BackupData } from '../src/features/backup/format';
import { MIGRATION_V2 } from '../src/database/migrations/v2';
import { MIGRATION_V3 } from '../src/database/migrations/v3';
import { snapshotDatabase, restoreDatabase, type Transaction, type TransactionalDatabase } from '../src/features/backup/database';
import { attendanceLockKey } from '../src/features/attendance/locks';

const hash = async (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');
const employee = { id: 'employee-1', employeeCode: 'EMP-0001', firstName: 'A', lastName: 'B', fatherName: 'F', nationalId: '00123', companyCode: 'C', bankAccount: '0008', phoneNumber: '', department: '', jobTitle: '', hireDate: '2026-01-01', salary: null, profilePhotoUri: null, notes: '', isActive: 1 as const, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
const empty = (): BackupData => ({ employees: [], attendance: [], departments: [], work_schedules: [], leaves: [], holidays: [], app_settings: [], audit_history: [] });
const legacyAttendance = { id: 'legacy', employeeId: employee.id, attendanceDate: '2026-01-01', checkInTime: null, checkOutTime: null, totalWorkingMinutes: 0, overtimeMinutes: 0, lateMinutes: 0, earlyDepartureMinutes: 0, status: 'absent', notes: '', source: 'manual', scheduleSnapshot: null, createdAt: employee.createdAt, updatedAt: employee.updatedAt };

function fixture(): BackupData {
  return { ...empty(), employees: [{ ...employee }], attendance: [{ id: 'a', employeeId: employee.id, attendanceDate: '2026-01-01', status: 'remote', source: 'daily', createdAt: employee.createdAt, updatedAt: employee.updatedAt }], departments: [{ id: 'd', name: 'Sales' }], work_schedules: [{ id: 'w', name: 'Default', config: '{}' }], leaves: [{ id: 'l', employeeId: employee.id, startDate: '2026-01-02', endDate: '2026-01-03', notes: '' }], holidays: [{ id: 'h', holidayDate: '2026-01-04', name: 'Holiday' }], app_settings: [{ key: 'company', value: 'Acme' }], audit_history: [{ id: 'x', entityType: 'employee', entityId: employee.id, action: 'create', details: '{}', createdAt: employee.createdAt }] };
}

function dbAdapter(sqlite: DatabaseSync): TransactionalDatabase {
  return { async withExclusiveTransactionAsync(task) {
    sqlite.exec('BEGIN');
    const tx: Transaction = {
      async getAllAsync<T>(sql: string) { return sqlite.prepare(sql).all() as T[]; },
      async getFirstAsync<T>(sql: string) { return (sqlite.prepare(sql).get() as T | undefined) ?? null; },
      async runAsync(sql, ...params) { return sqlite.prepare(sql).run(...params); },
    };
    try { await task(tx); sqlite.exec('COMMIT'); } catch (e) { sqlite.exec('ROLLBACK'); throw e; }
  } };
}

function newDatabase(path: string) {
  const sql = readFileSync('src/database/db.ts', 'utf8').match(/await tx\.execAsync\(`([\s\S]*?)`\)/)?.[1];
  assert.ok(sql);
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=ON;');
  db.exec(sql);
  db.exec(MIGRATION_V2);
  db.exec(MIGRATION_V3);
  return db;
}

test('backup v3 round trips and detects corruption, unknown fields and future versions', async () => {
  const original = await sealBackup(fixture(), hash, '2026-05-01T00:00:00.000Z');
  assert.equal(original.version, 3);
  assert.deepEqual(await parseBackup(JSON.stringify(original), hash), original);
  const altered = JSON.parse(JSON.stringify(original));
  altered.data.employees[0].firstName = 'Changed';
  await assert.rejects(() => parseBackup(JSON.stringify(altered), hash), /checksum/);
  const extra = JSON.parse(JSON.stringify(original));
  extra.data.employees[0].unexpected = 'x';
  await assert.rejects(() => parseBackup(JSON.stringify(extra), hash), /structure/);
  const future = { ...original, version: 4 };
  await assert.rejects(() => parseBackup(JSON.stringify(future), hash), /incompatible/);
  await assert.rejects(() => parseBackup('{bad json', hash), /valid JSON/);
});

test('validation rejects dangling references and unsupported photo files', async () => {
  const dangling = fixture(); dangling.attendance[0].employeeId = 'missing';
  await assert.rejects(() => sealBackup(dangling, hash), /missing employees/);
  const photo = fixture(); photo.employees[0].profilePhotoUri = 'file:///private/photo.jpg';
  await assert.rejects(() => sealBackup(photo, hash), /photo references/);
});

test('restore round trips every table, survives reopening and rolls back a constraint failure', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'attendance-backup-'));
  const path = join(dir, 'database.sqlite');
  try {
    let sqlite = newDatabase(path); let db = dbAdapter(sqlite); const original = fixture();
    await restoreDatabase(db, original);
    assert.deepEqual(await snapshotDatabase(db), original); sqlite.close();
    sqlite = new DatabaseSync(path); sqlite.exec('PRAGMA foreign_keys=ON;'); db = dbAdapter(sqlite);
    assert.deepEqual(await snapshotDatabase(db), original);
    const invalid = fixture(); invalid.employees.push({ ...employee, id: 'different' });
    await assert.rejects(() => restoreDatabase(db, invalid), /UNIQUE/);
    assert.deepEqual(await snapshotDatabase(db), original);
    const badReference = fixture(); badReference.attendance[0].employeeId = 'missing';
    await assert.rejects(() => restoreDatabase(db, badReference));
    assert.deepEqual(await snapshotDatabase(db), original);
    await restoreDatabase(db, empty()); assert.deepEqual(await snapshotDatabase(db), empty()); sqlite.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('finalized attendance lock keys survive v3 backup and restore', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'attendance-lock-backup-'));
  try {
    const sqlite = newDatabase(join(dir, 'data.db'));
    const db = dbAdapter(sqlite);
    const data = fixture();
    const key = attendanceLockKey(employee.id, '2026-01-01');
    data.app_settings.push({ key, value: '2026-01-01T00:00:00.000Z' });
    await restoreDatabase(db, data);
    const snapshot = await snapshotDatabase(db);
    assert.ok(snapshot.app_settings.some(setting => setting.key === key));
    const sealed = await sealBackup(snapshot, hash, '2026-01-02T00:00:00.000Z');
    const parsed = await parseBackup(JSON.stringify(sealed), hash);
    assert.deepEqual(parsed.data.app_settings, snapshot.app_settings);
    sqlite.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('schedule settings persist atomically with audit and are included in backups', async () => {
  const { getSchedule, persistSchedule } = await import('../src/features/settings/storage');
  const { initialSchedule } = await import('../src/features/settings/schedule');
  const dir = mkdtempSync(join(tmpdir(), 'attendance-schedule-'));
  const path = join(dir, 'data.db');
  try {
    const sqlite = newDatabase(path); const db = dbAdapter(sqlite);
    const reader = { async getFirstAsync<T>(sql: string, ...args: string[]) { return (sqlite.prepare(sql).get(...args) as T | undefined) ?? null; } };
    assert.deepEqual(await getSchedule(reader), initialSchedule);
    const updated = { ...initialSchedule, start: '08:30', workingDays: [1, 2, 3] };
    await persistSchedule(db, updated, 'audit-1', '2026-01-01T00:00:00.000Z');
    assert.deepEqual(await getSchedule(reader), updated);
    const snapshot = await snapshotDatabase(db);
    assert.equal(snapshot.app_settings[0].key, 'default_schedule');
    assert.equal(snapshot.audit_history.length, 1);
    const changes = JSON.parse(snapshot.audit_history[0].details);
    assert.equal(changes.before.start, '09:00'); assert.equal(changes.after.start, '08:30');
    await assert.rejects(() => persistSchedule(db, { ...updated, start: '07:00' }, 'audit-1', '2026-01-01T00:00:00.000Z'), /UNIQUE/);
    assert.deepEqual(await getSchedule(reader), updated); sqlite.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('backup rejects broken settings and legacy attendance is discarded during upgrade', async () => {
  const badSchedule = fixture(); badSchedule.app_settings = [{ key: 'default_schedule', value: '{"start":"invalid"}' }];
  await assert.rejects(() => sealBackup(badSchedule, hash), /schedule is invalid/);

  const current = fixture();
  const legacyData = { ...current, attendance: [legacyAttendance] };
  const unsigned = { format: 'attendance-ledger-backup', version: 2, schemaVersion: 2, createdAt: '2026-05-01T00:00:00.000Z', data: legacyData };
  const legacy = { ...unsigned, checksum: await hash(JSON.stringify(unsigned)) };
  const parsed = await parseBackup(JSON.stringify(legacy), hash);
  assert.equal(parsed.version, 3);
  assert.equal(parsed.data.attendance.length, 0);
  assert.equal(parsed.data.employees[0].id, employee.id);
});

test('v1 checksum is verified before conversion and legacy attendance is discarded', async () => {
  const current = fixture();
  const oldEmployee = { ...current.employees[0] } as Record<string, unknown>;
  delete oldEmployee.fatherName; delete oldEmployee.nationalId; delete oldEmployee.companyCode; delete oldEmployee.bankAccount;
  const unsigned = { format: 'attendance-ledger-backup', version: 1, schemaVersion: 1, createdAt: '2026-05-01T00:00:00.000Z', data: { ...current, employees: [oldEmployee], attendance: [legacyAttendance] } };
  const original = { ...unsigned, checksum: await hash(JSON.stringify(unsigned)) };
  const parsed = await parseBackup(JSON.stringify(original), hash);
  assert.equal(parsed.version, 3);
  assert.equal(parsed.data.employees[0].nationalId, null);
  assert.equal(parsed.data.employees[0].fatherName, '');
  assert.equal(parsed.data.attendance.length, 0);
  const altered = structuredClone(original); altered.data.employees[0].firstName = 'tampered';
  await assert.rejects(() => parseBackup(JSON.stringify(altered), hash), /checksum/);
});
