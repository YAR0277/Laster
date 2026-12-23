// The Laster logos and the header every page shares.
import { Ionicons } from '@expo/vector-icons';
import type React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from './theme';

const LOGOS = {
  customer: require('../../assets/branding/laster-logo.png'),
  driver: require('../../assets/branding/laster-driver-logo.png'),
};

export type LogoApp = keyof typeof LOGOS;

/** The app's logo (drawn by scripts/make-logos.py). */
export function Logo({ app, size = 36 }: { app: LogoApp; size?: number }) {
  return (
    <Image
      source={LOGOS[app]}
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={app === 'driver' ? 'Laster Driver' : 'Laster'}
    />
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
