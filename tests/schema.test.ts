import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATION_V2 } from '../src/database/migrations/v2';
import { MIGRATION_V3 } from '../src/database/migrations/v3';

test('current schema is durable and enforces one remote/on-site row per employee/date', () => {
  const dir = mkdtempSync(join(tmpdir(), 'attendance-test-'));
  const file = join(dir, 'test.db');
  try {
    const source = readFileSync('src/database/db.ts', 'utf8');
    const migration = source.match(/await tx\.execAsync\(`([\s\S]*?)`\)/)?.[1];
    assert.ok(migration);
    const db = new DatabaseSync(file);
    db.exec('PRAGMA foreign_keys=ON;');
    db.exec(migration);
    db.exec(MIGRATION_V2);
    db.exec(MIGRATION_V3);
    db.prepare(`INSERT INTO employees(id,employeeCode,firstName,lastName,hireDate,isActive,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?)`).run('e', 'EMP-1', 'Ana', 'Lee', '2026-01-01', 1, 'now', 'now');
    const insert = db.prepare(`INSERT INTO attendance(id,employeeId,attendanceDate,status,source,createdAt,updatedAt) VALUES(?,?,?,?,'daily','now','now')`);
    insert.run('a', 'e', '2026-01-01', 'remote');
    assert.throws(() => insert.run('b', 'e', '2026-01-01', 'on_site'));
    assert.throws(() => insert.run('c', 'e', '2026-01-02', 'absent'));
    assert.throws(() => db.prepare('DELETE FROM employees WHERE id=?').run('e'));
    assert.throws(() => insert.run('d', 'missing', '2026-01-03', 'remote'));
    db.close();
    const reopened = new DatabaseSync(file);
    assert.equal(reopened.prepare('SELECT count(*) AS n FROM attendance').get()?.n, 1);
    assert.equal(reopened.prepare('PRAGMA user_version').get()?.user_version, 3);
    reopened.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
