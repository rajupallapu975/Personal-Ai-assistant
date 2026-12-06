import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { gruvbox } from './src/theme';
import HomeScreen from './src/screens/HomeScreen';
import ChatScreen from './src/screens/ChatScreen';
import VoiceScreen from './src/screens/VoiceScreen';
import TasksScreen from './src/screens/TasksScreen';
import SettingsScreen from './src/screens/SettingsScreen';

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
              let iconName = 'ellipse';
              if (route.name === 'Home') iconName = 'home';
              else if (route.name === 'Chat') iconName = 'chatbubble-ellipses';
              else if (route.name === 'Voice') iconName = 'mic';
              else if (route.name === 'Tasks') iconName = 'checkbox';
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
          <Tab.Screen name="Home" component={HomeScreen} />
          <Tab.Screen
            name="Chat"
            component={ChatScreen}
            options={{ headerShown: false }}
          />
          <Tab.Screen
            name="Voice"
            component={VoiceScreen}
            options={{ headerShown: false }}
          />
          <Tab.Screen name="Tasks" component={TasksScreen} />
          <Tab.Screen name="Settings" component={SettingsScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
