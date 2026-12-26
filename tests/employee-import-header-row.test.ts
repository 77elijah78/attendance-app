import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import * as XLSX from 'xlsx';
import {readWorkbook,readSheet} from '../src/features/excel/import/reader';
import {autoMap,previewImport} from '../src/features/excel/import/model';

function workbookBase64(bookType:'xlsx'|'xls',sheet:XLSX.WorkSheet){
 const workbook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(workbook,sheet,'Employees');
 return XLSX.write(workbook,{type:'base64',bookType}) as string;
}

test('selected header row is absolute and preview numbers include preceding and interior blank rows',()=>{
 for(const bookType of ['xlsx','xls'] as const){
  const sheet=XLSX.utils.aoa_to_sheet([
   ['Employee report'],
   [],
   [],
   ['Employee Code','Full Name','Department','کد ملی'],
   ['0001','Sara Lee','Sales','001'],
   [],
   ['2','Amir Ali','Ops','002'],
  ]);
  const parsed=readSheet(readWorkbook(workbookBase64(bookType,sheet)),'Employees',4);
  assert.equal(parsed.headerRow,4);assert.equal(parsed.firstDataRow,5);
  assert.deepEqual(parsed.headers,['Employee Code','Full Name','Department','کد ملی']);
  assert.equal(parsed.rows.length,3);
  const preview=previewImport(parsed.rows,autoMap(parsed.headers),[],'add',parsed.date1904,parsed.firstDataRow);
  assert.deepEqual(preview.map(row=>row.rowNumber),[5,6,7]);
  assert.deepEqual(preview.map(row=>row.action),['add','skip','add']);
  assert.equal(preview[0].input?.employeeCode,'0001');assert.equal(preview[2].input?.employeeCode,'2');
 }
});

test('absolute header rows work when the worksheet used range starts below row one',()=>{
 for(const bookType of ['xlsx','xls'] as const){
  const sheet={A3:{t:'s',v:'Report'},A5:{t:'s',v:'Employee Code'},B5:{t:'s',v:'Full Name'},A6:{t:'s',v:'1'},B6:{t:'s',v:'Sara Lee'},A8:{t:'s',v:'2'},B8:{t:'s',v:'Amir Ali'},'!ref':'A3:B8'} as XLSX.WorkSheet;
  const parsed=readSheet(readWorkbook(workbookBase64(bookType,sheet)),'Employees',5);
  assert.equal(parsed.headerRow,5);assert.equal(parsed.firstDataRow,6);
  assert.deepEqual(parsed.rows,[['1','Sara Lee'],['',''],['2','Amir Ali']]);
  const preview=previewImport(parsed.rows,autoMap(parsed.headers),[],'add',parsed.date1904,parsed.firstDataRow);
  assert.deepEqual(preview.map(row=>row.rowNumber),[6,7,8]);
 }
});

test('the 500-row safety limit starts after the selected header instead of using an absolute worksheet row',()=>{
 for(const bookType of ['xlsx','xls'] as const){
  const rows:unknown[][]=[['Report'],[],['Employee Code','Full Name']];
  for(let i=1;i<=500;i++)rows.push([String(i),`Employee ${i}`]);
  const sheet=XLSX.utils.aoa_to_sheet(rows);
  const parsed=readSheet(readWorkbook(workbookBase64(bookType,sheet)),'Employees',3);
  assert.equal(parsed.rows.length,500);assert.equal(parsed.firstDataRow,4);assert.deepEqual(parsed.rows[499],['500','Employee 500']);
  rows.push(['501','Employee 501']);
  const tooMany=XLSX.utils.aoa_to_sheet(rows);
  assert.throws(()=>readSheet(readWorkbook(workbookBase64(bookType,tooMany)),'Employees',3),/500 data rows/);
 }
});

test('the omitted header row defaults to absolute Excel row one',()=>{
 const sheet=XLSX.utils.aoa_to_sheet([['Employee Code','Full Name'],['1','Sara Lee']]);
 const parsed=readSheet(readWorkbook(workbookBase64('xlsx',sheet)),'Employees');
 assert.equal(parsed.headerRow,1);assert.equal(parsed.firstDataRow,2);
 assert.deepEqual(parsed.rows,[['1','Sara Lee']]);
 const blankFirst=XLSX.utils.aoa_to_sheet([[],['Employee Code','Full Name'],['1','Sara Lee']]);
 assert.throws(()=>readSheet(readWorkbook(workbookBase64('xlsx',blankFirst)),'Employees'),/selected header row is empty/);
});

test('invalid or empty selected header rows are rejected',()=>{
 const sheet=XLSX.utils.aoa_to_sheet([['Title'],[],['Employee Code','Full Name'],['1','Sara Lee']]);
 const book=readWorkbook(workbookBase64('xlsx',sheet));
 assert.throws(()=>readSheet(book,'Employees',0),/positive whole number/);
 assert.throws(()=>readSheet(book,'Employees',1.5),/positive whole number/);
 assert.throws(()=>readSheet(book,'Employees',2),/empty/);
 assert.throws(()=>readSheet(book,'Employees',20),/outside/);
});
