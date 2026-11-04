import {parseLocalDay} from './week';
import type {MatrixRecord} from './model';
export interface MatrixReader {getAllAsync<T>(sql:string,...args:(string|number)[]):Promise<T[]>;}
export type MatrixEmployee={id:string;employeeCode:string;firstName:string;lastName:string;department:string};
export type MatrixRow={employee:MatrixEmployee;days:Record<string,MatrixRecord>};
export async function getMatrixPage(db:MatrixReader,start:string,end:string,search:string,department:string,offset:number,limit=40):Promise<MatrixRow[]> {
  parseLocalDay(start);parseLocalDay(end);
  const term=`%${search.trim().replace(/[\\%_]/g,'\\$&')}%`;
  const people=await db.getAllAsync<MatrixEmployee>(`SELECT id,employeeCode,firstName,lastName,department FROM employees WHERE isActive=1 AND (firstName LIKE ? ESCAPE '\\' OR lastName LIKE ? ESCAPE '\\' OR (firstName||' '||lastName) LIKE ? ESCAPE '\\' OR employeeCode LIKE ? ESCAPE '\\' OR phoneNumber LIKE ? ESCAPE '\\') AND (?='' OR department=?) ORDER BY lastName COLLATE NOCASE,firstName COLLATE NOCASE,id LIMIT ? OFFSET ?`,term,term,term,term,term,department,department,limit,offset);
  if(!people.length)return [];
  const records=await db.getAllAsync<MatrixRecord>(`SELECT id,employeeId,attendanceDate,status,checkInTime,checkOutTime,totalWorkingMinutes,overtimeMinutes,lateMinutes,earlyDepartureMinutes,notes,source,scheduleSnapshot,createdAt,updatedAt FROM attendance WHERE attendanceDate>=? AND attendanceDate<=? AND employeeId IN (${people.map(()=>'?').join(',')})`,start,end,...people.map(p=>p.id));
  const map=new Map(people.map(employee=>[employee.id,{employee,days:{} as Record<string,MatrixRecord>} ]));
  for(const record of records){const row=map.get(record.employeeId);if(row)row.days[record.attendanceDate]=record;}
  return people.map(p=>map.get(p.id)!);
}
export async function getDepartments(db:MatrixReader):Promise<string[]> {return (await db.getAllAsync<{department:string}>(`SELECT DISTINCT department FROM employees WHERE isActive=1 AND department<>'' ORDER BY department COLLATE NOCASE`)).map(r=>r.department);}
