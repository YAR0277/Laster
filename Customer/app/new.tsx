// Request a haul: what, where, price. Payment is the card saved in Account;
// the server places a hold on it and charges it when the haul is completed.
import { calculateHaversineMeters } from '@laster/common';
import {
  Button,
  Card,
  colors,
  Divider,
  Field,
  H2,
  money,
  Notice,
  PhotoBox,
  Row,
  Screen,
  T,
  WHAT_FITS,
  type PickedPhoto,
} from '@laster/common/ui';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

import { AddressSearch, type Place } from '@/components/AddressSearch';
import { useCustomer } from '@/data/customer';
import { useTrip } from '@/data/trip';
import { callApi } from '@/lib/api';
import { nativeLocationProvider } from '@/lib/location/nativeLocationProvider';
import { osmMappingProvider } from '@/lib/location/osmMappingProvider';
import type { Coordinates } from '@/lib/location/types';
import { appLog, logCustomerEvent } from '@/lib/logging';
import { supabase } from '@/lib/supabase';

const REQUEST_TIMEOUT_MS = 15_000;
// A pickup taken from GPS is checked again if it is older than this...
const GPS_AGE_LIMIT_MS = 60 * 1000;
// ...and replaced if the phone has moved at least this far since.
const GPS_MOVE_LIMIT_METERS = 500;

function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  return run(controller.signal)
    .catch((e) => {
      if (controller.signal.aborted) throw new Error('The connection timed out. Check your connection and try again.');
      throw e;
    })
    .finally(() => clearTimeout(timer));
}

