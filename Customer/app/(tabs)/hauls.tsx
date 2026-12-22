// My hauls: every haul the customer requested, newest first.
import { Button, Empty, H1, Screen, TitleRow } from '@laster/common/ui';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl } from 'react-native';

import { AccountIcon } from '@/components/AccountIcon';
import { HaulRow } from '@/components/HaulRow';
import { useTrip } from '@/data/trip';

export default function Hauls() {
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
      <TitleRow account={<AccountIcon />}>
        <H1>My hauls</H1>
      </TitleRow>
      {hauls.length === 0 ? (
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
