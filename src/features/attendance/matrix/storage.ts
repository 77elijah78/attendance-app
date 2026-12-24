import { parseLocalDay } from './week';
import { isAttendanceStatus } from '../model';
import { matrixEditable, matrixStatus, nextStatus, type MatrixRecord, type MatrixStatus } from './model';

export interface MatrixTransaction {
  getFirstAsync<T>(sql: string, ...params: string[]): Promise<T | null>;
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown>;
}
export interface MatrixDatabase {
  withExclusiveTransactionAsync(callback: (tx: MatrixTransaction) => Promise<void>): Promise<void>;
}
export type Expected = { id: string; updatedAt: string; status: string } | null;
type StatusChoice = (old: MatrixRecord | null) => MatrixStatus | null;

async function writeInTransaction(
  db: MatrixDatabase,
  employeeId: string,
  date: string,
  expected: Expected,
  chooseStatus: StatusChoice,
  action: 'location_cycle' | 'location_set',
  newId: string,
  auditId: string,
  now: string,
): Promise<MatrixRecord | null> {
  parseLocalDay(date);
  let output: MatrixRecord | null = null;
  await db.withExclusiveTransactionAsync(async tx => {
    const employee = await tx.getFirstAsync<{ id: string }>('SELECT id FROM employees WHERE id=? AND isActive=1', employeeId);
    if (!employee) throw new Error('Employee is no longer active.');
    const old = await tx.getFirstAsync<MatrixRecord>('SELECT id,employeeId,attendanceDate,status,source,createdAt,updatedAt FROM attendance WHERE employeeId=? AND attendanceDate=?', employeeId, date);
    if ((!old) !== (!expected) || (old && expected && (old.id !== expected.id || old.updatedAt !== expected.updatedAt || old.status !== expected.status))) throw new Error('This cell changed elsewhere. Refresh and try again.');
    if (!matrixEditable(old)) throw new Error('This record is not a remote/on-site record.');
    const next = chooseStatus(old);
    if (next !== null && !isAttendanceStatus(next)) throw new Error('This record is not a remote/on-site record.');
    if (next === null) {
      if (old) await tx.runAsync('DELETE FROM attendance WHERE id=?', old.id);
    } else if (old) {
      await tx.runAsync("UPDATE attendance SET status=?,source='matrix',updatedAt=? WHERE id=?", next, now, old.id);
      output = { ...old, status: next, source: 'matrix', updatedAt: now };
    } else {
      await tx.runAsync("INSERT INTO attendance(id,employeeId,attendanceDate,status,source,createdAt,updatedAt) VALUES(?,?,?,?,'matrix',?,?)", newId, employeeId, date, next, now, now);
      output = { id: newId, employeeId, attendanceDate: date, status: next, source: 'matrix', createdAt: now, updatedAt: now };
    }
    await tx.runAsync('INSERT INTO audit_history(id,entityType,entityId,action,details,createdAt) VALUES(?,?,?,?,?,?)', auditId, 'attendance', old?.id ?? newId, action, JSON.stringify({ employeeId, date, before: old, after: output }), now);
  });
  return output;
}

/** Compare-and-set and audit a tap-to-cycle change within one transaction. */
export function cycleInTransaction(db: MatrixDatabase, employeeId: string, date: string, expected: Expected, newId: string, auditId: string, now: string): Promise<MatrixRecord | null> {
  return writeInTransaction(db, employeeId, date, expected, old => nextStatus(matrixStatus(old)), 'location_cycle', newId, auditId, now);
}

/** Set an exact location, rather than advancing the cycle. */
export function setInTransaction(db: MatrixDatabase, employeeId: string, date: string, expected: Expected, status: MatrixStatus | null, newId: string, auditId: string, now: string): Promise<MatrixRecord | null> {
  return writeInTransaction(db, employeeId, date, expected, () => status, 'location_set', newId, auditId, now);
}
