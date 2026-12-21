import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider } from '../data/auth';
import '../data/backgroundLocationTask';
import { DriverLocationProvider } from '../data/driverLocationProvider';
import { DriverProvider } from '../data/driverProvider';
import { TripProvider } from '../data/trip';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <StripeProvider
      publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''}
      urlScheme="laster"
    >
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
          <DriverProvider>
            <DriverLocationProvider>
              <TripProvider>
                <Stack>
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                  <Stack.Screen
                    name="settings"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="auth/callback"
                    options={{ headerShown: false }}
                  />
                </Stack>
              </TripProvider>
            </DriverLocationProvider>
          </DriverProvider>
      </AuthProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
    </StripeProvider>
  );
}