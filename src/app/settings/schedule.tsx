import React,{useEffect,useState} from 'react';
import {Alert,Pressable,Text,View} from 'react-native';
import {router} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {Controller,useForm} from 'react-hook-form';
import {Button,Field,Heading,Page,styles} from '../../components/ui';
import {getSchedule,saveSchedule} from '../../features/settings/repository';
import {initialSchedule,scheduleSchema,type ScheduleSetting} from '../../features/settings/schedule';
import {fa,safeError} from '../../i18n/fa';
import {latinDigits,persianDigits,weekdayNames} from '../../features/calendar/jalali';

type Form={start:string;end:string;requiredMinutes:string;graceMinutes:string;breakMinutes:string;workingDays:number[]};
const weekdays=weekdayNames;
function toForm(s:ScheduleSetting):Form{return {...s,requiredMinutes:String(s.requiredMinutes),graceMinutes:String(s.graceMinutes),breakMinutes:String(s.breakMinutes)}}
export default function ScheduleScreen(){
  const db=useSQLiteContext();const [busy,setBusy]=useState(false);const [loaded,setLoaded]=useState(false);
  const {control,handleSubmit,reset,setError,formState:{errors}}=useForm<Form>({defaultValues:toForm(initialSchedule)});
  useEffect(()=>{let active=true;getSchedule(db).then(value=>{if(active){reset(toForm(value));setLoaded(true)}}).catch(e=>Alert.alert(fa.schedule.loadError,safeError(e)));return()=>{active=false}},[db,reset]);
  const save=handleSubmit(async values=>{
    const fields=['requiredMinutes','graceMinutes','breakMinutes'] as const;
    let valid=true;for(const field of fields)if(!/^\d{1,4}$/.test(values[field])){setError(field,{message:fa.schedule.integer});valid=false;}
    if(!valid)return;
    const result=scheduleSchema.safeParse({...values,requiredMinutes:Number(values.requiredMinutes),graceMinutes:Number(values.graceMinutes),breakMinutes:Number(values.breakMinutes)});
    if(!result.success){for(const issue of result.error.issues)setError(issue.path[0] as keyof Form,{message:fa.schedule.invalid});return;}
    setBusy(true);try{await saveSchedule(db,result.data);Alert.alert(fa.schedule.saved,fa.schedule.savedInfo,[{text:fa.common.confirm,onPress:()=>router.back()}])}catch(e){Alert.alert(fa.schedule.saveError,safeError(e))}finally{setBusy(false)}
  });
  const fields:{name:Exclude<keyof Form,'workingDays'>;label:string;placeholder?:string;keyboardType?:'number-pad'}[]=[{name:'start',label:fa.schedule.start,placeholder:'09:00'},{name:'end',label:fa.schedule.end,placeholder:'17:00'},{name:'requiredMinutes',label:fa.schedule.required,keyboardType:'number-pad'},{name:'breakMinutes',label:fa.schedule.break,keyboardType:'number-pad'},{name:'graceMinutes',label:fa.schedule.grace,keyboardType:'number-pad'}];
  return <Page><Heading title={fa.schedule.title} subtitle={fa.schedule.subtitle}/>
    <Text style={styles.subtitle}>{fa.schedule.hint}</Text>
    {fields.map(f=><Controller key={f.name} control={control} name={f.name} render={({field:{onChange,onBlur,value}})=><Field label={f.label} placeholder={f.placeholder} keyboardType={f.keyboardType} onBlur={onBlur} value={persianDigits(value)} onChangeText={text=>onChange(latinDigits(text))} error={errors[f.name]?.message}/>}/>)}
    <Controller control={control} name="workingDays" render={({field:{value,onChange}})=><View style={{gap:8}}><Text style={styles.label}>{fa.schedule.days}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{weekdays.map((day,i)=>{const selected=value.includes(i);return <Pressable key={day} accessibilityRole="checkbox" accessibilityState={{checked:selected}} accessibilityLabel={day} onPress={()=>onChange(selected?value.filter(v=>v!==i):[...value,i].sort())} style={{padding:10,minWidth:46,minHeight:48,borderRadius:10,backgroundColor:selected?'#2365D8':'#EAF1FD',alignItems:'center',justifyContent:'center'}}><Text style={{fontWeight:'700',color:selected?'white':'#2365D8'}}>{day}</Text></Pressable>})}</View>{errors.workingDays?.message&&<Text style={styles.error}>{errors.workingDays.message}</Text>}</View>}/>
    <Text style={styles.small}>{fa.schedule.info}</Text>
    <Button title={busy?fa.schedule.saving:fa.schedule.save} disabled={busy||!loaded} onPress={save}/>
  </Page>;
}
