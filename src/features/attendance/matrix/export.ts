import * as XLSX from 'xlsx';
import {fa} from '../../../i18n/fa';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type {DB} from '../../../database/db';
import {getMatrixPage,type MatrixRow} from './queries';
import {waitForMatrixWrites} from './repository';
import {weeklyWorkbook} from './workbook';
export async function exportWeek(db:DB,dates:string[],search:string,department:string,onProgress:(count:number)=>void){
 await waitForMatrixWrites();const rows:MatrixRow[]=[];const pageSize=250;
 await db.withExclusiveTransactionAsync(async tx=>{
  while(true){const page=await getMatrixPage(tx,dates[0],dates[6],search,department,rows.length,pageSize);rows.push(...page);onProgress(rows.length);if(rows.length>10000)throw new Error('This export is limited to 10,000 employees.');if(page.length<pageSize)break;}
 });
 const workbook=weeklyWorkbook(rows,dates);const data=XLSX.write(workbook,{type:'base64',bookType:'xlsx'});
 if(!FileSystem.cacheDirectory)throw new Error('Local storage is unavailable.');const uri=`${FileSystem.cacheDirectory}attendance-week-${dates[0]}.xlsx`;
 await FileSystem.writeAsStringAsync(uri,data,{encoding:FileSystem.EncodingType.Base64});if(!await Sharing.isAvailableAsync())throw new Error('Sharing is unavailable.');
 await Sharing.shareAsync(uri,{mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',dialogTitle:fa.share.week});return rows.length;
}
