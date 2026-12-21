import { colors, PhotoRecovery } from '@laster/common/ui';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AuthProvider } from '@/data/auth';
import { CustomerProvider } from '@/data/customer';
import { TripProvider } from '@/data/trip';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <StripeProvider publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''} urlScheme="laster">
      <AuthProvider>
        <CustomerProvider>
          <TripProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerTintColor: colors.ink,
                headerStyle: { backgroundColor: colors.bg },
                headerShadowVisible: false,
                contentStyle: { backgroundColor: colors.bg },
                headerBackTitle: 'Back',
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="new" options={{ title: 'Request a haul', presentation: 'modal' }} />
              <Stack.Screen name="haul/[id]" options={{ title: 'Your haul' }} />
            </Stack>
            <PhotoRecovery />
          </TripProvider>
        </CustomerProvider>
      </AuthProvider>
    </StripeProvider>
  );
}
