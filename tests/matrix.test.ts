import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import JSZip from 'jszip';
import { addDays, defaultWeekStart, weekDates, weekStart } from '../src/features/attendance/matrix/week';
import { localDate } from '../src/features/attendance/calculations';
import { earliestAttendanceDate, isAttendanceDateAllowed } from '../src/features/attendance/dateRules';
import { attendanceLockKey, lockedEmployeeIdsForDate } from '../src/features/attendance/locks';
import { displayStatus, matrixStatus, nextStatus, type MatrixRecord } from '../src/features/attendance/matrix/model';
import { cycleInTransaction, finalizeWeekInTransaction, setInTransaction, type MatrixTransaction, type MatrixDatabase } from '../src/features/attendance/matrix/storage';
import { MIGRATION_V2 } from '../src/database/migrations/v2';
import { MIGRATION_V3 } from '../src/database/migrations/v3';

function adapter(sqlite: DatabaseSync): MatrixDatabase {
  return { async withExclusiveTransactionAsync(task) {
    sqlite.exec('BEGIN');
    const tx: MatrixTransaction = {
      async getFirstAsync<T>(q: string, ...args: string[]) { return (sqlite.prepare(q).get(...args) as T | undefined) ?? null; },
      async runAsync(q, ...args) { return sqlite.prepare(q).run(...args); },
    };
    try { await task(tx); sqlite.exec('COMMIT'); } catch (e) { sqlite.exec('ROLLBACK'); throw e; }
  } };
}

function newDb(path: string) {
  const sql = readFileSync('src/database/db.ts', 'utf8').match(/await tx\.execAsync\(`([\s\S]*?)`\)/)?.[1];
  assert.ok(sql);
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=ON;');
  db.exec(sql);
  db.exec(MIGRATION_V2);
  db.exec(MIGRATION_V3);
  db.prepare('INSERT INTO employees(id,employeeCode,firstName,lastName,hireDate,isActive,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?)').run('e', 'EMP-1', 'A', 'B', '2026-01-01', 1, 'now', 'now');
  return db;
}

function exp(r: MatrixRecord | null) { return r ? { id: r.id, status: r.status, updatedAt: r.updatedAt } : null; }

test('week calculation crosses years and handles both first-day rules', () => {
  assert.equal(weekStart('2026-01-01', 1), '2025-12-29');
  assert.deepEqual(weekDates('2026-01-01', 6), ['2025-12-27', '2025-12-28', '2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02']);
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(defaultWeekStart('fa-IR'), 6);
  assert.equal(defaultWeekStart('en-US'), 1);
  assert.throws(() => weekStart('2026-02-30', 1));
});

test('daily cycle uses only remote and on-site statuses', () => {
  assert.equal(nextStatus(null), 'remote');
  assert.equal(nextStatus('remote'), 'on_site');
  assert.equal(nextStatus('on_site'), null);
  assert.equal(displayStatus(null), '—');
});

