import React, { useCallback, useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { dashboard, todayAttendance, type AttendanceRow } from '../../database/db';
import { localDate } from '../../features/attendance/calculations';
import { formatJalali, persianDigits } from '../../features/calendar/jalali';
import { fa, safeError, statusLabel } from '../../i18n/fa';
import { Button, colors, Heading, Page, styles } from '../../components/ui';

export default function Home() {
  const db = useSQLiteContext();
  const { width } = useWindowDimensions();
  const [data, setData] = useState<Awaited<ReturnType<typeof dashboard>>>({});
  const [recent, setRecent] = useState<AttendanceRow[]>([]);
  const [err, setErr] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([dashboard(db), todayAttendance(db)]).then(([d, r]) => {
      if (active) { setData(d); setRecent(r.slice(0, 4)); setErr(''); }
    }).catch(e => active && setErr(safeError(e)));
    return () => { active = false; };
  }, [db]));

  const cards = [
    [fa.dashboard.total, data.total ?? 0],
    [fa.dashboard.active, data.active ?? 0],
    [fa.dashboard.remote, data.remote ?? 0],
    [fa.dashboard.onSite, data.on_site ?? 0],
    [fa.dashboard.recorded, data.recorded ?? 0],
    [fa.dashboard.unrecorded, Math.max(0, (data.active ?? 0) - (data.recorded ?? 0))],
  ] as const;

  return <Page>
    <View style={styles.row}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green }} /><Text style={{ fontFamily: 'VazirmatnBold', fontSize: 12, color: colors.green }}>{fa.dashboard.online}</Text></View>
    <Heading title={fa.dashboard.greeting} subtitle={`${fa.dashboard.overview} · ${formatJalali(localDate(), true)}`} />
    {!!err && <Text style={styles.error}>{err}</Text>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{cards.map(([label, value]) => <View key={label} style={[styles.card, { flexGrow: 1, flexBasis: width >= 700 ? '22%' : '45%', gap: 8 }]}><Text style={styles.small}>{label}</Text><Text style={styles.metric}>{persianDigits(value)}</Text></View>)}</View>
    <Text style={styles.section}>{fa.dashboard.quick}</Text>
    <View style={{ gap: 8 }}><Button title={fa.dashboard.register} onPress={() => router.push('/employee/form')} /><Button secondary title={fa.dashboard.attendance} onPress={() => router.push('/attendance')} /><Button secondary title={fa.dashboard.export} onPress={() => router.push('/reports')} /></View>
    <Text style={styles.section}>{fa.dashboard.recent}</Text>
    {recent.length === 0 ? <Text style={styles.subtitle}>{fa.dashboard.empty}</Text> : recent.map(r => <View key={r.id} style={styles.card}><Text style={styles.label}>{r.firstName} {r.lastName}</Text><Text style={styles.subtitle}>{statusLabel(r.status)} · {r.employeeCode}</Text></View>)}
    <Text style={styles.small}>{fa.dashboard.privacy}</Text>
  </Page>;
}
