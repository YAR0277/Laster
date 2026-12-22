import type { Trip } from '@laster/common';
import { Badge, colors, customerStatusLabel, money, RemoteImage, routeLabel, Row, statusColors, T } from '@laster/common/ui';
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
          <T small muted numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right' }}>
            {shortDate(haul.requestedAt)}
          </T>
        </Row>
      </View>
    </Pressable>
  );
}

/** "Dec 21" (or the time, for today): short enough to sit beside the status. */
function shortDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
