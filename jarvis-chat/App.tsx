import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import DashboardScreen from './src/screens/DashboardScreen';
import ChatScreen from './src/screens/ChatScreen';
import SpendingScreen from './src/screens/SpendingScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import VoiceScreen from './src/screens/VoiceScreen';
import FacilityScreen from './src/screens/FacilityScreen';

const gruvbox = {
  bg0_h: '#1d2021',
  bg0_s: '#32302f',
  bg1: '#3c3836',
  bg2: '#504945',
  fg: '#ebdbb2',
  fg4: '#a89984',
  aqua: '#8ec07c',
  orange: '#fe8019',
  yellow: '#fabd2f',
};

const Tab = createBottomTabNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <NavigationContainer
        theme={{
          dark: true,
          colors: {
            primary: gruvbox.aqua,
            background: gruvbox.bg0_h,
            card: gruvbox.bg0_s,
            text: gruvbox.fg,
            border: gruvbox.bg2,
            notification: gruvbox.orange,
          },
          fonts: {
            regular: { fontFamily: 'System', fontWeight: '400' },
            medium: { fontFamily: 'System', fontWeight: '500' },
            bold: { fontFamily: 'System', fontWeight: '700' },
            heavy: { fontFamily: 'System', fontWeight: '800' },
          },
        }}
      >
        <Tab.Navigator
          screenOptions={({ route }) => ({
            tabBarIcon: ({ color, size }) => {
              let iconName: keyof typeof Ionicons.glyphMap = 'ellipse';
              if (route.name === 'Dashboard') iconName = 'grid';
              else if (route.name === 'Jarvis') iconName = 'chatbubble-ellipses';
              else if (route.name === 'Voice') iconName = 'mic';
              else if (route.name === 'Facility') iconName = 'business';
              else if (route.name === 'Spending') iconName = 'wallet';
              else if (route.name === 'Settings') iconName = 'settings-sharp';
              return <Ionicons name={iconName} size={size} color={color} />;
            },
            tabBarActiveTintColor: gruvbox.aqua,
            tabBarInactiveTintColor: gruvbox.fg4,
            tabBarStyle: {
              backgroundColor: gruvbox.bg0_s,
              borderTopColor: gruvbox.bg2,
              borderTopWidth: 1,
              paddingBottom: 4,
            },
            headerStyle: {
              backgroundColor: gruvbox.bg0_s,
              borderBottomColor: gruvbox.bg2,
              borderBottomWidth: 1,
            },
            headerTintColor: gruvbox.fg,
            headerTitleStyle: { fontWeight: '700' },
          })}
        >
          <Tab.Screen name="Dashboard" component={DashboardScreen} />
          <Tab.Screen
            name="Jarvis"
            component={ChatScreen}
            options={{ headerShown: false }}
          />
          <Tab.Screen
            name="Voice"
            component={VoiceScreen}
            options={{ headerShown: false }}
          />
          <Tab.Screen
            name="Facility"
            component={FacilityScreen}
            options={{ headerShown: false }}
          />
          <Tab.Screen name="Spending" component={SpendingScreen} />
          <Tab.Screen name="Settings" component={SettingsScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
