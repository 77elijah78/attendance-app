import * as XLSX from 'xlsx';
import {fa} from '../../../i18n/fa';
import {persianDigits} from '../../calendar/jalali';
export type SheetPreview={name:string;headers:string[];rows:unknown[][];date1904:boolean;firstDataRow:number};
export function readWorkbook(base64:string):XLSX.WorkBook {
 const workbook=XLSX.read(base64,{type:'base64',cellFormula:false,sheetRows:502});
 if(!workbook.SheetNames.length)throw new Error('Workbook has no worksheets.');
 return workbook;
}
export function readSheet(workbook:XLSX.WorkBook,name:string):SheetPreview {
 const sheet=workbook.Sheets[name];if(!sheet)throw new Error('Worksheet not found.');
 const full=(sheet as XLSX.WorkSheet & {'!fullref'?:string})['!fullref']??sheet['!ref'];
 if(full){const range=XLSX.utils.decode_range(full);if(range.e.r>500||range.e.c>100)throw new Error('For safety, worksheets are limited to 500 data rows and 100 columns per import.');}
 const data=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:'',raw:true,blankrows:true});
 if(data.length<2)throw new Error('The worksheet needs a header row and at least one data row.');
 const headers=data[0].map((v,i)=>String(v??'').trim()||`${fa.excel.column} ${persianDigits(i+1)}`);
 const date1904=Boolean(workbook.Workbook?.WBProps?.date1904);
 return {name,headers,rows:data.slice(1),date1904,firstDataRow:(sheet['!ref']?XLSX.utils.decode_range(sheet['!ref']).s.r:0)+2};
}
