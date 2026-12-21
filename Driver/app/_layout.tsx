import { colors, PhotoRecovery } from '@laster/common/ui';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AuthProvider } from '@/data/auth';
import '@/data/backgroundLocationTask';
import { DriverLocationProvider } from '@/data/driverLocationProvider';
import { DriverProvider } from '@/data/driverProvider';
import { TripProvider } from '@/data/trip';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <StripeProvider publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''} urlScheme="lasterdriver">
      <AuthProvider>
        <DriverProvider>
          <DriverLocationProvider>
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
                <Stack.Screen name="haul/[id]" options={{ title: 'Your haul' }} />
                <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
              </Stack>
              <PhotoRecovery />
            </TripProvider>
          </DriverLocationProvider>
        </DriverProvider>
      </AuthProvider>
    </StripeProvider>
  );
}
