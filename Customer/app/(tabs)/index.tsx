// Home: request a haul, hauls in progress, and what fits.
import { ACTIVE_HAUL_STATUSES, Button, Card, colors, H1, H2, HAUL_CATEGORIES, Screen, T, TitleRow } from '@laster/common/ui';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';

import { AccountIcon } from '@/components/AccountIcon';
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
      <TitleRow account={<AccountIcon />}>
        <H1>What needs moving?</H1>
      </TitleRow>

      <Card style={{ backgroundColor: colors.ink, gap: 14 }}>
        <H2 style={{ color: '#fff' }}>Get a truck, fast</H2>
        <T style={{ color: '#D1D5DB' }}>
          Snap a photo of your item, tell us where it’s going, and a local driver with a pickup truck hauls it.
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
        <H2>What fits</H2>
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
          Laster drivers load and haul solo. For items over ~150 lb, plan to help load or have a friend on hand.
        </T>
      </View>
    </Screen>
  );
}
