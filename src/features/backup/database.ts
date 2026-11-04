import type { BackupData } from './format';
import { dataSchema } from './format';

type Value=string|number|null;
type Row=Record<string,Value>;
/** Small adapter keeps the restore algorithm independently testable. */
export interface Transaction {
  getAllAsync<T>(sql:string):Promise<T[]>;
  getFirstAsync<T>(sql:string):Promise<T|null>;
  runAsync(sql:string,...params:Value[]):Promise<unknown>;
}
export interface TransactionalDatabase {
  withExclusiveTransactionAsync(task:(tx:Transaction)=>Promise<void>):Promise<void>;
}
const tables={
  employees:['id','employeeCode','firstName','lastName','fatherName','nationalId','companyCode','bankAccount','phoneNumber','department','jobTitle','hireDate','salary','profilePhotoUri','notes','isActive','createdAt','updatedAt'],
  attendance:['id','employeeId','attendanceDate','checkInTime','checkOutTime','totalWorkingMinutes','overtimeMinutes','lateMinutes','earlyDepartureMinutes','status','notes','source','scheduleSnapshot','createdAt','updatedAt'],
  departments:['id','name'],work_schedules:['id','name','config'],leaves:['id','employeeId','startDate','endDate','notes'],holidays:['id','holidayDate','name'],app_settings:['key','value'],audit_history:['id','entityType','entityId','action','details','createdAt'],
} as const;
type Table=keyof typeof tables;
const insertOrder:Table[]=['employees','departments','work_schedules','holidays','app_settings','attendance','leaves','audit_history'];
const deleteOrder:Table[]=['attendance','leaves','audit_history','app_settings','holidays','work_schedules','departments','employees'];

export async function snapshotDatabase(db:TransactionalDatabase):Promise<BackupData> {
  let result:BackupData|undefined;
  await db.withExclusiveTransactionAsync(async tx=>{
    const version=await tx.getFirstAsync<{user_version:number}>('PRAGMA user_version');
    if(version?.user_version!==2)throw new Error('Database version is not supported for backup.');
    const check=await tx.getFirstAsync<{quick_check:string}>('PRAGMA quick_check');
    if(check?.quick_check!=='ok')throw new Error('Database integrity check failed; backup was not created.');
    if((await tx.getAllAsync<Record<string,unknown>>('PRAGMA foreign_key_check')).length)throw new Error('Database relationships are invalid; backup was not created.');
    const data:Partial<Record<Table,Row[]>>={};
    // Identifiers are constants under our control, never from a backup or user input.
    for(const table of insertOrder) data[table]=await tx.getAllAsync<Row>(`SELECT ${tables[table].join(',')} FROM ${table} ORDER BY ${table==='app_settings'?'key':'id'}`);
    result=dataSchema.parse(data);
    if(result.employees.some(e=>e.profilePhotoUri!==null))throw new Error('Profile photo files cannot yet be backed up safely.');
  });
  if(!result)throw new Error('Could not read database snapshot.');return result;
}
export async function restoreDatabase(db:TransactionalDatabase, data:BackupData):Promise<void> {
  const validated=dataSchema.parse(data);
  await db.withExclusiveTransactionAsync(async tx=>{
    const version=await tx.getFirstAsync<{user_version:number}>('PRAGMA user_version');
    if(version?.user_version!==2)throw new Error('The current database version is incompatible.');
    for(const table of deleteOrder)await tx.runAsync(`DELETE FROM ${table}`);
    for(const table of insertOrder){
      const columns:readonly string[]=tables[table];
      const statement=`INSERT INTO ${table} (${columns.join(',')}) VALUES (${columns.map(()=>'?').join(',')})`;
      for(const row of validated[table]){
        const record=row as unknown as Row;
        await tx.runAsync(statement,...columns.map(column=>record[column]));
      }
    }
    // Check explicitly: Android's exclusive transaction uses a separate connection and FK settings are per connection.
    const errors=await tx.getAllAsync<Record<string,unknown>>('PRAGMA foreign_key_check');
    if(errors.length)throw new Error('Backup contains broken database relationships. Restore was cancelled.');
  });
}