export default function RequestHaul() {
  const { customer } = useCustomer();
  const { refreshTrips } = useTrip();

  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [what, setWhat] = useState('');
  const [here, setHere] = useState<Coordinates | null>(null);
  const [pickup, setPickup] = useState<Place | null>(null);
  const pickupFromGps = useRef<{ at: number } | null>(null);
  const [dropoff, setDropoff] = useState<Place | null>(null);

  // The price for the current pickup and drop-off; `key` tells which addresses it belongs to.
  type Quote = { key: string; miles?: number; fare?: number; error?: string };
  const [quote, setQuote] = useState<Quote | null>(null);
  const quoteKey = pickup && dropoff ? `${pickup.latitude},${pickup.longitude}|${dropoff.latitude},${dropoff.longitude}` : null;
  const current = quote && quote.key === quoteKey ? quote : null;
  const miles = current?.miles ?? null;
  const fare = current?.fare ?? null;
  const quoteError = current?.error ?? null;
  const quoting = quoteKey !== null && current === null;
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);

  const hasCard = !!customer?.paymentMethodLast4;
  const mapRef = useRef<MapView>(null);

  // Pickup starts at the phone's location.
  const locateMe = useCallback(async () => {
    try {
      const coords = await nativeLocationProvider.getCurrentLocationLatLon();
      setError(null);
      setHere(coords);
      const address = await osmMappingProvider.doReverseGeocode(coords).catch(() => null);
      pickupFromGps.current = { at: Date.now() };
      setPickup({ address: address ?? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`, ...coords });
    } catch (e) {
      appLog.warn('Could not get current location:', e);
      setError('Turn on location so we can find your pickup address, or search for it.');
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void locateMe(), 0);
    return () => clearTimeout(t);
  }, [locateMe]);

  // Live price.
  useEffect(() => {
    if (!pickup || !dropoff || !quoteKey) return;
    let stale = false;
    (async () => {
      try {
        const route = await withTimeout((signal) => osmMappingProvider.calcRouteDistance(pickup, dropoff, signal));
        if (!route) throw new Error('No driving route was found between these addresses.');
        const mi = route.distanceMeters / 1609.344;
        const { data, error: fareError } = await withTimeout(async (signal) =>
          await supabase.rpc('quote_fare', { p_miles: mi }).abortSignal(signal)
        );
        const value = Number(data);
        if (fareError || data === null || !Number.isFinite(value)) throw new Error('Could not calculate the price.');
        if (!stale) setQuote({ key: quoteKey, miles: mi, fare: value });
      } catch (e) {
        appLog.error('Route or fare calculation failed:', e);
        if (!stale) setQuote({ key: quoteKey, error: e instanceof Error ? e.message : 'Could not calculate the price.' });
      }
    })();
    return () => {
      stale = true;
    };
  }, [pickup, dropoff, quoteKey]);

  // Keep both pins in view.
  useEffect(() => {
    if (!pickup || !dropoff) return;
    mapRef.current?.fitToCoordinates([pickup, dropoff], {
      edgePadding: { top: 40, right: 40, bottom: 40, left: 40 },
      animated: true,
    });
  }, [pickup, dropoff]);

  const missing = [
    !photo && 'a photo',
    what.trim().length < 2 && 'what it is',
    !pickup && 'the pickup address',
    !dropoff && 'the drop-off address',
  ].filter(Boolean) as string[];

  const submit = async () => {
    setError(null);
    if (!customer) return setError('Log in or open an account to request a haul.');
    if (!hasCard) return setError('Add a payment card in Account first.');
    if (!customer.phone?.trim()) return setError('Add your phone number in Account so your driver can reach you.');
    if (missing.length) return setError(`Please add ${missing.join(', ')}.`);
    if (miles == null || fare == null) return setError('Wait for the price, then request the haul.');

    try {
      // A GPS pickup must still be where the phone is.
      if (pickupFromGps.current && Date.now() - pickupFromGps.current.at >= GPS_AGE_LIMIT_MS) {
        setStep('Checking your location…');
        const now = await nativeLocationProvider.getCurrentLocationLatLon();
        const moved = calculateHaversineMeters(pickup!.latitude, pickup!.longitude, now.latitude, now.longitude);
        if (moved >= GPS_MOVE_LIMIT_METERS) {
          await locateMe();
          return setError('You have moved since we found your pickup. Check the pickup address and price, then request again.');
        }
        pickupFromGps.current = { at: Date.now() };
      }

      setStep('Uploading photo…');
      const bytes = await new File(photo!.uri).arrayBuffer();
      const fileName = `${uuidv4()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from('cargo-photos')
        .upload(fileName, bytes, { contentType: 'image/jpeg', upsert: false });
      if (uploadError) throw new Error(`The photo could not be uploaded: ${uploadError.message}`);
      const photoUrl = supabase.storage.from('cargo-photos').getPublicUrl(fileName).data.publicUrl;

      setStep('Requesting your haul…');
      const result = await callApi<{ trip: { trip_id: string } }>('request_haul', {
        from: pickup!.address,
        to: dropoff!.address,
        cargo: what.trim(),
        cargoPhoto: photoUrl,
        firstName: customer.firstName,
        phone: customer.phone,
        payment: customer.payment,
        fromLatitude: pickup!.latitude,
        fromLongitude: pickup!.longitude,
        toLatitude: dropoff!.latitude,
        toLongitude: dropoff!.longitude,
      });
      logCustomerEvent('info', 'trip_request');
      await refreshTrips();
      router.replace(`/haul/${result.trip.trip_id}`);
    } catch (e) {
      logCustomerEvent('error', 'trip_request');
      setError(e instanceof Error ? e.message : 'The haul could not be requested. Please try again.');
    } finally {
      setStep(null);
    }
  };

  return (
    <Screen edges={[]}>
      <Card>
        <H2>1. What</H2>
        <PhotoBox label="Photo of the item" photo={photo} onPick={setPhoto} />
        <Field label="What is it?" value={what} onChangeText={setWhat} placeholder="e.g. Grey 3-seat sofa" maxLength={200} />
        <Notice text={WHAT_FITS} />
      </Card>

      <Card>
        <H2>2. Where</H2>
        <AddressSearch
          label="Pickup"
          value={pickup}
          onChange={(p) => {
            pickupFromGps.current = null;
            setPickup(p);
          }}
          near={here}
          onUseMyLocation={locateMe}
        />
        <Divider />
        <AddressSearch label="Drop-off" value={dropoff} onChange={setDropoff} near={pickup ?? here} placeholder="Where to?" />
        {pickup && dropoff ? (
          <View style={{ height: 180, borderRadius: 12, overflow: 'hidden' }}>
            <MapView
              ref={mapRef}
              style={{ flex: 1 }}
              initialRegion={{ latitude: pickup.latitude, longitude: pickup.longitude, latitudeDelta: 0.2, longitudeDelta: 0.2 }}
              scrollEnabled={false}
              zoomEnabled={false}
            >
              <Marker coordinate={pickup} title="Pickup" pinColor="green" />
              <Marker coordinate={dropoff} title="Drop-off" pinColor="orange" />
            </MapView>
          </View>
        ) : null}
      </Card>

      <Card>
        <H2>Price</H2>
        {fare != null && miles != null ? (
          <View style={{ gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T muted>Distance</T>
              <T>{miles.toFixed(1)} mi</T>
            </Row>
            <Divider />
            <Row style={{ justifyContent: 'space-between' }}>
              <T bold style={{ fontSize: 18 }}>Total</T>
              <T bold style={{ fontSize: 18 }}>{money(fare)}</T>
            </Row>
            <T small muted>
              We place a hold on your card now and charge it only when you complete the haul. You can cancel free until a driver accepts.
            </T>
          </View>
        ) : quoting ? (
          <T muted>Calculating…</T>
        ) : quoteError ? (
          <Notice kind="danger" text={quoteError} />
        ) : (
          <T muted>Add both addresses to see your price.</T>
        )}
        <Divider />
        {hasCard ? (
          <T small muted>Paying with {customer?.payment}</T>
        ) : (
          <View style={{ gap: 8 }}>
            <Notice kind="warn" text={customer ? 'Add a payment card once in Account. You won’t need to enter it again.' : 'Log in or open an account to request a haul.'} />
            <Button small kind="secondary" title={customer ? 'Add a card' : 'Log in or open account'} onPress={() => router.push('/account')} />
          </View>
        )}
      </Card>

      {error ? <Notice kind="danger" text={error} /> : null}
      {step ? <T center muted>{step}</T> : null}
      <Button
        title={fare != null ? `Request haul · ${money(fare)}` : 'Request haul'}
        onPress={submit}
        disabled={fare == null || !!step}
        loading={!!step}
      />
      <T small center style={{ color: colors.faint }}>By requesting you agree to Laster’s terms of service.</T>
    </Screen>
  );
}
