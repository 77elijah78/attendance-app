import React from 'react';
import { Tabs } from 'expo-router';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { fa } from '../../i18n/fa';

type TabNames = {
  ios: SFSymbol;
  iosFocused: SFSymbol;
  android: AndroidSymbol;
  androidFocused: AndroidSymbol;
};
type TabIconProps = { color?: ColorValue | null; focused?: boolean; size?: number };

const icon = (names: TabNames) => {
  const TabIcon = ({ color, focused = false, size = 24 }: TabIconProps) => {
    const android = focused ? names.androidFocused : names.android;
    return <SymbolView
      name={{ ios: focused ? names.iosFocused : names.ios, android, web: android }}
      size={size}
      tintColor={color ?? '#64758A'}
      weight="semibold"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />;
  };
  TabIcon.displayName = 'TabIcon';
  return TabIcon;
};

const overviewIcon = icon({ ios: 'house', iosFocused: 'house.fill', android: 'home', androidFocused: 'home_filled' });
const peopleIcon = icon({ ios: 'person.2', iosFocused: 'person.2.fill', android: 'group', androidFocused: 'groups' });
const attendanceIcon = icon({ ios: 'calendar', iosFocused: 'calendar.badge.checkmark', android: 'calendar_month', androidFocused: 'calendar_check' });
const reportsIcon = icon({ ios: 'chart.bar', iosFocused: 'chart.bar.fill', android: 'bar_chart', androidFocused: 'bar_chart_4_bars' });

export default function Layout() {
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: '#2365D8', tabBarStyle: { minHeight: 66, paddingBottom: 8, paddingTop: 6 }, tabBarLabelStyle: { fontSize: 11, fontFamily: 'VazirmatnBold' } }}>
    <Tabs.Screen name="index" options={{ title: fa.tabs.overview, tabBarIcon: overviewIcon }} />
    <Tabs.Screen name="employees" options={{ title: fa.tabs.people, tabBarIcon: peopleIcon }} />
    <Tabs.Screen name="attendance" options={{ title: fa.tabs.attendance, tabBarIcon: attendanceIcon }} />
    <Tabs.Screen name="reports" options={{ title: fa.tabs.reports, tabBarIcon: reportsIcon }} />
  </Tabs>;
}
