import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

// SDK 58: the first tab is set here instead of on <Tabs>.
export const unstable_settings = { initialRouteName: 'index' };

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
        tabBarInactiveTintColor:
          colorScheme === 'dark' ? '#B0B0B0' : '#666666',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="house.fill" color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="driver"
        options={{
          title: 'Drive',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="car-pickup" color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="payouts"
        options={{
          title: 'Payouts',
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons
              name="cash-multiple"
              size={26}
              color={color as string}
            />
          ),
        }}
      />      
      <Tabs.Screen
        name="driver_account"
        options={{
          title: 'Account',
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons
              name="account-outline"
              size={26}
              color={color as string}
            />
          ),
        }}
      />
    </Tabs>
  );
}
