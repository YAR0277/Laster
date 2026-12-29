// The driver's haul: navigate to pickup, report arrival, photograph the item
// loaded (required before drop-off), navigate to drop-off, report arrival,
// photograph the item delivered. The customer completes the haul.
import { calculateHaversineMiles, cargoPhotos, getAppMessage, MESSAGE_CODES } from '@laster/common';
import {
  T,
  Badge,
  Button,
  Card,
  colors,
  ContactButtons,
  Divider,
  driverStatusLabel,
  formatAddress,
  H2,
  HAUL_STEPS,
  haulStepIndex,
  PhotoBox,
  type PickedPhoto,
  Loading,
  money,
  Notice,
  ItemPhotos,
  Row,
  Screen,
  statusColors,
  Steps,
} from '@laster/common/ui';
import * as Location from 'expo-location';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { useDriverLocation } from '@/data/driverLocationProvider';
import { useDriver } from '@/data/driverProvider';
import { useTrip } from '@/data/trip';
import { saveHaulPhoto } from '@/lib/haulPhotos';
import { ARRIVAL_RANGE_METERS, METERS_PER_MILE } from '@/lib/haul';
import { logDriverEvent } from '@/lib/logging';
import { navigateTo } from '@/lib/navigate';
import { supabase } from '@/lib/supabase';

type PhotoKind = 'loaded' | 'delivered';

