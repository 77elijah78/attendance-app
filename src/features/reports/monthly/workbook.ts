import ExcelJS from 'exceljs/dist/exceljs.min.js';
import {fromJalali,monthLength,monthNames,persianDigits} from '../../calendar/jalali';

export type MonthlyEmployee={id:string;firstName:string;lastName:string;nationalId:string|null;bankAccount:string};
export type MonthlyRecord={employeeId:string;attendanceDate:string;status:string;checkInTime:string|null};
export type MonthlyOptions={year:number;month:number;perSheet:number;gap:number;includeEmpty:boolean;header:string;footer:string;exportDate:string};
function mark(row:MonthlyRecord):string {if(row.status==='present'||row.status==='late'||(row.status==='incomplete'&&row.checkInTime))return 'ح';if(row.status==='absent')return 'غ';if(row.status==='on_leave')return 'د';return '•';}
function printText(value:string,o:MonthlyOptions){return value.replace(/&/g,'&&').replace(/\{page\}/g,'&P').replace(/\{pages\}/g,'&N').replace(/\{date\}/g,o.exportDate).replace(/\{month\}/g,`${monthNames[o.month-1]} ${persianDigits(o.year)}`);}
export function validateMonthly(o:MonthlyOptions){if(!Number.isInteger(o.year)||o.year<1200||o.year>1600||!Number.isInteger(o.month)||o.month<1||o.month>12)throw new Error('سال یا ماه شمسی معتبر نیست.');if(!Number.isInteger(o.perSheet)||o.perSheet<1||o.perSheet>500)throw new Error('تعداد کارکنان هر برگه باید بین ۱ و ۵۰۰ باشد.');if(!Number.isInteger(o.gap)||o.gap<0||o.gap>20)throw new Error('فاصلهٔ جدول‌ها باید بین ۰ و ۲۰ ستون باشد.');}
export async function monthlyWorkbook(employees:MonthlyEmployee[],records:MonthlyRecord[],o:MonthlyOptions):Promise<Uint8Array>{
 validateMonthly(o);const length=monthLength(o.year,o.month);const dates=Array.from({length},(_,i)=>fromJalali(o.year,o.month,i+1));const dayIndex=new Map(dates.map((date,index)=>[date,index]));
 const byEmployee=new Map<string,Map<number,string>>();for(const record of records){const day=dayIndex.get(record.attendanceDate);if(day===undefined)continue;let entry=byEmployee.get(record.employeeId);if(!entry){entry=new Map();byEmployee.set(record.employeeId,entry)}entry.set(day,mark(record));}
 const selected=employees.filter(e=>o.includeEmpty||byEmployee.has(e.id));const book=new ExcelJS.Workbook();
 const sheetCount=Math.max(1,Math.ceil(selected.length/o.perSheet));
 for(let page=0;page<sheetCount;page++){
  const sheet=book.addWorksheet(`برگه ${page+1}`,{views:[{rightToLeft:true}],pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:1'},headerFooter:{oddHeader:printText(o.header,o),oddFooter:printText(o.footer,o)}});
  const daily=['نام','نام خانوادگی','کد ملی',...dates.map((_,i)=>persianDigits(i+1))];const summary=['نام','نام خانوادگی','کد ملی','تعداد ح','تعداد د','شماره حساب'];const summaryStart=daily.length+o.gap+1;
  daily.forEach((v,i)=>{sheet.getCell(1,i+1).value=v});summary.forEach((v,i)=>{sheet.getCell(1,summaryStart+i).value=v});
  for(let col=1;col<=daily.length;col++)sheet.getColumn(col).width=col===1?15:col===2?19:col===3?17:5;
  for(let col=0;col<o.gap;col++)sheet.getColumn(daily.length+col+1).width=3;
  [15,19,17,10,10,24].forEach((width,i)=>{sheet.getColumn(summaryStart+i).width=width});
  const subset=selected.slice(page*o.perSheet,(page+1)*o.perSheet);
  subset.forEach((employee,index)=>{const r=index+2;const statuses=byEmployee.get(employee.id);let present=0,leave=0;const identity=[employee.firstName,employee.lastName,employee.nationalId??''];identity.forEach((v,i)=>{sheet.getCell(r,i+1).value=v;sheet.getCell(r,summaryStart+i).value=v});for(let d=0;d<length;d++){const value=statuses?.get(d);if(value){sheet.getCell(r,d+4).value=value;if(value==='ح')present++;if(value==='د')leave++;}}sheet.getCell(r,summaryStart+3).value=present;sheet.getCell(r,summaryStart+4).value=leave;sheet.getCell(r,summaryStart+5).value=employee.bankAccount;});
  const end=summaryStart+summary.length-1;for(let r=1;r<=subset.length+1;r++){sheet.getRow(r).height=23;for(let c=1;c<=end;c++){if(c>daily.length&&c<summaryStart)continue;const cell=sheet.getCell(r,c);cell.font={name:'Arial',size:10,bold:r===1,color:{argb:r===1?'FFFFFFFF':'FF172638'}};cell.alignment={horizontal:'right',vertical:'middle',readingOrder:'rtl'};cell.border={top:{style:'thin',color:{argb:'FFB8C5D4'}},bottom:{style:'thin',color:{argb:'FFB8C5D4'}},left:{style:'thin',color:{argb:'FFB8C5D4'}},right:{style:'thin',color:{argb:'FFB8C5D4'}}};if(r===1)cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF315F99'}};if(r>1&&(c===3||c===summaryStart+2||c===summaryStart+5))cell.numFmt='@';}}
 }
 return new Uint8Array(await book.xlsx.writeBuffer());
}
