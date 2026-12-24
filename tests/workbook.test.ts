import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { attendanceWorkbook } from '../src/features/reports/workbook';

test('attendance export contains only daily remote/on-site report fields and opens RTL', async () => {
  const wb = attendanceWorkbook([{ id: 'a', employeeId: 'b', attendanceDate: '2026-05-01', status: 'on_site', source: 'daily', createdAt: 'x', updatedAt: 'x', firstName: 'Ana', lastName: 'Lee', employeeCode: '00001' }], '2026-05-01', '2026-05-31');
  const bytes = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  const read = XLSX.read(bytes, { type: 'buffer' });
  const rows = XLSX.utils.sheet_to_json<unknown[]>(read.Sheets.Attendance, { header: 1 });
  assert.equal(rows[0][0], 'Attendance report');
  assert.equal(rows[4][1], '00001');
  assert.equal(rows[4][4], 'on_site');
  assert.equal(rows[4][6], 'حضور در محل');
  assert.equal(rows[3].length, 7);
  assert.equal(wb.Workbook?.Views?.[0]?.RTL, true);
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
  assert.match(xml, /rightToLeft="1"/);
});
