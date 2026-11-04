import React,{useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {router} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {Button,Heading,Page,styles} from '../../components/ui';
import {applyBackup,createBackup,selectAndValidateBackup} from '../../features/backup/files';
import {localDate} from '../../features/attendance/calculations';
import {formatJalali,persianDigits} from '../../features/calendar/jalali';
import {fa,safeError} from '../../i18n/fa';
import type {Backup} from '../../features/backup/format';
export default function BackupScreen(){const db=useSQLiteContext();const [candidate,setCandidate]=useState<Backup|null>(null);const [busy,setBusy]=useState(false);
 const makeBackup=async()=>{setBusy(true);try{const summary=await createBackup(db);Alert.alert(fa.backup.prepared,`${persianDigits(summary.employees)} ${fa.backup.employees}، ${persianDigits(summary.attendance)} ${fa.backup.preparedHint}`)}catch(e){Alert.alert(fa.backup.notExported,safeError(e))}finally{setBusy(false)}};
 const choose=async()=>{setBusy(true);setCandidate(null);try{const result=await selectAndValidateBackup();if(result)setCandidate(result)}catch(e){Alert.alert(fa.backup.notAccepted,safeError(e))}finally{setBusy(false)}};
 const confirm=()=>{if(!candidate)return;Alert.alert(fa.backup.replaceTitle,fa.backup.replaceHint,[{text:fa.common.cancel,style:'cancel'},{text:fa.backup.replace,style:'destructive',onPress:async()=>{setBusy(true);try{await applyBackup(db,candidate);setCandidate(null);Alert.alert(fa.backup.complete,fa.backup.completeHint,[{text:fa.common.confirm,onPress:()=>router.replace('/')}])}catch(e){Alert.alert(fa.backup.failed,`${safeError(e)}\n\n${fa.backup.rollback}`)}finally{setBusy(false)}}}]);};
 return <Page><Heading title={fa.backup.title} subtitle={fa.backup.subtitle}/><View style={styles.card}><Text style={styles.section}>{fa.backup.create}</Text><Text style={styles.subtitle}>{fa.backup.createHint}</Text><Button title={busy?fa.backup.wait:fa.backup.create} disabled={busy} onPress={makeBackup}/></View><View style={styles.card}><Text style={styles.section}>{fa.backup.restore}</Text><Text style={styles.subtitle}>{fa.backup.restoreHint}</Text><Button secondary title={fa.backup.choose} disabled={busy} onPress={choose}/>{candidate&&<View style={{gap:10,marginTop:6}}><Text style={styles.label}>{fa.backup.validated}</Text><Text style={styles.subtitle}>{fa.backup.created}: {formatJalali(localDate(new Date(candidate.createdAt)),true)}{'\n'}{persianDigits(candidate.data.employees.length)} {fa.backup.employees} · {persianDigits(candidate.data.attendance.length)} {fa.backup.records} · {persianDigits(candidate.data.leaves.length)} {fa.backup.leaves}</Text><Button title={fa.backup.review} disabled={busy} onPress={confirm}/><Button secondary title={fa.backup.clear} disabled={busy} onPress={()=>setCandidate(null)}/></View>}</View><Text style={styles.small}>{fa.backup.warning}</Text></Page>
}
