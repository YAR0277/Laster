// My hauls: every haul the customer requested, newest first.
import { Button, Empty, H1, Screen } from '@laster/common/ui';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl } from 'react-native';

import { HaulRow } from '@/components/HaulRow';
import { useCustomer } from '@/data/customer';
import { useTrip } from '@/data/trip';

export default function Hauls() {
  const { customer } = useCustomer();
  const { trips, refreshTrips } = useTrip();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refreshTrips();
    }, [refreshTrips])
  );

  const hauls = trips
    .filter((t) => t.status !== 'Not submitted')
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
      <H1>My hauls</H1>
      {!customer ? (
        <Empty title="Log in to see your hauls" sub="Your hauls show up here once you have an account.">
          <Button title="Log in or open account" onPress={() => router.push('/account')} />
        </Empty>
      ) : hauls.length === 0 ? (
        <Empty title="No hauls yet" sub="When you request a haul, it shows up here.">
          <Button title="Request a haul" onPress={() => router.push('/new')} />
        </Empty>
      ) : null}
      {hauls.map((h) => (
        <HaulRow key={h.tripID} haul={h} />
      ))}
    </Screen>
  );
}
