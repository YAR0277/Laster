import type { Trip } from '@laster/common';
import { Badge, colors, customerStatusLabel, money, RemoteImage, routeLabel, Row, statusColors, T, when } from '@laster/common/ui';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

export function HaulRow({ haul }: { haul: Trip }) {
  const [fg, bg] = statusColors(haul.status);
  return (
    <Pressable
      onPress={() => router.push(`/haul/${haul.tripID}`)}
      style={({ pressed }) => ({
        backgroundColor: colors.card,
        borderRadius: 16,
        padding: 12,
        flexDirection: 'row',
        gap: 12,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <RemoteImage uri={haul.cargoPhoto} style={{ width: 64, height: 64, borderRadius: 12 }} />
      <View style={{ flex: 1, gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T bold numberOfLines={1} style={{ flex: 1 }}>{haul.cargo}</T>
          <T bold>{money(haul.fare)}</T>
        </Row>
        <T small muted numberOfLines={1}>{routeLabel(haul.from, haul.to)}</T>
        <Row style={{ justifyContent: 'space-between' }}>
          <Badge text={customerStatusLabel(haul.status)} color={fg} bg={bg} />
          <T small muted>{when(haul.requestedAt)}</T>
        </Row>
      </View>
    </Pressable>
  );
}
