import {decodeSchedule,initialSchedule,scheduleSchema,type ScheduleSetting} from './schedule';

export type ScheduleReader={getFirstAsync<T>(sql:string,...params:string[]):Promise<T|null>};
interface ScheduleTransaction extends ScheduleReader {runAsync(sql:string,...params:string[]):Promise<unknown>}
export interface ScheduleDatabase {withExclusiveTransactionAsync(task:(tx:ScheduleTransaction)=>Promise<void>):Promise<void>}
export async function getSchedule(db:ScheduleReader):Promise<ScheduleSetting> {
  const row=await db.getFirstAsync<{value:string}>('SELECT value FROM app_settings WHERE key=?','default_schedule');
  return row?decodeSchedule(row.value):{...initialSchedule,workingDays:[...initialSchedule.workingDays]};
}
/** Atomic settings update plus audit, with externally supplied id and time for portability and tests. */
export async function persistSchedule(db:ScheduleDatabase,input:ScheduleSetting,id:string,now:string):Promise<void> {
  const config=scheduleSchema.parse(input);
  await db.withExclusiveTransactionAsync(async tx=>{
    const prior=await getSchedule(tx);
    await tx.runAsync('INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','default_schedule',JSON.stringify(config));
    await tx.runAsync('INSERT INTO audit_history(id,entityType,entityId,action,details,createdAt) VALUES(?,?,?,?,?,?)',id,'work_schedule','default','update',JSON.stringify({before:prior,after:config}),now);
  });
}
