import * as XLSX from 'xlsx';
import type {AttendanceRow} from '../../database/db';
import {formatJalaliSafe} from '../calendar/jalali';
import {statusLabel} from '../../i18n/fa';
export function attendanceWorkbook(rows: AttendanceRow[], from:string, to:string) {
  const sheet=XLSX.utils.aoa_to_sheet([['Attendance report'],[`Period: ${from} to ${to}`],[],['Date','Employee code','First name','Last name','Status','Check-in (local)','Check-out (local)','Worked minutes','Late minutes','Overtime minutes','Early departure minutes','تاریخ شمسی','وضعیت فارسی'],...rows.map(r=>[r.attendanceDate,r.employeeCode,r.firstName,r.lastName,r.status,r.checkInTime?new Date(r.checkInTime).toLocaleString():'',r.checkOutTime?new Date(r.checkOutTime).toLocaleString():'',r.totalWorkingMinutes,r.lateMinutes,r.overtimeMinutes,r.earlyDepartureMinutes,formatJalaliSafe(r.attendanceDate),statusLabel(r.status)])]);
  sheet['!cols']=[14,18,20,20,16,24,24,18,16,18,24,18,18].map(wch=>({wch}));
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Attendance'); return book;
}
