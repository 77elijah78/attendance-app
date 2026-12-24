import React from 'react';
import {ActivityIndicator,View} from 'react-native';
import { LocaleProvider, Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { SQLiteProvider } from 'expo-sqlite';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { migrate } from '../database/db';
import {fa} from '../i18n/fa';
export default function RootLayout() {
  const [loaded,error]=useFonts({Vazirmatn:require('../../assets/fonts/Vazirmatn-Regular.ttf'),VazirmatnBold:require('../../assets/fonts/Vazirmatn-Bold.ttf')});
  if(!loaded&&!error)return <View style={{flex:1,justifyContent:'center'}}><ActivityIndicator color="#2365D8"/></View>;
  return <SafeAreaProvider style={{flex:1}}><LocaleProvider direction="rtl"><SQLiteProvider databaseName="attendance.db" onInit={migrate}><Stack screenOptions={{headerShadowVisible:false,headerTitleStyle:{fontFamily:'VazirmatnBold'},headerTintColor:'#162438'}}><Stack.Screen name="(tabs)" options={{headerShown:false}}/><Stack.Screen name="import/employees" options={{title:fa.nav.importEmployees}}/><Stack.Screen name="attendance/check-in" options={{title:fa.nav.daily}}/><Stack.Screen name="settings/schedule" options={{title:fa.nav.schedule}}/><Stack.Screen name="data/backup" options={{title:fa.nav.backup}}/><Stack.Screen name="employee/form" options={{title:fa.nav.employee}}/><Stack.Screen name="employee/[id]" options={{title:fa.nav.profile}}/></Stack></SQLiteProvider></LocaleProvider></SafeAreaProvider>;
}
