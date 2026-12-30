// Your haul: live status, map, miles to pickup, driver, photos, and the
// customer's actions (cancel before a driver accepts, complete at drop-off,
// rate the driver).
import { calculateHaversineMiles, cargoPhotos } from '@laster/common';
import {
  T,
  Badge,
  Button,
  Card,
  colors,
  ContactButtons,
  customerStatusLabel,
  Divider,
  formatAddress,
  H2,
  HAUL_STEPS,
  haulStepIndex,
  Loading,
  money,
  Notice,
  ItemPhotos,
  RemoteImage,
  Row,
  Screen,
  Stars,
  statusColors,
  Steps,
  when,
} from '@laster/common/ui';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { useTrip } from '@/data/trip';
import { callApi } from '@/lib/api';
import { appLog, logCustomerEvent } from '@/lib/logging';
import { supabase } from '@/lib/supabase';

export default function HaulScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trips, setTrips, liveDriverLocation, refreshTrips } = useTrip();
  const haul = trips.find((t) => t.tripID === id);
  const [error, setError] = useState<string | null>(null);
  const mapRef = useRef<MapView>(null);

  // Briefly highlight the miles to pickup when the driver's location updates.
  const locationKey = liveDriverLocation ? `${liveDriverLocation.latitude},${liveDriverLocation.longitude}` : null;
  const [seenKey, setSeenKey] = useState<string | null>(null);
  const highlight = locationKey !== null && locationKey !== seenKey;
  useEffect(() => {
    if (!locationKey) return;
    const t = setTimeout(() => setSeenKey(locationKey), 700);
    return () => clearTimeout(t);
  }, [locationKey]);

  const inProgress = !!haul?.driverID && ['Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'].includes(haul.status);
  const driverHere = inProgress ? liveDriverLocation : null;

  // The driver's phone for Call / Text, only while the haul is in progress.
  const [phoneFor, setPhoneFor] = useState<{ tripID: string; phone: string | null } | null>(null);
  const driverPhone = inProgress && haul && phoneFor?.tripID === haul.tripID ? phoneFor.phone : null;
  useEffect(() => {
    if (!inProgress || !haul) return;
    const tripID = haul.tripID;
    let live = true;
    void supabase.rpc('trip_driver_phone', { p_trip_id: tripID }).then(({ data, error: e }) => {
      if (e) appLog.warn('Driver phone could not be loaded:', tripID, e.message);
      else appLog.log(`Driver phone ${typeof data === 'string' && data ? 'loaded' : 'not available'}:`, tripID);
      if (live) setPhoneFor({ tripID, phone: typeof data === 'string' ? data : null });
    });
    return () => {
      live = false;
    };
  }, [haul?.tripID, inProgress]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!haul || !mapRef.current) return;
    const pts = [
      haul.tripFromLat != null && haul.tripFromLon != null ? { latitude: haul.tripFromLat, longitude: haul.tripFromLon } : null,
      haul.toLatitude != null && haul.toLongitude != null ? { latitude: haul.toLatitude, longitude: haul.toLongitude } : null,
      driverHere,
    ].filter(Boolean) as { latitude: number; longitude: number }[];
    if (pts.length > 1) {
      mapRef.current.fitToCoordinates(pts, { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true });
    }
  }, [haul?.tripID, haul?.tripFromLat, haul?.toLatitude, driverHere?.latitude, driverHere?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!haul) return <Loading label="Loading your haul…" />;

  const status = haul.status;
  const [fg, bg] = statusColors(status);
  const driverName = haul.driverFirstName?.trim() || 'Your driver';
  const milesToPickup =
    status === 'Accepted' && liveDriverLocation && haul.tripFromLat != null && haul.tripFromLon != null
      ? calculateHaversineMiles(liveDriverLocation.latitude, liveDriverLocation.longitude, haul.tripFromLat, haul.tripFromLon)
      : null;
  const pickupPt = haul.tripFromLat != null && haul.tripFromLon != null ? { latitude: haul.tripFromLat, longitude: haul.tripFromLon } : null;
  const dropoffPt = haul.toLatitude != null && haul.toLongitude != null ? { latitude: haul.toLatitude, longitude: haul.toLongitude } : null;

  const setStatus = (next: typeof status) =>
    setTrips((all) => all.map((t) => (t.tripID === haul.tripID ? { ...t, status: next } : t)));

  const cancel = () => {
    Alert.alert('Cancel this haul?', 'The hold on your card is released. You are not charged.', [
      { text: 'Keep haul', style: 'cancel' },
      {
        text: 'Cancel haul',
        style: 'destructive',
        onPress: async () => {
          setError(null);
          try {
            await callApi('cancel_haul', { tripID: haul.tripID });
            setStatus('Aborted');
          } catch (e) {
            appLog.error('Cancel haul failed:', e);
            setError(e instanceof Error ? e.message : 'The haul could not be cancelled.');
            void refreshTrips();
          }
        },
      },
    ]);
  };

  const complete = async () => {
    setError(null);
    try {
      await callApi('complete_haul', { tripID: haul.tripID });
      setStatus('Completed');
      logCustomerEvent('info', 'trip_complete');
    } catch (e) {
      logCustomerEvent('error', 'trip_complete');
      setError(e instanceof Error ? e.message : 'The haul could not be completed.');
    }
  };

  return (
    <Screen edges={[]} padded={false}>
      <Stack.Screen options={{ title: haul.code ? `Haul ${haul.code}` : 'Your haul' }} />
      {pickupPt ? (
        <View style={{ height: 260 }}>
          <MapView
            ref={mapRef}
            style={{ flex: 1 }}
            initialRegion={{ ...pickupPt, latitudeDelta: 0.2, longitudeDelta: 0.2 }}
          >
            <Marker coordinate={pickupPt} title="Pickup" pinColor="green" />
            {dropoffPt ? <Marker coordinate={dropoffPt} title="Drop-off" pinColor="orange" /> : null}
            {driverHere ? (
              <Marker coordinate={driverHere} title={driverName} anchor={{ x: 0.5, y: 0.5 }}>
                <View style={{ backgroundColor: colors.ink, borderRadius: 20, padding: 6, borderWidth: 2, borderColor: '#fff' }}>
                  <Text style={{ fontSize: 18 }}>🛻</Text>
                </View>
              </Marker>
            ) : null}
            {dropoffPt ? (
              <Polyline coordinates={[pickupPt, dropoffPt]} strokeColor={colors.brand} strokeWidth={3} lineDashPattern={[6, 6]} />
            ) : null}
          </MapView>
        </View>
      ) : null}

      <View style={{ padding: 20, gap: 16 }}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Badge text={customerStatusLabel(status)} color={fg} bg={bg} />
            {haul.code ? <T small muted>#{haul.code}</T> : null}
          </Row>
          {status === 'Accepted' ? (
            <View style={{ borderRadius: 8, paddingHorizontal: 6, backgroundColor: highlight ? colors.successSoft : 'transparent', alignSelf: 'flex-start' }}>
              <T bold style={{ fontSize: 22 }}>
                {milesToPickup != null ? `${milesToPickup.toFixed(1)} mi to pickup` : `${driverName} is on the way`}
              </T>
            </View>
          ) : null}
          {status === 'Requested' ? (
            <T muted>We’re showing your haul to drivers nearby. You’ll see your driver here as soon as one accepts.</T>
          ) : null}
          {status === 'ArrivedAtPickup' ? <T muted>{driverName} is here. Help them find and load your items.</T> : null}
          {status === 'ArrivedAtDestination' ? (
            <T muted>{driverName} has arrived at drop-off. Once your items are unloaded, complete the haul.</T>
          ) : null}
          {status === 'Aborted' ? <T muted>This haul was cancelled. The hold on your card was released.</T> : null}
          {status !== 'Aborted' && status !== 'Not submitted' ? (
            <Steps steps={HAUL_STEPS.map((s) => s.customer)} current={haulStepIndex(status)} />
          ) : null}
        </Card>

        {haul.driverID && status !== 'Requested' ? (
          <Card>
            <Row gap={12}>
              <RemoteImage uri={haul.truckPhoto} style={{ width: 96, height: 72, borderRadius: 10 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <T bold style={{ fontSize: 17 }}>{driverName}</T>
                {haul.truck ? <T small muted>{haul.truck}</T> : null}
              </View>
            </Row>
            {inProgress ? <ContactButtons phone={driverPhone} onChat={() => router.push(`/chat/${haul.tripID}`)} /> : null}
          </Card>
        ) : null}

        {status === 'Completed' ? <RateDriver tripID={haul.tripID} rated={haul.driverRating} onRated={refreshTrips} /> : null}

        <Card>
          <H2>Details</H2>
          <Row gap={12} style={{ alignItems: 'flex-start' }}>
            <ItemPhotos urls={cargoPhotos(haul)} size={84} />
            <View style={{ flex: 1, gap: 2 }}>
              <T bold>{haul.cargo}</T>
              {haul.distance != null ? <T small muted>{Number(haul.distance).toFixed(1)} mi</T> : null}
              <T small muted>{when(haul.requestedAt)}</T>
            </View>
          </Row>
          <Divider />
          <T small muted>PICKUP</T>
          <T>{formatAddress(haul.from)}</T>
          <T small muted>DROP-OFF</T>
          <T>{formatAddress(haul.to)}</T>
          <Divider />
          <Row style={{ justifyContent: 'space-between' }}>
            <T bold>{status === 'Completed' ? 'Charged' : 'Price'}</T>
            <T bold>{money(haul.fare)}</T>
          </Row>
        </Card>

        {haul.loadedPhoto || haul.deliveredPhoto ? (
          <Card>
            <H2>Driver photos</H2>
            <Row gap={10} style={{ alignItems: 'flex-start' }}>
              {haul.loadedPhoto ? (
                <View style={{ flex: 1, gap: 4 }}>
                  <RemoteImage uri={haul.loadedPhoto} style={{ height: 120, borderRadius: 10 }} />
                  <T small muted>Loaded at pickup</T>
                </View>
              ) : null}
              {haul.deliveredPhoto ? (
                <View style={{ flex: 1, gap: 4 }}>
                  <RemoteImage uri={haul.deliveredPhoto} style={{ height: 120, borderRadius: 10 }} />
                  <T small muted>Delivered at drop-off</T>
                </View>
              ) : null}
            </Row>
          </Card>
        ) : null}

        {error ? <Notice kind="danger" text={error} /> : null}
        {status === 'ArrivedAtDestination' ? <Button title="Complete haul" onPress={complete} /> : null}
        {status === 'Requested' ? (
          <>
            <Button kind="secondary" title="Cancel haul" onPress={cancel} />
            <T small center muted>You can cancel until a driver accepts.</T>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function RateDriver({ tripID, rated, onRated }: { tripID: string; rated: number | null; onRated: () => Promise<void> }) {
  const [stars, setStars] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setErr(null);
    const { error } = await supabase.rpc('submit_driver_rating', { p_trip_id: tripID, p_rating: stars });
    if (error) {
      appLog.error('Driver rating submission error:', error.message);
      setErr(error.message);
      return;
    }
    await onRated();
  };

  return (
    <Card>
      <H2>How did it go?</H2>
      {rated ? (
        <Row>
          <T muted>You rated</T>
          <Stars value={rated} size={20} />
        </Row>
      ) : (
        <>
          <Stars value={stars} onChange={setStars} />
          <Button small title="Submit rating" onPress={submit} disabled={!stars} />
        </>
      )}
      {err ? <Notice kind="danger" text={err} /> : null}
    </Card>
  );
}
