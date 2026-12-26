import * as XLSX from 'xlsx';
import {fa} from '../../../i18n/fa';
import {persianDigits} from '../../calendar/jalali';

export type SheetPreview={name:string;headers:string[];rows:unknown[][];date1904:boolean;headerRow:number;firstDataRow:number};
const MAX_DATA_ROWS=500;
const MAX_COLUMNS=100;

export function readWorkbook(base64:string):XLSX.WorkBook {
 // Do not truncate with sheetRows: the header can be below title/blank rows.
 // The selected range is checked before rows are converted for preview.
 const workbook=XLSX.read(base64,{type:'base64',cellFormula:false});
 if(!workbook.SheetNames.length)throw new Error('Workbook has no worksheets.');
 return workbook;
}

/**
 * Read a worksheet using an absolute, 1-based Excel header row number.
 * The default is absolute Excel row 1; callers can select a later header row.
 */
export function readSheet(workbook:XLSX.WorkBook,name:string,headerRow?:number):SheetPreview {
 const sheet=workbook.Sheets[name];if(!sheet)throw new Error('Worksheet not found.');
 if(!sheet['!ref'])throw new Error('The worksheet needs a header row and at least one data row.');
 const truncated=(sheet as XLSX.WorkSheet & {'!fullref'?:string})['!fullref'];
 if(truncated&&truncated!==sheet['!ref'])throw new Error('The worksheet is truncated; open the complete workbook and try again.');
 const range=XLSX.utils.decode_range(sheet['!ref']);
 const selectedHeaderRow=headerRow??1;
 if(!Number.isSafeInteger(selectedHeaderRow)||selectedHeaderRow<1)throw new Error('Header row must be a positive whole number.');
 if(range.e.c-range.s.c+1>MAX_COLUMNS)throw new Error('For safety, worksheets are limited to 500 data rows and 100 columns per import.');
 const headerIndex=selectedHeaderRow-1;
 if(headerIndex>range.e.r)throw new Error('The selected header row is outside the worksheet.');
 const subsequentRows=range.e.r-headerIndex;
 if(subsequentRows>MAX_DATA_ROWS)throw new Error('For safety, worksheets are limited to 500 data rows and 100 columns per import.');
 if(subsequentRows<1)throw new Error('The worksheet needs a header row and at least one data row.');
 // Start at the requested absolute row, rather than at !ref.s.r. This also
 // retains blank rows between the header and the first employee row.
 const selectedRange={s:{r:headerIndex,c:range.s.c},e:{r:range.e.r,c:range.e.c}};
 const data=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:'',raw:true,blankrows:true,range:selectedRange});
 const headerCells=data[0]??[];
 if(!headerCells.some(value=>String(value??'').trim()))throw new Error('The selected header row is empty.');
 const headers=headerCells.map((value,index)=>String(value??'').trim()||`${fa.excel.column} ${persianDigits(range.s.c+index+1)}`);
 const rows=data.slice(1);
 const date1904=Boolean(workbook.Workbook?.WBProps?.date1904);
 return {name,headers,rows,date1904,headerRow:selectedHeaderRow,firstDataRow:selectedHeaderRow+1};
}
