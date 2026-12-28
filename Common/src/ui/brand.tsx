// The Laster logos and the header every page shares.
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import type React from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from './theme';

const LOGOS = {
  customer: require('../../assets/branding/laster-logo.png'),
  driver: require('../../assets/branding/laster-driver-logo.png'),
};

export type LogoApp = keyof typeof LOGOS;

/** The version in app.json when the app was built, e.g. 1.0.11. */
export const APP_VERSION = Constants.expoConfig?.version ?? '';

/** The app's logo (drawn by scripts/make-logos.py). Tapping it shows the app's version. */
export function Logo({ app, size = 36 }: { app: LogoApp; size?: number }) {
  const name = app === 'driver' ? 'Laster Driver' : 'Laster';
  return (
    <Pressable
      onPress={() => Alert.alert(name, APP_VERSION ? `Version ${APP_VERSION}` : 'Version unknown')}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${name}, show the app version`}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Image source={LOGOS[app]} style={{ width: size, height: size }} />
    </Pressable>
  );
}

/**
 * The header at the top of every page: back arrow (when there is a page to
 * go back to), logo, page title and the account icon on the right.
 */
export function AppHeader({
  app,
  title,
  account,
  onBack,
  showLogo = true,
}: {
  app: LogoApp;
  title: string;
  account?: React.ReactNode;
  onBack?: () => void;
  showLogo?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top + 8,
        paddingBottom: 8,
        paddingHorizontal: 20,
        backgroundColor: colors.bg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}
    >
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back" style={{ marginLeft: -6 }}>
          <Ionicons name="chevron-back" size={28} color={colors.ink} />
        </Pressable>
      ) : null}
      {showLogo ? <Logo app={app} /> : null}
      <Text style={{ flex: 1, fontSize: 26, fontWeight: '700', color: colors.charcoal, letterSpacing: -0.3 }} numberOfLines={2}>
        {title}
      </Text>
      {account}
    </View>
  );
}
