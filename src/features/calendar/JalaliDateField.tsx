import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {styles} from '../../components/ui';
import {formatJalali} from './jalali';
import {JalaliDatePicker} from './JalaliDatePicker';
import {localDate} from '../attendance/calculations';
import {fa} from '../../i18n/fa';
export function JalaliDateField({label,value,onChange,error,minDate}:{label:string;value:string;onChange:(iso:string)=>void;error?:string;minDate?:string}){
 const [visible,setVisible]=useState(false);let shown:string;let safeValue=value;try{shown=formatJalali(value,true)}catch{shown=value?fa.calendar.invalid:fa.common.selectDate;safeValue=localDate()}
 return <View style={{gap:6}}><Text style={styles.label}>{label}</Text><Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${shown}`} onPress={()=>setVisible(true)} style={[styles.input,{justifyContent:'center'}]}><Text style={{fontFamily:'Vazirmatn',fontSize:16,color:'#162438',textAlign:'right'}}>{shown}</Text></Pressable>{error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}<JalaliDatePicker visible={visible} value={safeValue} onChange={onChange} onClose={()=>setVisible(false)} minDate={minDate}/></View>;
}
