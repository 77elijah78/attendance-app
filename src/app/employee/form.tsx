import React, { useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Controller, useForm } from 'react-hook-form';
import { parseEmployeeInput, type EmployeeInput } from '../../features/employees/schema';
import { getEmployee, nextCode, saveEmployee } from '../../database/db';
import { Button, Field, Heading, Page, styles } from '../../components/ui';
import { JalaliDateField } from '../../features/calendar/JalaliDateField';
import { fa, safeError } from '../../i18n/fa';

export default function Form() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const db = useSQLiteContext();
  const [busy, setBusy] = useState(false);
  const [existingCode, setExistingCode] = useState<string>();
  const { control, handleSubmit, reset, setError, formState: { errors } } = useForm<EmployeeInput>({
    defaultValues: { employeeCode: '', firstName: '', lastName: '', fatherName: '', nationalId: '', companyCode: '', bankAccount: '', phoneNumber: '', department: '', jobTitle: '', hireDate: '', notes: '', isActive: true },
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (id) {
          const employee = await getEmployee(db, id);
          if (!employee) throw new Error('Employee not found');
          if (active) {
            setExistingCode(employee.employeeCode);
            reset(employee);
          }
        } else {
          const code = await nextCode(db);
          if (active) {
            setExistingCode(undefined);
            reset({ employeeCode: code, firstName: '', lastName: '', fatherName: '', nationalId: '', companyCode: '', bankAccount: '', phoneNumber: '', department: '', jobTitle: '', hireDate: '', notes: '', isActive: true });
          }
        }
      } catch (e) {
        Alert.alert(fa.employee.loadError, safeError(e));
      }
    })();
    return () => { active = false; };
  }, [db, id, reset]);

  const submit = handleSubmit(async values => {
    const result = parseEmployeeInput(values, existingCode);
    if (!result.success) {
      result.error.issues.forEach(issue => setError(issue.path[0] as keyof EmployeeInput, { message: issue.message }));
      return;
    }
    setBusy(true);
    try {
      await saveEmployee(db, result.data, id);
      router.back();
    } catch (e) {
      Alert.alert(fa.employee.saveError, e instanceof Error && e.message.includes('nationalId') ? fa.employee.nationalDuplicate : e instanceof Error && e.message.includes('UNIQUE') ? fa.employee.codeExists : safeError(e));
    } finally {
      setBusy(false);
    }
  });

  const fields: { name: Exclude<keyof EmployeeInput, 'isActive'>; label: string; placeholder?: string; keyboardType?: 'phone-pad' | 'number-pad' }[] = [
    { name: 'employeeCode', label: fa.employee.code, keyboardType: 'number-pad' },
    { name: 'firstName', label: fa.employee.first },
    { name: 'lastName', label: fa.employee.last },
    { name: 'fatherName', label: fa.employee.father },
    { name: 'nationalId', label: fa.employee.national },
    { name: 'companyCode', label: fa.employee.company },
    { name: 'bankAccount', label: fa.employee.bank },
    { name: 'phoneNumber', label: fa.employee.phone, keyboardType: 'phone-pad' },
    { name: 'department', label: fa.employee.department },
    { name: 'jobTitle', label: fa.employee.job },
    { name: 'hireDate', label: fa.employee.hireDate },
    { name: 'notes', label: fa.employee.notes },
  ];

  return <Page>
    <Heading title={id ? fa.employee.edit : fa.employee.new} subtitle={fa.employee.hint} />
    {fields.map(field => <Controller key={field.name} control={control} name={field.name} render={({ field: { onChange, onBlur, value } }) => field.name === 'hireDate'
      ? <JalaliDateField label={field.label} value={value} onChange={onChange} error={errors[field.name]?.message} />
      : <Field label={field.label} placeholder={field.placeholder} keyboardType={field.keyboardType} onBlur={onBlur} value={value} onChangeText={onChange} error={errors[field.name]?.message} />
    } />)}
    <Controller control={control} name="isActive" render={({ field: { value, onChange } }) => <View style={[styles.row, { justifyContent: 'space-between' }]}>
      <Text style={styles.label}>{fa.employee.active}</Text>
      <Switch accessibilityLabel={fa.employee.active} value={value} onValueChange={onChange} />
    </View>} />
    <Button title={busy ? fa.employee.saving : fa.employee.save} disabled={busy} onPress={submit} />
  </Page>;
}
