import React,{useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {useSQLiteContext} from 'expo-sqlite';
import {router} from 'expo-router';
import {localDate} from '../../features/attendance/calculations';
import {fromJalali,persianDigits,toJalali} from '../../features/calendar/jalali';
import {JalaliDateField} from '../../features/calendar/JalaliDateField';
import {MonthlyReport} from '../../features/reports/monthly/MonthlyReport';
import {exportAttendance} from '../../features/reports/export';
import {fa,safeError} from '../../i18n/fa';
import {Button,Heading,Page,styles} from '../../components/ui';
export default function Reports(){const db=useSQLiteContext();const today=localDate();const j=toJalali(today);const [from,setFrom]=useState(fromJalali(j.jy,j.jm,1));const [to,setTo]=useState(today);const [busy,setBusy]=useState(false);const exportFile=async()=>{if(from>to){Alert.alert(fa.common.error,fa.reports.invalid);return}setBusy(true);try{const count=await exportAttendance(db,from,to);Alert.alert(fa.reports.prepared,`${persianDigits(count)} ${fa.reports.preparedMessage}`)}catch(e){Alert.alert(fa.reports.failed,safeError(e))}finally{setBusy(false)}};
return <Page><Heading title={fa.reports.title} subtitle={fa.reports.subtitle}/><MonthlyReport/><View style={styles.card}><Text style={styles.section}>{fa.reports.attendance}</Text><Text style={styles.subtitle}>{fa.reports.hint}</Text><JalaliDateField label={fa.reports.from} value={from} onChange={setFrom}/><JalaliDateField label={fa.reports.to} value={to} onChange={setTo}/><Button disabled={busy} title={busy?fa.reports.preparing:fa.reports.export} onPress={exportFile}/></View><View style={styles.card}><Text style={styles.section}>{fa.reports.data}</Text><Text style={styles.subtitle}>{fa.reports.dataHint}</Text><Button secondary title={fa.reports.backup} onPress={()=>router.push('/data/backup')}/></View><View style={styles.card}><Text style={styles.section}>{fa.reports.schedule}</Text><Text style={styles.subtitle}>{fa.reports.scheduleHint}</Text><Button secondary title={fa.reports.editSchedule} onPress={()=>router.push('/settings/schedule')}/></View><Text style={styles.small}>{fa.reports.privacy}</Text></Page>}
