// Home: request a haul, hauls in progress, and what needs moving.
import { ACTIVE_HAUL_STATUSES, Button, Card, colors, H2, HAUL_CATEGORIES, Screen, T } from '@laster/common/ui';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import { HaulRow } from '@/components/HaulRow';
import { useTrip } from '@/data/trip';

/** The categories two to a row. */
const PAIRS = HAUL_CATEGORIES.reduce<(typeof HAUL_CATEGORIES)[]>((rows, c, i) => {
  if (i % 2 === 0) rows.push([c]);
  else rows[rows.length - 1].push(c);
  return rows;
}, []);

export default function Home() {
  const { trips, refreshTrips } = useTrip();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refreshTrips();
    }, [refreshTrips])
  );

  const active = trips
    .filter((t) => ACTIVE_HAUL_STATUSES.includes(t.status))
    .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());

  return (
    <Screen
      edges={[]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await refreshTrips();
            setRefreshing(false);
          }}
        />
      }
    >
      <Card style={{ backgroundColor: colors.charcoal, gap: 14 }}>
        <H2 style={{ color: '#fff' }}>Get a truck, fast</H2>
        <T style={{ color: '#D1D5DB' }}>
          Snap photos of your items, tell us where they’re going, and a local driver with a pickup truck or van hauls them.
        </T>
        <Button title="Request a haul" onPress={() => router.push('/new')} />
      </Card>

      {active.length > 0 ? (
        <View style={{ gap: 10 }}>
          <H2>In progress</H2>
          {active.map((h) => (
            <HaulRow key={h.tripID} haul={h} />
          ))}
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        <H2>What needs moving?</H2>
        {PAIRS.map((pair) => (
          <View key={pair[0].title} style={{ flexDirection: 'row', gap: 10 }}>
            {pair.map((c) => (
              <Card key={c.title} style={{ flex: 1, padding: 12, gap: 4 }}>
                <Text style={{ fontSize: 24 }}>{c.icon}</Text>
                <T bold>{c.title}</T>
                <T small muted>{c.items}</T>
              </Card>
            ))}
          </View>
        ))}
        <T small muted>
          Laster connects you with independent local drivers. Before the haul, photograph each item, so there’s a clear record of its condition if anything is damaged on the way.
        </T>
      </View>
    </Screen>
  );
}
