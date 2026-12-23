import { Ionicons } from '@expo/vector-icons';
import { AppHeader, colors } from '@laster/common/ui';
import { Tabs } from 'expo-router';

import { AccountIcon } from '@/components/AccountIcon';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        header: ({ options }) => (
          <AppHeader
            app="customer"
            title={typeof options.headerTitle === 'string' ? options.headerTitle : (options.title ?? '')}
            account={<AccountIcon />}
          />
        ),
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: 'Need a haul?',
          tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="hauls"
        options={{
          title: 'My hauls',
          tabBarIcon: ({ color, size }) => <Ionicons name="cube" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
