import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { monthlyWorkbook, type MonthlyOptions, type MonthlyRecord } from '../src/features/reports/monthly/workbook';

const options: MonthlyOptions = { year: 1404, month: 12, perSheet: 1, gap: 2, includeEmpty: true, header: '{month} {date}', footer: '{page} / {pages}', exportDate: '۱۴۰۴/۱۲/۲۹' };

test('monthly XLSX uses Jalali dates, remote/on-site marks, split sheets and RTL OOXML', async () => {
  const employees = [{ id: '1', firstName: 'علی', lastName: 'رضایی', nationalId: '0012', bankAccount: '00005' }, { id: '2', firstName: 'مریم', lastName: 'ب', nationalId: null, bankAccount: '' }];
  const rows: MonthlyRecord[] = [
    { employeeId: '1', attendanceDate: '2026-02-20', status: 'remote' },
    { employeeId: '1', attendanceDate: '2026-02-21', status: 'on_site' },
    { employeeId: '1', attendanceDate: '2026-02-22', status: 'remote' },
  ];
  const buffer = await monthlyWorkbook(employees, rows, options);
  const workbook = XLSX.read(buffer, { type: 'array' });
  assert.equal(workbook.SheetNames.length, 2);
  const a = workbook.Sheets[workbook.SheetNames[0]];
  assert.equal(a.A2.v, 'علی');
  assert.equal(a.C2.v, '0012');
  assert.equal(a.D2.v, 'د');
  assert.equal(a.E2.v, 'ح');
  assert.equal(a.F2.v, 'د');
  assert.equal(a.G2, undefined);
  const summaryStart = 3 + 29 + 2;
  assert.equal(a[XLSX.utils.encode_cell({ r: 0, c: summaryStart })].v, 'نام');
  assert.equal(a[XLSX.utils.encode_cell({ r: 1, c: summaryStart + 3 })].v, 1);
  assert.equal(a[XLSX.utils.encode_cell({ r: 1, c: summaryStart + 4 })].v, 2);
  assert.equal(a[XLSX.utils.encode_cell({ r: 1, c: summaryStart + 5 })].v, '00005');
  const zip = await JSZip.loadAsync(buffer);
  const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
  assert.match(xml, /rightToLeft="1"/);
  assert.match(xml, /orientation="landscape"/);
  assert.match(xml, /<headerFooter>/);
  assert.match(xml, /&amp;P/);
  const styles = await zip.file('xl/styles.xml')!.async('string');
  assert.match(styles, /numFmtId="49"/);
  const wb = await zip.file('xl/workbook.xml')!.async('string');
  assert.match(wb, /_xlnm.Print_Titles/);
  assert.match(wb, /localSheetId="0"/);
  const reduced = await monthlyWorkbook(employees, rows, { ...options, includeEmpty: false });
  assert.equal(XLSX.read(reduced, { type: 'array' }).SheetNames.length, 1);
});
