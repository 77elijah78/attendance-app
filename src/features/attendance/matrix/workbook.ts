import * as XLSX from 'xlsx';
import type {MatrixRow} from './queries';
import {displayStatus} from './model';
import {formatJalali} from '../../calendar/jalali';
import {statusLabel} from '../../../i18n/fa';
/** Generic weekly worksheet; this is not a custom-template exporter. */
export function weeklyWorkbook(rows:MatrixRow[],dates:string[]):XLSX.WorkBook {
 const values=[['Weekly attendance'],[`${dates[0]} – ${dates[6]}`],['تاریخ شمسی','','',...dates.map(date=>formatJalali(date))],['Employee code','Employee name','Department',...dates],...rows.map(({employee,days})=>[employee.employeeCode,`${employee.firstName} ${employee.lastName}`,employee.department,...dates.map(date=>{const record=days[date];if(!record)return '';const symbol=displayStatus(record);return symbol==='•'?statusLabel(record.status):symbol})])];
 const sheet=XLSX.utils.aoa_to_sheet(values);sheet['!cols']=[{wch:18},{wch:28},{wch:22},...dates.map(()=>({wch:15}))];
 const workbook=XLSX.utils.book_new();
 // SheetJS writes this workbook view as rightToLeft="1" on every worksheet.
 workbook.Workbook={...(workbook.Workbook??{}),Views:[{...(workbook.Workbook?.Views?.[0]??{}),RTL:true}]};
 XLSX.utils.book_append_sheet(workbook,sheet,'Weekly attendance');return workbook;
}
