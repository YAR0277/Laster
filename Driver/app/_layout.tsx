import { AppHeader, AuthScreen, colors, Loading, PhotoRecovery, setUiLog } from '@laster/common/ui';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AccountIcon } from '@/components/AccountIcon';
import Onboarding from '@/components/Onboarding';
import { AuthProvider, useAuth } from '@/data/auth';
import '@/data/backgroundLocationTask';
import { DriverLocationProvider } from '@/data/driverLocationProvider';
import { DriverProvider, useDriver } from '@/data/driverProvider';
import { TripProvider } from '@/data/trip';
import { appLog } from '@/lib/logging';
import { supabase } from '@/lib/supabase';

// The shared screens (photos, chat) write to this app's log.
setUiLog((level, ...args) => appLog[level](...args));

export const unstable_settings = {
  anchor: '(tabs)',
};

/** Signed out: sign in. No driver record yet: become a driver. Otherwise: the app. */
function Gate() {
  const { user, loading } = useAuth();
  const { driver, loading: driverLoading } = useDriver();
  if (loading) return <Loading />;
  if (!user) return <AuthScreen supabase={supabase} app="driver" appName="Laster" tagline="Earn with your truck or van. Pick the hauls you want." />;
  if (driverLoading) return <Loading />;
  if (!driver) {
    return (
      <>
        <Onboarding />
        <PhotoRecovery />
      </>
    );
  }
  return (
    <>
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.bg },
          header: ({ options, back, navigation }) => (
            <AppHeader
              app="driver"
              title={options.title ?? ''}
              onBack={back ? navigation.goBack : undefined}
              account={<AccountIcon />}
            />
          ),
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="haul/[id]" options={{ title: 'Current haul' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
        <Stack.Screen name="vehicle" options={{ title: 'Vehicle & documents' }} />
      </Stack>
      <PhotoRecovery />
    </>
  );
}

export default function RootLayout() {
  return (
    <StripeProvider publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''} urlScheme="lasterdriver">
      <AuthProvider>
        <DriverProvider>
          <DriverLocationProvider>
            <TripProvider>
              <StatusBar style="dark" />
              <Gate />
            </TripProvider>
          </DriverLocationProvider>
        </DriverProvider>
      </AuthProvider>
    </StripeProvider>
  );
}
