import React from 'react';
import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import {fa} from '../../i18n/fa';
const icon=(text:string)=>{const TabIcon=({color}:{color:ColorValue|null|undefined})=><Text style={{fontSize:19,color:color??'#64758A'}}>{text}</Text>;TabIcon.displayName='TabIcon';return TabIcon};
export default function Layout(){return <Tabs screenOptions={{headerShown:false,tabBarActiveTintColor:'#2365D8',tabBarStyle:{minHeight:66,paddingBottom:8,paddingTop:6},tabBarLabelStyle:{fontSize:11,fontFamily:'VazirmatnBold'}}}><Tabs.Screen name="index" options={{title:fa.tabs.overview,tabBarIcon:icon('▦')}}/><Tabs.Screen name="employees" options={{title:fa.tabs.people,tabBarIcon:icon('♙')}}/><Tabs.Screen name="attendance" options={{title:fa.tabs.attendance,tabBarIcon:icon('◷')}}/><Tabs.Screen name="reports" options={{title:fa.tabs.reports,tabBarIcon:icon('▤')}}/></Tabs>}
