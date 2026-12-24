import * as Crypto from 'expo-crypto';
import type {DB} from '../../../database/db';
import {defaultWeekStart,type WeekStart} from './week';
import {cycleInTransaction,finalizeWeekInTransaction,setInTransaction,type Expected} from './storage';
import type {MatrixStatus} from './model';

export {getMatrixPage,getDepartments} from './queries';
export type {MatrixEmployee,MatrixRow} from './queries';
export async function getWeekStart(db:DB):Promise<WeekStart>{const row=await db.getFirstAsync<{value:string}>("SELECT value FROM app_settings WHERE key='week_start'");if(row){const n=Number(row.value);if(Number.isInteger(n)&&n>=0&&n<=6)return n as WeekStart;}return defaultWeekStart('fa-IR');}
export async function setWeekStart(db:DB,value:WeekStart){await db.runAsync("INSERT INTO app_settings(key,value) VALUES('week_start',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",String(value));}
let queue:Promise<unknown>=Promise.resolve();
export function cycleCell(db:DB,employeeId:string,date:string,expected:Expected){
  // Serialize writes from rapid taps in different cells to avoid SQLite writer lock races.
  const work=queue.catch(()=>undefined).then(()=>cycleInTransaction(db,employeeId,date,expected,Crypto.randomUUID(),Crypto.randomUUID(),new Date().toISOString()));
  queue=work;return work;
}
export function setCellStatus(db:DB,employeeId:string,date:string,expected:Expected,status:MatrixStatus|null){
  const work=queue.catch(()=>undefined).then(()=>setInTransaction(db,employeeId,date,expected,status,Crypto.randomUUID(),Crypto.randomUUID(),new Date().toISOString()));
  queue=work;return work;
}
export function finalizeWeek(db:DB,start:string,end:string){
  const work=queue.catch(()=>undefined).then(()=>finalizeWeekInTransaction(db,start,end,Crypto.randomUUID(),new Date().toISOString()));
  queue=work;return work;
}
export async function waitForMatrixWrites(){await queue.catch(()=>undefined);}