export default function DriverHaulScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trips, setTrips, refreshTrips } = useTrip();
  const { driver } = useDriver();
  const { currentLocation } = useDriverLocation();
  const haul = trips.find((t) => t.tripID === id);
  const [busy, setBusy] = useState<'arrive' | 'abort' | null>(null);
  const [photos, setPhotos] = useState<Record<PhotoKind, PickedPhoto | null>>({ loaded: null, delivered: null });
  const [saving, setSaving] = useState<PhotoKind | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const autoArrived = useRef<string | null>(null);
  const mapRef = useRef<MapView>(null);

  const pickup = haul && haul.tripFromLat != null && haul.tripFromLon != null ? { latitude: haul.tripFromLat, longitude: haul.tripFromLon } : null;
  const dropoff = haul && haul.toLatitude != null && haul.toLongitude != null ? { latitude: haul.toLatitude, longitude: haul.toLongitude } : null;
  const here = currentLocation ? { latitude: currentLocation.latitude, longitude: currentLocation.longitude } : null;
  const milesTo = (p: typeof pickup) => (here && p ? calculateHaversineMiles(here.latitude, here.longitude, p.latitude, p.longitude) : null);
  const inRange = (p: typeof pickup) => {
    const mi = milesTo(p);
    return mi != null && mi * METERS_PER_MILE <= ARRIVAL_RANGE_METERS;
  };

  const status = haul?.status;
  const target = status === 'Accepted' ? pickup : dropoff;
  const nearPickup = status === 'Accepted' && inRange(pickup);
  const nearDropoff = status === 'ArrivedAtPickup' && inRange(dropoff);
  const loadedSaved = !!haul?.loadedPhoto;

  useEffect(() => {
    const pts = [pickup, dropoff, here].filter(Boolean) as { latitude: number; longitude: number }[];
    if (pts.length > 1) {
      mapRef.current?.fitToCoordinates(pts, { edgePadding: { top: 50, right: 50, bottom: 50, left: 50 }, animated: true });
    }
  }, [haul?.tripID, status, !!here]); // eslint-disable-line react-hooks/exhaustive-deps

  const arrive = async (expected: 'ArrivedAtPickup' | 'ArrivedAtDestination') => {
    if (!haul || !driver || busy) return;
    setBusy('arrive');
    try {
      // A fresh fix; the database checks the 500 m range itself.
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { data, error } = await supabase.rpc('arrive_trip', {
        p_trip_id: haul.tripID,
        p_driver_lat: pos.coords.latitude,
        p_driver_lon: pos.coords.longitude,
      });
      if (error || data?.status !== expected) {
        logDriverEvent('error', 'driver_arrival');
        const m = getAppMessage(MESSAGE_CODES.TRIP_ARRIVAL_NOT_REPORTED, error?.message);
        Alert.alert(m.title, m.message);
        return;
      }
      logDriverEvent('info', 'driver_arrival');
      setTrips((all) => all.map((t) => (t.tripID === haul.tripID ? { ...t, status: expected } : t)));
    } catch {
      logDriverEvent('error', 'driver_arrival');
      const m = getAppMessage(MESSAGE_CODES.TRIP_ARRIVAL_UNEXPECTED_ERROR);
      Alert.alert(m.title, m.message);
    } finally {
      setBusy(null);
    }
  };

  // Report arrival at drop-off automatically once the loaded photo is saved
  // and the driver is within range.
  useEffect(() => {
    if (!haul || !nearDropoff || !loadedSaved || autoArrived.current === haul.tripID) return;
    autoArrived.current = haul.tripID;
    const t = setTimeout(() => void arrive('ArrivedAtDestination'), 0);
    return () => clearTimeout(t);
  }, [haul?.tripID, nearDropoff, loadedSaved]); // eslint-disable-line react-hooks/exhaustive-deps

  const savePhoto = async (kind: PhotoKind, photo: PickedPhoto) => {
    if (!haul) return;
    setPhotos((p) => ({ ...p, [kind]: photo }));
    setSaving(kind);
    setPhotoError(null);
    try {
      const url = await saveHaulPhoto(haul.tripID, kind, photo.uri);
      setTrips((all) =>
        all.map((t) => (t.tripID === haul.tripID ? { ...t, [kind === 'loaded' ? 'loadedPhoto' : 'deliveredPhoto']: url } : t)),
      );
      setPhotos((p) => ({ ...p, [kind]: null }));
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'The photo could not be saved.');
    } finally {
      setSaving(null);
    }
  };

  const abort = () => {
    if (!haul) return;
    Alert.alert('Give up this haul?', 'It goes back to other drivers. Only do this if you cannot do the haul.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Give up haul',
        style: 'destructive',
        onPress: async () => {
          setBusy('abort');
          try {
            const { error } = await supabase.rpc('driver_abort_trip', { p_trip_id: haul.tripID });
            if (error) {
              const m = getAppMessage(MESSAGE_CODES.TRIP_ABORT_FAILED, error.message || 'Please try again.');
              Alert.alert(m.title, m.message);
              return;
            }
            setTrips((all) =>
              all.map((t) => (t.tripID === haul.tripID ? { ...t, status: 'Requested', driverID: null, driverFirstName: '' } : t)),
            );
            void refreshTrips();
            router.back();
          } catch {
            const m = getAppMessage(MESSAGE_CODES.TRIP_ABORT_UNEXPECTED_ERROR);
            Alert.alert(m.title, m.message);
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  };

  if (!haul || !status) return <Loading label="Loading the haul…" />;

  const [fg, bg] = statusColors(status);
  const miles = milesTo(target);
  const active = status === 'Accepted' || status === 'ArrivedAtPickup' || status === 'ArrivedAtDestination';

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: haul.code ? `Haul ${haul.code}` : 'Your haul' }} />

      {pickup || dropoff ? (
        <View style={{ height: 220, borderRadius: 18, overflow: 'hidden' }}>
          <MapView ref={mapRef} style={{ flex: 1 }} showsUserLocation initialRegion={{ ...(pickup ?? dropoff)!, latitudeDelta: 0.08, longitudeDelta: 0.08 }}>
            {pickup ? <Marker coordinate={pickup} title="Pickup" pinColor={colors.brand} /> : null}
            {dropoff ? <Marker coordinate={dropoff} title="Drop-off" pinColor={colors.ink} /> : null}
          </MapView>
        </View>
      ) : null}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Badge text={driverStatusLabel(status)} color={fg} bg={bg} />
          <T bold style={{ fontSize: 20 }}>{money(haul.payout)}</T>
        </Row>
        {active && miles != null ? (
          <T>
            <T bold>{miles.toFixed(1)} mi</T> to {status === 'Accepted' ? 'pickup' : 'drop-off'}
          </T>
        ) : null}
        {haulStepIndex(status) >= 0 ? <Steps steps={HAUL_STEPS.map((s) => s.driver)} current={haulStepIndex(status)} /> : null}
      </Card>

      {status === 'Accepted' ? (
        <Card>
          <H2>Head to pickup</H2>
          <T>{formatAddress(haul.from)}</T>
          <Button kind="dark" title="Navigate to pickup" onPress={() => navigateTo(pickup?.latitude, pickup?.longitude, 'pickup')} />
          <Button
            title="Arrived at pickup"
            onPress={() => arrive('ArrivedAtPickup')}
            loading={busy === 'arrive'}
            disabled={!nearPickup || busy !== null}
          />
          {!nearPickup ? <T small muted center>You can report arrival within 500 m of the pickup.</T> : null}
        </Card>
      ) : null}

      {status === 'ArrivedAtPickup' ? (
        <Card>
          <H2>Load the items</H2>
          <T muted>Take a photo of the items loaded in your truck. It protects you and the customer if anything is damaged.</T>
          <PhotoBox
            label="Loaded photo"
            photo={photos.loaded}
            existing={haul.loadedPhoto || null}
            onPick={(p) => void savePhoto('loaded', p)}
            allowLibrary={false}
          />
          {saving === 'loaded' ? <Notice kind="info" text="Saving the photo…" /> : null}
          {loadedSaved && saving !== 'loaded' ? <Notice kind="success" text="Loaded photo saved." /> : null}
          {photoError && photos.loaded ? (
            <>
              <Notice kind="danger" text={photoError} />
              <Button small kind="secondary" title="Try saving again" onPress={() => photos.loaded && void savePhoto('loaded', photos.loaded)} />
            </>
          ) : null}
          <Divider />
          <H2>Drop-off</H2>
          <T>{formatAddress(haul.to)}</T>
          <Button kind="dark" title="Navigate to drop-off" onPress={() => navigateTo(dropoff?.latitude, dropoff?.longitude, 'drop-off')} />
          <Button
            title="Arrived at drop-off"
            onPress={() => arrive('ArrivedAtDestination')}
            loading={busy === 'arrive'}
            disabled={!loadedSaved || !nearDropoff || busy !== null}
          />
          <T small muted center>
            {!loadedSaved ? 'Save the loaded photo first.' : !nearDropoff ? 'You can report arrival within 500 m of the drop-off.' : ''}
          </T>
        </Card>
      ) : null}

      {status === 'ArrivedAtDestination' || status === 'Completed' ? (
        <Card>
          <H2>Delivered photo</H2>
          <T muted>Take a photo of the items where you left them.</T>
          <PhotoBox
            label="Delivered photo"
            photo={photos.delivered}
            existing={haul.deliveredPhoto || null}
            onPick={(p) => void savePhoto('delivered', p)}
            allowLibrary={false}
          />
          {saving === 'delivered' ? <Notice kind="info" text="Saving the photo…" /> : null}
          {haul.deliveredPhoto && saving !== 'delivered' ? <Notice kind="success" text="Delivered photo saved." /> : null}
          {photoError && photos.delivered ? (
            <>
              <Notice kind="danger" text={photoError} />
              <Button small kind="secondary" title="Try saving again" onPress={() => photos.delivered && void savePhoto('delivered', photos.delivered)} />
            </>
          ) : null}
        </Card>
      ) : null}

      {status === 'ArrivedAtDestination' ? (
        <Notice
          kind="warn"
          text="Your payout starts when the customer taps Complete haul in their app. Ask them to do it before you unload."
        />
      ) : null}
      {status === 'Completed' ? <Notice kind="success" text={`Haul completed. ${money(haul.payout)} is on its way to your Earnings.`} /> : null}

      <Card>
        <H2>The items</H2>
        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <ItemPhotos urls={cargoPhotos(haul)} size={92} />
          <View style={{ flex: 1, gap: 2 }}>
            <T bold>{haul.cargo || 'Items'}</T>
            {haul.distance != null ? <T small muted>{haul.distance.toFixed(1)} mi haul</T> : null}
            {haul.code ? <T small muted>#{haul.code}</T> : null}
          </View>
        </Row>
        <Divider />
        <T small muted>Pickup</T>
        <T>{formatAddress(haul.from)}</T>
        <T small muted>Drop-off</T>
        <T>{formatAddress(haul.to)}</T>
      </Card>

      {active ? (
        <Card>
          <H2>Customer</H2>
          <T bold>{haul.customerFirstName || 'Customer'}</T>
          <ContactButtons phone={haul.phone} onChat={() => router.push(`/chat/${haul.tripID}`)} />
        </Card>
      ) : null}

      {status === 'Accepted' || status === 'ArrivedAtPickup' ? (
        <Button kind="ghost" title="Give up this haul" onPress={abort} loading={busy === 'abort'} disabled={busy !== null} />
      ) : null}
    </Screen>
  );
}
