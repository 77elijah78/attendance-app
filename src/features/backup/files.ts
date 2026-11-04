import * as Crypto from 'expo-crypto';
import {fa} from '../../i18n/fa';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type { DB } from '../../database/db';
import { localDate } from '../attendance/calculations';
import { parseBackup, sealBackup, type Backup } from './format';
import { snapshotDatabase, restoreDatabase } from './database';

const MAX_BACKUP_BYTES=30*1024*1024;
const hash=(value:string)=>Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,value);
function utf8Bytes(text:string):number {
  let bytes=0;
  for(const char of text){const code=char.codePointAt(0)!;bytes+=code<=0x7f?1:code<=0x7ff?2:code<=0xffff?3:4;}
  return bytes;
}
export async function createBackup(db:DB):Promise<{employees:number;attendance:number}> {
  const data=await snapshotDatabase(db);
  const backup=await sealBackup(data,hash);
  const content=JSON.stringify(backup);
  // Limit applies to bytes, not JS characters. It also protects restore from oversized allocations.
  const size=utf8Bytes(content);
  if(size>MAX_BACKUP_BYTES)throw new Error('Backup exceeds the 30 MB limit in this version.');
  if(!FileSystem.cacheDirectory)throw new Error('Local file storage is unavailable.');
  const uri=`${FileSystem.cacheDirectory}attendance-backup-${localDate()}-${Date.now()}.json`;
  await FileSystem.writeAsStringAsync(uri,content,{encoding:FileSystem.EncodingType.UTF8});
  if(!await Sharing.isAvailableAsync())throw new Error('Sharing is unavailable. The backup was not exported.');
  await Sharing.shareAsync(uri,{mimeType:'application/json',dialogTitle:fa.share.backup});
  return {employees:data.employees.length,attendance:data.attendance.length};
}
export async function selectAndValidateBackup():Promise<Backup|null> {
  const selected=await DocumentPicker.getDocumentAsync({type:['application/json','text/plain','application/octet-stream'],copyToCacheDirectory:true,multiple:false});
  if(selected.canceled)return null;
  const asset=selected.assets[0];
  if(!asset)throw new Error('No file was selected.');
  if(asset.size!==undefined&&asset.size>MAX_BACKUP_BYTES)throw new Error('This backup exceeds the 30 MB limit.');
  const info=await FileSystem.getInfoAsync(asset.uri);
  if(!info.exists)throw new Error('The selected file cannot be read.');
  if(info.size===undefined && asset.size===undefined)throw new Error('The selected file size is unavailable; choose a local file.');
  if(info.size!==undefined&&info.size>MAX_BACKUP_BYTES)throw new Error('This backup exceeds the 30 MB limit.');
  const content=await FileSystem.readAsStringAsync(asset.uri,{encoding:FileSystem.EncodingType.UTF8});
  if(utf8Bytes(content)>MAX_BACKUP_BYTES)throw new Error('This backup exceeds the 30 MB limit.');
  return parseBackup(content,hash);
}
export async function applyBackup(db:DB,backup:Backup):Promise<void>{await restoreDatabase(db,backup.data);}
