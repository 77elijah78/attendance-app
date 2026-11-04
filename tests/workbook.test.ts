import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import * as XLSX from 'xlsx';
import {attendanceWorkbook} from '../src/features/reports/workbook';
test('attendance export is a readable xlsx with report headers and data',()=>{
 const wb=attendanceWorkbook([{id:'a',employeeId:'b',attendanceDate:'2026-05-01',checkInTime:null,checkOutTime:null,totalWorkingMinutes:420,overtimeMinutes:0,lateMinutes:0,earlyDepartureMinutes:0,status:'present',notes:'',firstName:'Ana',lastName:'Lee',employeeCode:'00001'}],'2026-05-01','2026-05-31');
 const bytes=XLSX.write(wb,{bookType:'xlsx',type:'buffer'}); assert.equal(bytes[0],0x50);assert.equal(bytes[1],0x4b);const read=XLSX.read(bytes,{type:'buffer'});const rows=XLSX.utils.sheet_to_json<unknown[]>(read.Sheets.Attendance,{header:1});assert.equal(rows[0][0],'Attendance report');assert.equal(rows[4][1],'00001');assert.equal(rows[4][7],420);
});
