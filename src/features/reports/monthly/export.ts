import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {fromByteArray} from 'base64-js';
import type {DB} from '../../../database/db';
import {fromJalali,monthLength} from '../../calendar/jalali';
import {waitForMatrixWrites} from '../../attendance/matrix/repository';
import {monthlyWorkbook,validateMonthly,type MonthlyOptions,type MonthlyEmployee,type MonthlyRecord} from './workbook';
export async function exportMonthly(db:DB,options:MonthlyOptions){
 validateMonthly(options);const from=fromJalali(options.year,options.month,1);const to=fromJalali(options.year,options.month,monthLength(options.year,options.month));let employees:MonthlyEmployee[]=[];let records:MonthlyRecord[]=[];
 await waitForMatrixWrites();await db.withExclusiveTransactionAsync(async tx=>{employees=await tx.getAllAsync<MonthlyEmployee>('SELECT id,firstName,lastName,nationalId,bankAccount FROM employees ORDER BY lastName COLLATE NOCASE,firstName COLLATE NOCASE,id');records=await tx.getAllAsync<MonthlyRecord>('SELECT employeeId,attendanceDate,status,checkInTime FROM attendance WHERE attendanceDate BETWEEN ? AND ?',from,to);});
 const bytes=await monthlyWorkbook(employees,records,options);if(!FileSystem.cacheDirectory)throw new Error('فضای ذخیره‌سازی محلی در دسترس نیست.');const path=`${FileSystem.cacheDirectory}attendance-month-${options.year}-${options.month}.xlsx`;await FileSystem.writeAsStringAsync(path,fromByteArray(bytes),{encoding:FileSystem.EncodingType.Base64});if(!await Sharing.isAvailableAsync())throw new Error('اشتراک‌گذاری در این دستگاه در دسترس نیست.');await Sharing.shareAsync(path,{mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',dialogTitle:'اشتراک گزارش ماهانه'});const withRecords=new Set(records.map(r=>r.employeeId));return options.includeEmpty?employees.length:employees.filter(e=>withRecords.has(e.id)).length;
}
