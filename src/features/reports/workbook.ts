import * as XLSX from 'xlsx';
import type { AttendanceRow } from '../../database/db';
import { formatJalaliSafe } from '../calendar/jalali';
import { statusLabel } from '../../i18n/fa';

export function attendanceWorkbook(rows: AttendanceRow[], from: string, to: string) {
  const sheet = XLSX.utils.aoa_to_sheet([
    ['Attendance report'],
    [`Period: ${from} to ${to}`],
    [],
    ['Date', 'Employee code', 'First name', 'Last name', 'Status code', 'تاریخ شمسی', 'وضعیت فارسی'],
    ...rows.map(r => [r.attendanceDate, r.employeeCode, r.firstName, r.lastName, r.status, formatJalaliSafe(r.attendanceDate), statusLabel(r.status)]),
  ]);
  sheet['!cols'] = [14, 18, 20, 20, 16, 18, 18].map(wch => ({ wch }));
  const book = XLSX.utils.book_new();
  // SheetJS translates Workbook.Views[0].RTL to sheetView rightToLeft="1".
  book.Workbook = { ...(book.Workbook ?? {}), Views: [{ ...(book.Workbook?.Views?.[0] ?? {}), RTL: true }] };
  XLSX.utils.book_append_sheet(book, sheet, 'Attendance');
  return book;
}