test('cycle persists location changes, audits them, and rejects stale writes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'matrix-'));
  const path = join(dir, 'data.db');
  try {
    const today = localDate();
    const date = addDays(today, -1);
    const future = addDays(today, 1);
    let sqlite = newDb(path);
    let db = adapter(sqlite);
    let r = await cycleInTransaction(db, 'e', date, null, 'r1', 'a1', '2026-01-01T00:00:01Z');
    assert.equal(r?.status, 'remote');
    assert.equal(displayStatus(r), 'د');
    await assert.rejects(() => cycleInTransaction(db, 'e', date, null, 'r2', 'a2', '2026-01-01T00:00:02Z'), /changed elsewhere/);
    r = await cycleInTransaction(db, 'e', date, exp(r), 'r2', 'a2', '2026-01-01T00:00:02Z');
    assert.equal(displayStatus(r), 'ح');
    r = await cycleInTransaction(db, 'e', date, exp(r), 'r3', 'a3', '2026-01-01T00:00:03Z');
    assert.equal(r, null);
    assert.equal(sqlite.prepare('SELECT count(*) AS n FROM attendance').get()?.n, 0);
    assert.equal(sqlite.prepare('SELECT count(*) AS n FROM audit_history').get()?.n, 3);
    sqlite.close();

    sqlite = new DatabaseSync(path);
    db = adapter(sqlite);
    r = await cycleInTransaction(db, 'e', date, null, 'r4', 'a4', '2026-01-01T00:00:04Z');
    assert.equal(matrixStatus(r), 'remote');
    assert.equal(sqlite.prepare('SELECT count(*) AS n FROM audit_history').get()?.n, 4);
    await assert.rejects(() => cycleInTransaction(db, 'e', future, null, 'r5', 'a1', 'now'), /UNIQUE/);
    assert.equal(sqlite.prepare('SELECT count(*) AS n FROM attendance WHERE attendanceDate=?').get(future)?.n, 0);
    sqlite.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('exact-set storage helper preserves compare-and-set behavior', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'matrix-set-'));
  try {
    const date = addDays(localDate(), -1);
    const sqlite = newDb(join(dir, 'data.db'));
    const db = adapter(sqlite);
    let record = await setInTransaction(db, 'e', date, null, 'on_site', 'r1', 'a1', '2026-01-01T00:00:01Z');
    assert.equal(record?.status, 'on_site');
    record = await setInTransaction(db, 'e', date, exp(record), 'remote', 'r2', 'a2', '2026-01-01T00:00:02Z');
    assert.equal(record?.status, 'remote');
    await assert.rejects(() => setInTransaction(db, 'e', date, null, 'on_site', 'r3', 'a3', 'now'), /changed elsewhere/);
    record = await setInTransaction(db, 'e', date, exp(record), null, 'r4', 'a4', '2026-01-01T00:00:03Z');
    assert.equal(record, null);
    assert.equal(sqlite.prepare('SELECT count(*) AS n FROM attendance').get()?.n, 0);
    assert.deepEqual(sqlite.prepare('SELECT action FROM audit_history ORDER BY rowid').all().map(row => row.action), ['location_set', 'location_set', 'location_set']);
    sqlite.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('attendance window includes today and the previous nine days, with no future upper bound', () => {
  const today = '2026-12-10';
  assert.equal(earliestAttendanceDate(today), '2026-12-01');
  assert.equal(isAttendanceDateAllowed('2026-12-01', today), true);
  assert.equal(isAttendanceDateAllowed('2026-11-30', today), false);
  assert.equal(isAttendanceDateAllowed(today, today), true);
  assert.equal(isAttendanceDateAllowed('2026-12-11', today), true);
  assert.equal(isAttendanceDateAllowed('2027-01-01', today), true);
  assert.equal(isAttendanceDateAllowed('invalid', today), false);
});

test('attendance writes reject the eleventh prior day but accept future dates', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'matrix-window-'));
  try {
    const sqlite = newDb(join(dir, 'data.db'));
    const db = adapter(sqlite);
    const today = localDate();
    const tooOld = addDays(today, -10);
    const future = addDays(today, 30);
    await assert.rejects(() => cycleInTransaction(db, 'e', tooOld, null, 'old', 'old-audit', 'now'), /before the last 10 days/);
    const record = await cycleInTransaction(db, 'e', future, null, 'future', 'future-audit', 'now');
    assert.equal(record?.status, 'remote');
    sqlite.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('week finalization locks existing rows only and leaves blank cells editable', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'matrix-finalize-'));
  try {
    const sqlite = newDb(join(dir, 'data.db'));
    const db = adapter(sqlite);
    const today = localDate();
    const start = addDays(today, -2);
    const end = addDays(today, 2);
    const date = addDays(today, -1);
    const blank = addDays(today, 0);
    const outside = addDays(today, 7);
    sqlite.prepare('INSERT INTO employees(id,employeeCode,firstName,lastName,hireDate,isActive,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?)').run('f', 'EMP-2', 'C', 'D', '2026-01-01', 1, 'now', 'now');
    const insert = sqlite.prepare("INSERT INTO attendance(id,employeeId,attendanceDate,status,source,createdAt,updatedAt) VALUES(?,?,?,?,'matrix','now','now')");
    insert.run('locked-e', 'e', date, 'remote');
    insert.run('locked-f', 'f', date, 'on_site');
    insert.run('outside', 'e', outside, 'remote');
    const reader = { async getAllAsync<T>(q: string, ...args: (string | number)[]) { return sqlite.prepare(q).all(...args) as T[]; } };

    assert.equal(await finalizeWeekInTransaction(db, start, end, 'finalize-1', 'now'), 2);
    assert.deepEqual(Array.from(await lockedEmployeeIdsForDate(reader, date)).sort(), ['e', 'f']);
    assert.ok(sqlite.prepare('SELECT key FROM app_settings WHERE key=?').get(attendanceLockKey('e', date)));
    assert.equal((await lockedEmployeeIdsForDate(reader, blank)).size, 0);
    assert.equal((await lockedEmployeeIdsForDate(reader, outside)).size, 0);
    assert.equal(await finalizeWeekInTransaction(db, start, end, 'finalize-2', 'now'), 0);

    const lockedRow = sqlite.prepare('SELECT id,employeeId,attendanceDate,status,source,createdAt,updatedAt FROM attendance WHERE employeeId=? AND attendanceDate=?').get('e', date) as MatrixRecord;
    await assert.rejects(() => cycleInTransaction(db, 'e', date, exp(lockedRow), 'locked-write', 'locked-audit', 'now'), /finalized/);
    const blankRecord = await cycleInTransaction(db, 'e', blank, null, 'blank-record', 'blank-audit', 'now');
    assert.equal(blankRecord?.status, 'remote');
    await assert.rejects(() => finalizeWeekInTransaction(db, start, end, 'finalize-1', 'now'), /UNIQUE/);
    assert.equal((await lockedEmployeeIdsForDate(reader, blank)).size, 0);

    const { getMatrixPage } = await import('../src/features/attendance/matrix/queries');
    const rows = await getMatrixPage(reader, start, end, '', '', 0, 40);
    const employeeRow = rows.find(row => row.employee.id === 'e');
    assert.equal(employeeRow?.locked?.[date], true);
    assert.equal(employeeRow?.locked?.[blank], undefined);
    sqlite.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('matrix queries active employees in pages and only retrieves the requested week', async () => {
  const { getMatrixPage, getDepartments } = await import('../src/features/attendance/matrix/queries');
  const dir = mkdtempSync(join(tmpdir(), 'matrix-page-'));
  const path = join(dir, 'data.db');
  try {
    const sqlite = newDb(path);
    const insert = sqlite.prepare('INSERT INTO employees(id,employeeCode,firstName,lastName,hireDate,isActive,department,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?)');
    for (let i = 0; i < 100; i++) insert.run(`p${i}`, `E${i}`, `Person${i}`, 'Smith', '2026-01-01', i === 0 ? 0 : 1, i % 2 ? 'Sales' : 'Ops', 'now', 'now');
    const a = sqlite.prepare("INSERT INTO attendance(id,employeeId,attendanceDate,status,source,createdAt,updatedAt) VALUES(?,?,?,'remote','matrix','x','x')");
    a.run('a', 'p1', '2026-01-02');
    a.run('b', 'p1', '2026-01-15');
    const reader = { async getAllAsync<T>(q: string, ...args: (string | number)[]) { return sqlite.prepare(q).all(...args) as T[]; } };
    const one = await getMatrixPage(reader, '2025-12-29', '2026-01-04', '', 'Sales', 0, 20);
    const two = await getMatrixPage(reader, '2025-12-29', '2026-01-04', '', 'Sales', 20, 20);
    assert.equal(one.length, 20);
    assert.equal(two.length, 20);
    assert.equal(new Set([...one, ...two].map(r => r.employee.id)).size, 40);
    assert.ok([...one, ...two].every(r => r.employee.department === 'Sales'));
    const found = await getMatrixPage(reader, '2025-12-29', '2026-01-04', 'E1', 'Sales', 0, 40);
    const person = found.find(r => r.employee.id === 'p1');
    assert.ok(person);
    assert.deepEqual(Object.keys(person.days), ['2026-01-02']);
    const inactive = await getMatrixPage(reader, '2025-12-29', '2026-01-04', 'E0', '', 0, 40);
    assert.equal(inactive.length, 0);
    assert.deepEqual(await getDepartments(reader), ['Ops', 'Sales']);
    sqlite.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('weekly workbook contains exact week dates, remote/on-site marks, empty cells and RTL', async () => {
  const XLSX = await import('xlsx');
  const { weeklyWorkbook } = await import('../src/features/attendance/matrix/workbook');
  const dates = weekDates('2026-01-02', 1);
  const attendance: MatrixRecord = { id: 'a', employeeId: 'e', attendanceDate: dates[0], status: 'on_site', source: 'matrix', createdAt: 'x', updatedAt: 'x' };
  const book = weeklyWorkbook([{ employee: { id: 'e', employeeCode: 'E1', firstName: 'Ana', lastName: 'Lee', department: 'Sales' }, days: { [dates[0]]: attendance } }], dates);
  const binary = XLSX.write(book, { bookType: 'xlsx', type: 'buffer' });
  const read = XLSX.read(binary, { type: 'buffer' });
  const values = XLSX.utils.sheet_to_json<unknown[]>(read.Sheets['Weekly attendance'], { header: 1, defval: '' });
  assert.equal(values[3][3], dates[0]);
  assert.equal(values[4][3], 'ح');
  assert.equal(values[4][4], '');
  assert.equal(book.Workbook?.Views?.[0]?.RTL, true);
  const zip = await JSZip.loadAsync(binary);
  const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
  assert.match(xml, /rightToLeft="1"/);
});

test('weekly spreadsheet keeps ISO date keys and includes Jalali date labels', async () => {
  const XLSX = await import('xlsx');
  const { weeklyWorkbook } = await import('../src/features/attendance/matrix/workbook');
  const dates = weekDates('2025-03-21', 6);
  const workbook = weeklyWorkbook([], dates);
  const bin = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' });
  const read = XLSX.read(bin, { type: 'buffer' });
  const cells = XLSX.utils.sheet_to_json<unknown[]>(read.Sheets['Weekly attendance'], { header: 1, defval: '' });
  assert.equal(cells[3][3], dates[0]);
  assert.equal(cells[2][3], '۱۴۰۳/۱۲/۲۵');
});
