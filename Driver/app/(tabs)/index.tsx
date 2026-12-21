// Offers: hauls requested near the driver (with the customer's item photo),
// the driver's active haul, and accepting a haul.
import { calculateHaversineMiles, getAppMessage, getMessageCode, MESSAGE_CODES } from '@laster/common';
import type { Trip } from '@laster/common';
import {
  Badge,
  Button,
  Card,
  colors,
  driverStatusLabel,
  Empty,
  H1,
  H2,
  money,
  Notice,
  RemoteImage,
  Row,
  routeLabel,
  Screen,
  T,
  timeAgo,
} from '@laster/common/ui';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, Text, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';

import { useDriverLocation } from '@/data/driverLocationProvider';
import { useDriver } from '@/data/driverProvider';
import { DEFAULT_TRIP_SEARCH_RADIUS_MILES, getTripSearchRadiusMiles } from '@/data/settings';
import { useTrip } from '@/data/trip';
import { ACTIVE_DRIVER_STATUSES, drivingMiles, METERS_PER_MILE } from '@/lib/haul';
import { logDriverEvent } from '@/lib/logging';
import { supabase } from '@/lib/supabase';

export default function Offers() {
  const { trips, setTrips, refreshTrips } = useTrip();
  const { driver, loading: driverLoading } = useDriver();
  const { currentLocation, locationPermissionGranted } = useDriverLocation();
  const [radius, setRadius] = useState(DEFAULT_TRIP_SEARCH_RADIUS_MILES);
  const [milesToPickup, setMilesToPickup] = useState<Record<string, number | null>>({});
  const requested = useRef<Set<string>>(new Set());
  const [acceptingID, setAcceptingID] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const approved = driver?.accountStatus === true;
  const activeHaul = trips.find((t) => driver && t.driverID === driver.driverID && ACTIVE_DRIVER_STATUSES.includes(t.status));

  useFocusEffect(
    useCallback(() => {
      let live = true;
      void refreshTrips();
      if (driver) {
        void getTripSearchRadiusMiles(driver.driverID).then((r) => {
          if (live) setRadius(r);
        });
      }
      return () => {
        live = false;
      };
    }, [driver, refreshTrips]),
  );

  const here = currentLocation ? { latitude: currentLocation.latitude, longitude: currentLocation.longitude } : null;
  const offers = trips
    .filter((t) => {
      if (t.status !== 'Requested' || !here || t.tripFromLat == null || t.tripFromLon == null) return false;
      return calculateHaversineMiles(here.latitude, here.longitude, t.tripFromLat, t.tripFromLon) <= radius;
    })
    .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  const offerKey = offers.map((o) => o.tripID).join('|');

  // Driving distance to each offer's pickup, worked out once per offer.
  useEffect(() => {
    if (!here || activeHaul) return;
    for (const o of offers) {
      if (requested.current.has(o.tripID) || o.tripFromLat == null || o.tripFromLon == null) continue;
      requested.current.add(o.tripID);
      const pickup = { latitude: o.tripFromLat, longitude: o.tripFromLon };
      drivingMiles(here, pickup)
        .then((mi) => setMilesToPickup((m) => ({ ...m, [o.tripID]: mi })))
        .catch(() => setMilesToPickup((m) => ({ ...m, [o.tripID]: null })));
    }
  }, [offerKey, !!here, !!activeHaul]); // eslint-disable-line react-hooks/exhaustive-deps

  const accept = async (trip: Trip) => {
    if (!driver || acceptingID) return;
    if (!driver.accountStatus) {
      const m = getAppMessage(MESSAGE_CODES.TRIP_ACCOUNT_NOT_APPROVED);
      Alert.alert(m.title, m.message);
      return;
    }
    setAcceptingID(trip.tripID);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        const m = getAppMessage(MESSAGE_CODES.TRIP_LOCATION_REQUIRED);
        Alert.alert(m.title, m.message);
        return;
      }
      let me = here;
      if (!me) {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        me = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      }
      if (trip.tripFromLat == null || trip.tripFromLon == null) {
        const m = getAppMessage(MESSAGE_CODES.TRIP_PICKUP_COORDINATES_MISSING);
        Alert.alert(m.title, m.message);
        return;
      }
      let arrivalMiles: number;
      try {
        arrivalMiles = await drivingMiles(me, { latitude: trip.tripFromLat, longitude: trip.tripFromLon });
      } catch (e) {
        const m = getAppMessage(MESSAGE_CODES.TRIP_ARRIVAL_DISTANCE_ERROR, e instanceof Error ? e.message : undefined);
        Alert.alert(m.title, m.message);
        return;
      }
      // The database checks the driver and accepts the haul atomically.
      const { data, error } = await supabase.rpc('accept_trip', {
        p_trip_id: trip.tripID,
        p_driver_lat: me.latitude,
        p_driver_lon: me.longitude,
        p_distance_to_arrival: arrivalMiles,
      });
      if (error || data?.status !== 'Accepted') {
        logDriverEvent('error', 'trip_accept');
        const message = error?.message || 'The haul could not be accepted. Pull down to refresh and try again.';
        const code = getMessageCode(message);
        const m = getAppMessage(code);
        Alert.alert(m.title, code === MESSAGE_CODES.TRIP_ACCEPTANCE_FAILED ? message : m.message);
        void refreshTrips();
        return;
      }
      logDriverEvent('info', 'trip_accept');
      setTrips((all) =>
        all.map((t) =>
          t.tripID === trip.tripID
            ? {
                ...t,
                status: 'Accepted',
                driverID: driver.driverID,
                driverFirstName: driver.firstName,
                truck: `${driver.make} ${driver.model}`,
                truckPhoto: driver.truckPhoto,
                driverLocationAtAcceptance: { lat: me.latitude, lon: me.longitude },
                distanceToArrival: arrivalMiles,
              }
            : t,
        ),
      );
      router.push(`/haul/${trip.tripID}`);
    } catch {
      logDriverEvent('error', 'trip_accept');
      const m = getAppMessage(MESSAGE_CODES.TRIP_ACCEPTANCE_UNEXPECTED_ERROR);
      Alert.alert(m.title, m.message);
    } finally {
      setAcceptingID(null);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshTrips();
    setRefreshing(false);
  };

  if (!driverLoading && !driver) {
    return (
      <Screen>
        <H1 style={{ marginTop: 8 }}>Offers</H1>
        <Empty title="Log in to see hauls" sub="Hauls requested near you show up here.">
          <Button title="Log in or open an account" onPress={() => router.push('/account')} />
        </Empty>
      </Screen>
    );
  }
  if (!driver) return null;

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
        <H1>Offers</H1>
        <T muted small>Hi {driver.firstName}</T>
      </Row>

      {!approved ? (
        <Card>
          <Badge text="Not approved yet" color={colors.warn} bg={colors.warnSoft} />
          <T>You can accept hauls once all three are done:</T>
          <View style={{ gap: 2 }}>
            <Check ok={driver.licenseStatus} label="Driver's license approved by Laster" />
            <Check ok={driver.insuranceStatus} label="Insurance approved by Laster" />
            <Check ok={driver.payoutStatus} label="Payouts set up" />
          </View>
          <Row>
            <Button small kind="secondary" title="Account" onPress={() => router.push('/account')} />
            {!driver.payoutStatus ? <Button small title="Set up payouts" onPress={() => router.push('/earnings')} /> : null}
          </Row>
        </Card>
      ) : null}

      {locationPermissionGranted === false ? (
        <Notice kind="danger" text="Allow location access in your phone's settings to see hauls near you." />
      ) : null}

      {activeHaul ? (
        <Pressable onPress={() => router.push(`/haul/${activeHaul.tripID}`)}>
          <Card style={{ backgroundColor: colors.ink }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Badge text={driverStatusLabel(activeHaul.status)} color={colors.ink} bg={colors.brand} />
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 18 }}>{money(activeHaul.payout)}</Text>
            </Row>
            <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>{activeHaul.cargo}</Text>
            <Text style={{ color: '#D1D5DB' }}>
              {routeLabel(activeHaul.from, activeHaul.to)} · Tap to open your haul →
            </Text>
          </Card>
        </Pressable>
      ) : null}

      {approved && !activeHaul && here ? (
        <View style={{ height: 200, borderRadius: 18, overflow: 'hidden' }}>
          <MapView
            style={{ flex: 1 }}
            showsUserLocation
            region={{ ...here, latitudeDelta: Math.max(0.2, radius / 35), longitudeDelta: Math.max(0.2, radius / 35) }}
          >
            <Circle center={here} radius={radius * METERS_PER_MILE} strokeColor={colors.brand} fillColor="rgba(242,107,29,0.06)" />
            {offers.map((o) =>
              o.tripFromLat != null && o.tripFromLon != null ? (
                <Marker key={o.tripID} coordinate={{ latitude: o.tripFromLat, longitude: o.tripFromLon }}>
                  <View style={{ backgroundColor: colors.brand, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{money(o.payout)}</Text>
                  </View>
                </Marker>
              ) : null,
            )}
          </MapView>
        </View>
      ) : null}

      {approved && !activeHaul ? (
        <View style={{ gap: 12 }}>
          <H2>{offers.length ? `${offers.length} haul${offers.length > 1 ? 's' : ''} within ${radius} mi` : 'Hauls near you'}</H2>
          {offers.length === 0 ? (
            <Empty
              title={here ? 'No hauls right now' : 'Finding your location…'}
              sub="New hauls appear here automatically. You can change your radius on the Account tab."
            />
          ) : null}
          {offers.map((o) => (
            <OfferCard
              key={o.tripID}
              haul={o}
              miles={milesToPickup[o.tripID]}
              busy={acceptingID === o.tripID}
              disabled={acceptingID !== null}
              onAccept={() => accept(o)}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function OfferCard({ haul: o, miles, busy, disabled, onAccept }: {
  haul: Trip;
  miles: number | null | undefined;
  busy: boolean;
  disabled: boolean;
  onAccept: () => void;
}) {
  const rate = o.payout != null && o.distance ? o.payout / o.distance : null;
  return (
    <Card>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <RemoteImage uri={o.cargoPhoto} style={{ width: 92, height: 92, borderRadius: 12 }} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontSize: 24, fontWeight: '900', color: colors.ink }}>{money(o.payout)}</Text>
          <T bold numberOfLines={2}>{o.cargo || 'Item'}</T>
          {o.code ? <T small muted>#{o.code}</T> : null}
        </View>
      </Row>
      <View style={{ gap: 2 }}>
        <T small>
          <T small bold>{miles === undefined ? '…' : miles === null ? '—' : `${miles.toFixed(1)} mi`}</T> to pickup
        </T>
        <T small>
          <T small bold>{o.distance != null ? `${o.distance.toFixed(1)} mi` : '…'}</T> haul
          {rate != null ? ` · ${money(rate)}/mi` : ''}
        </T>
        <T small muted>{routeLabel(o.from, o.to)}</T>
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <Badge text="ASAP" color={colors.success} bg={colors.successSoft} />
        <T small muted>posted {timeAgo(o.requestedAt)}</T>
      </Row>
      <Button title="Accept haul" onPress={onAccept} loading={busy} disabled={disabled} />
    </Card>
  );
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <T small style={{ color: ok ? colors.success : colors.muted }}>
      {ok ? '✓' : '○'} {label}
    </T>
  );
}
