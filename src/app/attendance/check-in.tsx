import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { attendanceForDate, listEmployees, setAttendanceLocation, type AttendanceRow } from '../../database/db';
import type { AttendanceStatus } from '../../features/attendance/model';
import { localDate } from '../../features/attendance/calculations';
import { earliestAttendanceDate, isAttendanceDateAllowed } from '../../features/attendance/dateRules';
import { lockedEmployeeIdsForDate } from '../../features/attendance/locks';
import { formatJalali } from '../../features/calendar/jalali';
import { JalaliDateField } from '../../features/calendar/JalaliDateField';
import { fa, safeError, statusLabel } from '../../i18n/fa';
import type { Employee } from '../../features/employees/schema';
import { Button, Field, Heading, styles } from '../../components/ui';

const locationButton = (active: boolean) => ({
  minHeight: 44,
  paddingHorizontal: 12,
  paddingVertical: 8,
  borderRadius: 9,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  backgroundColor: active ? '#2365D8' : '#EAF1FD',
});

export default function DailyAttendance() {
  const db = useSQLiteContext();
  const [people, setPeople] = useState<Employee[]>([]);
  const [records, setRecords] = useState<AttendanceRow[]>([]);
  const [lockedIds, setLockedIds] = useState<Set<string>>(new Set());
  const [date, setDate] = useState(localDate());
  const [search, setSearch] = useState('');
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const today = localDate();
  const earliest = earliestAttendanceDate(today);
  const dateAllowed = isAttendanceDateAllowed(date, today);

  const refresh = useCallback(async () => {
    const [p, dayRecords, locked] = await Promise.all([
      listEmployees(db, search, 50),
      attendanceForDate(db, date),
      lockedEmployeeIdsForDate(db, date),
    ]);
    setPeople(p);
    setRecords(dayRecords);
    setLockedIds(locked);
    setMore(p.length === 50);
  }, [db, search, date]);

  useFocusEffect(useCallback(() => {
    refresh().catch(e => setErr(safeError(e)));
  }, [refresh]));

  const changeDate = (value: string) => {
    if (!isAttendanceDateAllowed(value, today)) {
      setErr(fa.daily.dateError);
      return;
    }
    setDate(value);
    setErr('');
  };

  const action = async (employeeId: string, status: AttendanceStatus | null) => {
    if (busy) return;
    if (!dateAllowed) {
      setErr(fa.daily.dateError);
      return;
    }
    if (lockedIds.has(employeeId)) {
      Alert.alert(fa.daily.lockedTitle, fa.daily.lockedDetail);
      return;
    }
    setBusy(true);
    try {
      await setAttendanceLocation(db, employeeId, date, status);
      await refresh();
      setErr('');
    } catch (e) {
      Alert.alert(fa.daily.notSaved, safeError(e));
    } finally {
      setBusy(false);
    }
  };

  const load = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const p = await listEmployees(db, search, 50, people.length);
      setPeople(old => [...old, ...p]);
      setMore(p.length === 50);
    } catch (e) {
      setErr(safeError(e));
    } finally {
      setBusy(false);
    }
  };

  return <SafeAreaView style={styles.page}>
    <FlatList
      data={people}
      keyExtractor={x => x.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { alignSelf: 'center', width: '100%', maxWidth: 900 }]}
      ListHeaderComponent={<View style={{ gap: 12 }}>
        <Heading title={fa.daily.title} subtitle={formatJalali(date, true)} />
        <JalaliDateField label={fa.daily.date} value={date} onChange={changeDate} minDate={earliest} />
        <Text style={styles.small}>{fa.daily.hint}</Text>
        <Text style={styles.small}>{fa.daily.dateHint}</Text>
        {!!err && <Text style={styles.error}>{err}</Text>}
        <Text style={styles.section}>{fa.daily.people}</Text>
        <Field label={fa.daily.search} placeholder={fa.people.placeholder} value={search} onChangeText={setSearch} />
      </View>}
      renderItem={({ item }) => {
        const record = records.find(r => r.employeeId === item.id);
        const locked = lockedIds.has(item.id);
        const disabled = busy || locked || !dateAllowed;
        return <View style={[styles.card, { marginBottom: 10 }]}>
          <Text style={styles.label}>{item.firstName} {item.lastName}</Text>
          <Text style={styles.subtitle}>{item.employeeCode} · {record ? statusLabel(record.status) : item.isActive ? fa.daily.noRecord : fa.people.inactive}{locked ? ` · ${fa.daily.locked}` : ''}</Text>
          {item.isActive && <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: record?.status === 'remote', disabled }} disabled={disabled} onPress={() => action(item.id, 'remote')} style={[locationButton(record?.status === 'remote'), { flex: 1, opacity: disabled ? 0.55 : 1 }]}>
                <Text style={{ color: record?.status === 'remote' ? 'white' : '#2365D8', fontFamily: 'VazirmatnBold' }}>{fa.statuses.remote}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: record?.status === 'on_site', disabled }} disabled={disabled} onPress={() => action(item.id, 'on_site')} style={[locationButton(record?.status === 'on_site'), { flex: 1, opacity: disabled ? 0.55 : 1 }]}>
                <Text style={{ color: record?.status === 'on_site' ? 'white' : '#2365D8', fontFamily: 'VazirmatnBold' }}>{fa.statuses.on_site}</Text>
              </Pressable>
            </View>
            {record && <Button secondary disabled={disabled} title={fa.daily.clear} onPress={() => action(item.id, null)} />}
          </View>}
        </View>;
      }}
      ListEmptyComponent={<Text style={styles.subtitle}>{fa.people.empty}</Text>}
      ListFooterComponent={more ? <Button secondary title={busy ? fa.people.loading : fa.common.loadMore} disabled={busy} onPress={load} /> : undefined}
    />
  </SafeAreaView>;
}
