import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {MIGRATION_V2} from '../src/database/migrations/v2';
import {employeeSchemaForExisting} from '../src/features/employees/schema';
test('v2 upgrade keeps existing rows and attendance, allows legacy null IDs and rejects duplicate normalized IDs',()=>{
 const sql=readFileSync('src/database/db.ts','utf8').match(/await tx\.execAsync\(`([\s\S]*?)`\)/)![1];const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON;');db.exec(sql);db.exec("INSERT INTO employees(id,employeeCode,firstName,lastName,hireDate,isActive,createdAt,updatedAt) VALUES('a','A','A','B','2020-01-01',1,'t','t'),('b','B','C','D','2020-01-01',1,'t','t'); INSERT INTO attendance(id,employeeId,attendanceDate,status,createdAt,updatedAt) VALUES('r','a','2020-01-01','absent','t','t');");db.exec(MIGRATION_V2);
 assert.equal(db.prepare('PRAGMA user_version').get()?.user_version,2);assert.equal(db.prepare('SELECT COUNT(*) n FROM attendance').get()?.n,1);assert.equal(db.prepare('SELECT nationalId FROM employees WHERE id=\'a\'').get()?.nationalId,null);
 const value={employeeCode:'A',firstName:'A',lastName:'B',fatherName:'',nationalId:'۰۰۱۲',companyCode:'',bankAccount:'',phoneNumber:'',department:'',jobTitle:'',hireDate:'',notes:'',isActive:true};const normalized=employeeSchemaForExisting.parse(value).nationalId;assert.equal(normalized,'0012');db.prepare('UPDATE employees SET nationalId=? WHERE id=?').run(normalized,'a');assert.throws(()=>db.prepare('UPDATE employees SET nationalId=? WHERE id=?').run(employeeSchemaForExisting.parse({...value,nationalId:'٠٠١٢'}).nationalId,'b'),/UNIQUE/);db.close();
});
