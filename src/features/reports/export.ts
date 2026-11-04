import * as XLSX from 'xlsx';
import {fa} from '../../i18n/fa';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type {DB} from '../../database/db';
import {attendanceRange} from '../../database/db';
import {attendanceWorkbook} from './workbook';
export async function exportAttendance(db:DB, from:string, to:string) {
  const rows=await attendanceRange(db,from,to);
  const book=attendanceWorkbook(rows,from,to);
  const base64=XLSX.write(book,{type:'base64',bookType:'xlsx'});
  if(!FileSystem.cacheDirectory)throw new Error('Local file storage is unavailable');
  const path=`${FileSystem.cacheDirectory}attendance-${from}-to-${to}.xlsx`;
  await FileSystem.writeAsStringAsync(path,base64,{encoding:FileSystem.EncodingType.Base64});
  if(!await Sharing.isAvailableAsync())throw new Error('Sharing is unavailable on this device');
  await Sharing.shareAsync(path,{mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',dialogTitle:fa.share.report,UTI:'org.openxmlformats.spreadsheetml.sheet'});
  return rows.length;
}
