import { AppHeader, AuthScreen, colors, Loading, PhotoRecovery, setUiLog } from '@laster/common/ui';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AccountIcon } from '@/components/AccountIcon';
import { AuthProvider, useAuth } from '@/data/auth';
import { CustomerProvider, useCustomer } from '@/data/customer';
import { TripProvider } from '@/data/trip';
import { appLog } from '@/lib/logging';
import { supabase } from '@/lib/supabase';

// The shared screens (photos, chat) write to this app's log.
setUiLog((level, ...args) => appLog[level](...args));

export const unstable_settings = {
  anchor: '(tabs)',
};

/** Signed out: the sign-in screen. Signed in: the app. */
function Gate() {
  const { user, loading } = useAuth();
  const { customer, loading: customerLoading } = useCustomer();
  if (loading) return <Loading />;
  if (!user) return <AuthScreen supabase={supabase} app="customer" appName="Laster" tagline="We do bulky better!" />;
  if (customerLoading || !customer) return <Loading />;
  return (
    <>
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.bg },
          header: ({ options, back, navigation, route }) => (
            <AppHeader
              app="customer"
              title={options.title ?? ''}
              onBack={back ? navigation.goBack : undefined}
              showLogo={route.name !== 'new'}
              account={<AccountIcon />}
            />
          ),
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="new" options={{ title: 'Request a haul', presentation: 'modal' }} />
        <Stack.Screen name="haul/[id]" options={{ title: 'Your haul' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
      </Stack>
      <PhotoRecovery />
    </>
  );
}

export default function RootLayout() {
  return (
    <StripeProvider publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''} urlScheme="laster">
      <AuthProvider>
        <CustomerProvider>
          <TripProvider>
            <StatusBar style="dark" />
            <Gate />
          </TripProvider>
        </CustomerProvider>
      </AuthProvider>
    </StripeProvider>
  );
}
