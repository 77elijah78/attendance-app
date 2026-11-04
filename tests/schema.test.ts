import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
test('migration creates durable database and enforces key constraints',()=>{
 const dir=mkdtempSync(join(tmpdir(),'attendance-test-'));const file=join(dir,'test.db');
 try {const source=readFileSync('src/database/db.ts','utf8');const migration=source.match(/await tx\.execAsync\(`([\s\S]*?)`\)/)?.[1];assert.ok(migration);const db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON;');db.exec(migration);
 db.prepare(`INSERT INTO employees(id,employeeCode,firstName,lastName,hireDate,isActive,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?)`).run('e','EMP-1','Ana','Lee','2026-01-01',1,'now','now');
 db.prepare(`INSERT INTO attendance(id,employeeId,attendanceDate,status,createdAt,updatedAt) VALUES(?,?,?,?,?,?)`).run('a','e','2026-01-01','absent','now','now');
 assert.throws(()=>db.prepare(`INSERT INTO attendance(id,employeeId,attendanceDate,status,createdAt,updatedAt) VALUES(?,?,?,?,?,?)`).run('b','e','2026-01-01','absent','now','now'));
 assert.throws(()=>db.prepare('DELETE FROM employees WHERE id=?').run('e'));assert.throws(()=>db.prepare(`INSERT INTO attendance(id,employeeId,attendanceDate,status,createdAt,updatedAt) VALUES(?,?,?,?,?,?)`).run('c','missing','2026-01-01','absent','now','now'));db.close();
 const reopened=new DatabaseSync(file);assert.equal(reopened.prepare('SELECT count(*) AS n FROM attendance').get()?.n,1);assert.equal(reopened.prepare('PRAGMA user_version').get()?.user_version,1);reopened.close();} finally {rmSync(dir,{recursive:true,force:true});}
});
