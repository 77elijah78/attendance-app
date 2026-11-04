import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import {readWorkbook} from './reader';
export async function pickEmployeeWorkbook(){
 const result=await DocumentPicker.getDocumentAsync({type:['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','application/octet-stream'],copyToCacheDirectory:true,multiple:false});
 if(result.canceled)return null;const file=result.assets[0];if(!file||!/\.(xlsx|xls)$/i.test(file.name))throw new Error('Select an .xlsx or .xls workbook.');
 const info=await FileSystem.getInfoAsync(file.uri);if(!info.exists)throw new Error('File cannot be read.');const size=info.size??file.size;if(size===undefined||size>5*1024*1024)throw new Error('Choose a local workbook under 5 MB.');
 const base64=await FileSystem.readAsStringAsync(file.uri,{encoding:FileSystem.EncodingType.Base64});return {name:file.name,workbook:readWorkbook(base64)};
}
