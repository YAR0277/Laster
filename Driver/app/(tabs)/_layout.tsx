import { Ionicons } from '@expo/vector-icons';
import { AppHeader, colors } from '@laster/common/ui';
import { Tabs } from 'expo-router';

import { AccountIcon } from '@/components/AccountIcon';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        header: ({ options }) => <AppHeader app="driver" title={options.title ?? ''} account={<AccountIcon />} />,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Offers', tabBarIcon: ({ color, size }) => <Ionicons name="navigate" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="earnings"
        options={{ title: 'Earnings', tabBarIcon: ({ color, size }) => <Ionicons name="wallet" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: 'Account', tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" color={color as string} size={size} /> }}
      />
    </Tabs>
  );
}
