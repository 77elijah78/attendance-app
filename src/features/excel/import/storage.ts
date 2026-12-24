import type {Existing,Preview} from './model';
import {parseEmployeeInput} from '../../employees/schema';
type Value=string|number|null;
type Raw=Omit<Existing,'isActive'>&{isActive:number};
export interface ImportTx{getFirstAsync<T>(sql:string,...params:string[]):Promise<T|null>;runAsync(sql:string,...params:Value[]):Promise<unknown>}
export interface ImportDatabase{withExclusiveTransactionAsync(task:(tx:ImportTx)=>Promise<void>):Promise<void>}
const fields=['employeeCode','firstName','lastName','fatherName','nationalId','companyCode','bankAccount','phoneNumber','department','jobTitle','hireDate','notes','isActive','updatedAt'] as const;
/** Abort the entire import if an employee changed since review or a code is newly occupied. */
export async function commitImport(db:ImportDatabase,preview:Preview[],makeId:()=>string,now:string):Promise<{added:number;updated:number;skipped:number;invalid:number}>{
 const summary={added:0,updated:0,skipped:0,invalid:0};
 await db.withExclusiveTransactionAsync(async tx=>{
  for(const row of preview){if(row.action==='error'){summary.invalid++;continue}if(row.action==='skip'){summary.skipped++;continue}if(!row.input)throw new Error('Invalid preview data.');const parsed=parseEmployeeInput(row.input,row.existing?.employeeCode);if(!parsed.success)throw parsed.error;const e=parsed.data;
   const found=await tx.getFirstAsync<Raw>('SELECT id,employeeCode,firstName,lastName,fatherName,nationalId,companyCode,bankAccount,phoneNumber,department,jobTitle,hireDate,notes,isActive,updatedAt FROM employees WHERE employeeCode=? COLLATE NOCASE',e.employeeCode);
   if(row.action==='add'){
    if(found)throw new Error(`Employee code ${e.employeeCode} is now in use. Review the import again.`);
    const id=makeId();await tx.runAsync('INSERT INTO employees(id,employeeCode,firstName,lastName,fatherName,nationalId,companyCode,bankAccount,phoneNumber,department,jobTitle,hireDate,notes,isActive,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,e.employeeCode,e.firstName,e.lastName,e.fatherName,e.nationalId,e.companyCode,e.bankAccount,e.phoneNumber,e.department,e.jobTitle,e.hireDate,e.notes,e.isActive?1:0,now,now);
    await tx.runAsync('INSERT INTO audit_history(id,entityType,entityId,action,details,createdAt) VALUES(?,?,?,?,?,?)',makeId(),'employee',id,'excel_import_add',JSON.stringify({after:e}),now);summary.added++;
   }else{
    const expected=row.existing;if(!found||!expected||found.id!==expected.id||fields.some(field=>field==='isActive'?Boolean(found.isActive)!==expected.isActive:(found[field]??'')!==expected[field]))throw new Error(`Employee ${e.employeeCode} changed after preview. Review the import again.`);
    await tx.runAsync('UPDATE employees SET firstName=?,lastName=?,fatherName=?,nationalId=?,companyCode=?,bankAccount=?,phoneNumber=?,department=?,jobTitle=?,hireDate=?,notes=?,isActive=?,updatedAt=? WHERE id=?',e.firstName,e.lastName,e.fatherName,e.nationalId,e.companyCode,e.bankAccount,e.phoneNumber,e.department,e.jobTitle,e.hireDate,e.notes,e.isActive?1:0,now,found.id);
    await tx.runAsync('INSERT INTO audit_history(id,entityType,entityId,action,details,createdAt) VALUES(?,?,?,?,?,?)',makeId(),'employee',found.id,'excel_import_update',JSON.stringify({before:expected,after:e}),now);summary.updated++;
   }
  }
 });return summary;
}
