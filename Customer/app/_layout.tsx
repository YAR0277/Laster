import { AuthScreen, colors, Loading, PhotoRecovery } from '@laster/common/ui';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AccountIcon } from '@/components/AccountIcon';
import { AuthProvider, useAuth } from '@/data/auth';
import { CustomerProvider, useCustomer } from '@/data/customer';
import { TripProvider } from '@/data/trip';
import { supabase } from '@/lib/supabase';

export const unstable_settings = {
  anchor: '(tabs)',
};

/** Signed out: the sign-in screen. Signed in: the app. */
function Gate() {
  const { user, loading } = useAuth();
  const { customer, loading: customerLoading } = useCustomer();
  if (loading) return <Loading />;
  if (!user) return <AuthScreen supabase={supabase} appName="Laster" tagline="Move big stuff with a truck, on demand." />;
  if (customerLoading || !customer) return <Loading />;
  return (
    <>
      <Stack
        screenOptions={{
          headerTintColor: colors.ink,
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
          headerBackTitle: 'Back',
          headerRight: () => <AccountIcon />,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="new" options={{ title: 'Request a haul', presentation: 'modal' }} />
        <Stack.Screen name="haul/[id]" options={{ title: 'Your haul' }} />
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
