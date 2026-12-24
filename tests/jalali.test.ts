import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {fromJalali,toJalali,formatJalali,latinDigits,monthLength,persianDigits} from '../src/features/calendar/jalali';
import {autoMap,previewImport} from '../src/features/excel/import/model';
test('Nowruz and Esfand transitions preserve Gregorian ISO storage',()=>{assert.equal(fromJalali(1403,1,1),'2024-03-20');assert.equal(fromJalali(1404,1,1),'2025-03-21');assert.equal(fromJalali(1403,12,30),'2025-03-20');assert.equal(monthLength(1403,12),30);assert.equal(monthLength(1404,12),29);assert.throws(()=>fromJalali(1404,12,30));assert.deepEqual(toJalali('2025-03-21'),{jy:1404,jm:1,jd:1});});
test('Persian and Arabic digits normalize without changing employee data',()=>{assert.equal(persianDigits('1403/01/02'),'۱۴۰۳/۰۱/۰۲');assert.equal(latinDigits('۱۴۰۳/٠١/۰۲'),'1403/01/02');assert.equal(formatJalali('2024-03-20'),'۱۴۰۳/۰۱/۰۱');});
test('Excel accepts explicit Jalali text dates alongside ISO and Excel dates',()=>{const mapping=autoMap(['Employee Code','Full Name','Hire Date','National ID']);const rows=previewImport([['1','Sara Lee','۱۴۰۳/۰۱/۰۱','001'],['2','Al Reza','1404/12/30','002']],mapping,[],'add',false);assert.equal(rows[0].input?.hireDate,'2024-03-20');assert.equal(rows[1].action,'error');});
test('Persian headers and values normalize numeric employee codes without translating names',()=>{
 const mapping=autoMap(['کد پرسنلی','نام','نام خانوادگی','تاریخ استخدام','کد ملی']);
 const rows=previewImport([['۱۲','علی','رضایی','۱۴۰۳/۱۲/۳۰','001']],mapping,[],'add',false);
 assert.equal(rows[0].action,'add');assert.equal(rows[0].input?.employeeCode,'12');assert.equal(rows[0].input?.firstName,'علی');assert.equal(rows[0].input?.hireDate,'2025-03-20');
});
test('calendar conversion round-trips throughout supported practical year range',()=>{
 for(let year=1900;year<=2100;year+=5)for(const [month,day] of [[1,1],[3,20],[6,15],[12,31]]){
  const iso=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;const j=toJalali(iso);assert.equal(fromJalali(j.jy,j.jm,j.jd),iso);
 }
});
