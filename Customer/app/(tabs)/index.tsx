// Home: request a haul, hauls in progress, and what fits.
import { ACTIVE_HAUL_STATUSES, Button, Card, colors, H1, H2, Screen, T, WHAT_FITS } from '@laster/common/ui';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { HaulRow } from '@/components/HaulRow';
import { useCustomer } from '@/data/customer';
import { useTrip } from '@/data/trip';

export default function Home() {
  const { customer } = useCustomer();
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
      <View style={{ gap: 4, marginTop: 8 }}>
        <T muted>{customer?.firstName ? `Hi ${customer.firstName}` : 'Hi there'}</T>
        <H1>What needs moving?</H1>
      </View>

      <Card style={{ backgroundColor: colors.ink, gap: 14 }}>
        <H2 style={{ color: '#fff' }}>Get a truck, fast</H2>
        <T style={{ color: '#D1D5DB' }}>
          Snap a photo of your item, tell us where it’s going, and a local driver with a pickup truck hauls it.
        </T>
        <Button title="Request a haul" onPress={() => router.push(customer ? '/new' : '/account')} />
        {!customer ? <T small style={{ color: '#D1D5DB' }}>Log in or open an account first.</T> : null}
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
        <Card style={{ gap: 6 }}>
          <T bold>One pickup-truck load</T>
          <T small muted>{WHAT_FITS}</T>
          <T small muted>Examples: chair, dresser, TV, boxes, bike, grill, mattress.</T>
        </Card>
        <T small muted>
          Laster drivers load and haul solo. For items over ~150 lb, plan to help load or have a friend on hand.
        </T>
      </View>
    </Screen>
  );
}
