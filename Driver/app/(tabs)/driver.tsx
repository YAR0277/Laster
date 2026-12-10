import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  formatDisplayTripID,
  formatTripAddress,
  getAppMessage,
  getMessageCode,
  MESSAGE_CODES,
} from '@laster/common';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { styles as accountStylesCommon } from '../../../Common/src/components/account';
import { styles as commonStyles } from '../../../Common/src/components/common';
import { styles as driverStyles } from '../../components/driver';
import { useDriverLocation } from '../../data/driverLocationProvider';
import { useDriver } from '../../data/driverProvider';
import { DEFAULT_TRIP_SEARCH_RADIUS_MILES, getTripSearchRadiusMiles, } from '../../data/settings';
import { useTrip } from '../../data/trip';
import { logDriverEvent } from '../../lib/logging';
import { supabase } from '../../lib/supabase';

const METERS_PER_MILE = 1609.344;
const distanceInMeters = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) => {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadius = 6371000;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export default function DriverScreen() {
  const { trips, setTrips } = useTrip();
  const { driver, loading: driverLoading } = useDriver();
  const { currentLocation,locationPermissionGranted } = useDriverLocation();
  const router = useRouter();
  const [acceptingTripID, setAcceptingTripID] = useState<string | null>(null);
  const [arrivingTripID, setArrivingTripID] = useState<string | null>(null);
  const [withinPickupRange, setWithinPickupRange] = useState(false);
  const [withinDestinationRange, setWithinDestinationRange] = useState(false);  
  const [abortingTripID, setAbortingTripID] = useState<string | null>(null);
  const [pickupLocations, setPickupLocations] = 
    useState<Record<string, { latitude: number; longitude: number }>>({});
  const [tripSearchRadius, setTripSearchRadius] = useState(DEFAULT_TRIP_SEARCH_RADIUS_MILES);
  const [distanceToPickup, setDistanceToPickup] = useState<Record<string, number | null>>({});
  const distanceToPickupRequests = useRef<Set<string>>(new Set());  
  const hasAccount = !driverLoading && driver !== null;
  const accountStatusApproved = driver?.accountStatus === true;

  const activeTrip = trips.find(
    (trip) =>
      trip.status === 'Accepted' ||
      trip.status === 'ArrivedAtPickup'
  );

  // Load pickup coordinates for Requested and active trips.
  const relevantTripIDs = trips
    .filter(
      (trip) =>
        trip.status === 'Requested' ||
        trip.status === 'Accepted' ||
        trip.status === 'ArrivedAtPickup' ||
        trip.status === 'ArrivedAtDestination'
    )
    .map((trip) => trip.tripID);

  const relevantTripIDsKey = relevantTripIDs.join('|');

  const hasAcceptedTrip = trips.some(
    (trip) =>
      trip.status === 'Accepted' ||
      trip.status === 'ArrivedAtPickup' ||
      trip.status === 'ArrivedAtDestination'
  );

  const openGoogleMapsNavigation = async (
    latitude: number | null,
    longitude: number | null
  ) => {
    if (
      latitude == null ||
      longitude == null ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_NAVIGATION_UNAVAILABLE);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    const url =
      'https://www.google.com/maps/dir/?api=1' +
      `&destination=${latitude},${longitude}` +
      '&travelmode=driving&dir_action=navigate';

    try {
      await Linking.openURL(url);
    } catch (error) {
      console.error('Could not open Google Maps:', error);

      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_NAVIGATION_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    }
  };

  useEffect(() => {
    if (!driver || !relevantTripIDsKey) {
      setPickupLocations({});
      return;
    }

    let cancelled = false;

    const loadPickupLocations = async () => {
      const { data, error } = await supabase
        .from('trips')
        .select('trip_id, trip_from_lat, trip_from_lon')
        .in('trip_id', relevantTripIDsKey.split('|'));

      if (cancelled) return;

      if (error) {
        console.error('Pickup location load failed:', error.message);
        setPickupLocations({});
        return;
      }

      const locations: Record<
        string,
        { latitude: number; longitude: number }
      > = {};

      for (const row of data ?? []) {
        if (
          row.trip_from_lat != null &&
          row.trip_from_lon != null
        ) {
          locations[row.trip_id] = {
            latitude: row.trip_from_lat,
            longitude: row.trip_from_lon,
          };
        }
      }

      setPickupLocations(locations);
    };

    void loadPickupLocations();

    return () => {
      cancelled = true;
    };
  }, [driver?.driverID, relevantTripIDsKey]);

  // Determine whether the driver is within 500 meters of the pickup.
  useEffect(() => {
    if (!activeTrip || !currentLocation || activeTrip.status !== 'Accepted') {
      setWithinPickupRange(false);
      return;
    }

    const pickup = pickupLocations[activeTrip.tripID];

    if (!pickup) {
      setWithinPickupRange(false);
      return;
    }

    const distanceToPickupMeters = distanceInMeters(
      currentLocation.latitude,
      currentLocation.longitude,
      pickup.latitude,
      pickup.longitude
    );

    setWithinPickupRange(distanceToPickupMeters <= 500);
  }, [
    activeTrip?.tripID,
    activeTrip?.status,
    currentLocation,
    pickupLocations,
  ]);

  // Determine whether the driver is within 500 meters of the destination.
  useEffect(() => {
    if (
      !activeTrip ||
      activeTrip.status !== 'ArrivedAtPickup' ||
      !currentLocation ||
      activeTrip.toLatitude == null ||
      activeTrip.toLongitude == null
    ) {
      setWithinDestinationRange(false);
      return;
    }

    const distanceToDestinationMeters = distanceInMeters(
      currentLocation.latitude,
      currentLocation.longitude,
      activeTrip.toLatitude,
      activeTrip.toLongitude
    );

    setWithinDestinationRange(distanceToDestinationMeters <= 500);
  }, [
    activeTrip?.tripID,
    activeTrip?.status,
    activeTrip?.toLatitude,
    activeTrip?.toLongitude,
    currentLocation,
  ]);

  // Calculate driving distance to each visible Requested trip once.
  useEffect(() => {
    if (
      !currentLocation ||
      locationPermissionGranted !== true ||
      hasAcceptedTrip
    ) {
      return;
    }

    const requestedTrips = trips.filter(
      (trip) => trip.status === 'Requested'
    );

    for (const trip of requestedTrips) {
      const pickup = pickupLocations[trip.tripID];

      if (
        !pickup ||
        distanceToPickupRequests.current.has(trip.tripID)
      ) {
        continue;
      }

      // Only calculate for trips within the driver's search radius.
      const straightLineDistance = distanceInMeters(
        currentLocation.latitude,
        currentLocation.longitude,
        pickup.latitude,
        pickup.longitude
      );

      if (
        straightLineDistance >
        tripSearchRadius * METERS_PER_MILE
      ) {
        continue;
      }

      // Mark the trip before starting the request so it is attempted only once.
      distanceToPickupRequests.current.add(trip.tripID);

      const calculateDistance = async () => {
        try {
          const coordinates =
            `${currentLocation.longitude},${currentLocation.latitude};` +
            `${pickup.longitude},${pickup.latitude}`;

          const url =
            `https://router.project-osrm.org/route/v1/driving/${coordinates}` +
            '?overview=false&steps=false';

          const response = await fetch(url);

          if (!response.ok) {
            throw new Error('Could not calculate driving distance.');
          }

          const data = await response.json();
          const route = data.routes?.[0];

          if (
            data.code !== 'Ok' ||
            !route ||
            typeof route.distance !== 'number' ||
            !Number.isFinite(route.distance)
          ) {
            throw new Error('No valid driving route was found.');
          }

          // OSRM returns meters; convert to miles.
          const miles = route.distance / METERS_PER_MILE;

          setDistanceToPickup((current) => ({
            ...current,
            [trip.tripID]: miles,
          }));
        } catch (error) {
          console.error(
            `Distance to pickup calculation failed for trip ${trip.tripID}:`,
            error
          );

          setDistanceToPickup((current) => ({
            ...current,
            [trip.tripID]: null,
          }));
        }
      };

      void calculateDistance();
    }
  }, [
    trips,
    pickupLocations,
    currentLocation,
    locationPermissionGranted,
    hasAcceptedTrip,
    tripSearchRadius,
  ]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const loadRadius = async () => {
        if (!driver) return;

        const radius = await getTripSearchRadiusMiles(
          driver.driverID
        );

        if (active) {
          setTripSearchRadius(radius);
        }
      };

      void loadRadius();

      return () => {
        active = false;
      };
    }, [driver?.driverID])
  );

  const acceptTrip = async (tripID: string) => {
    if (
      !hasAccount ||
      !driver ||
      acceptingTripID !== null
    ) {
      return;
    }

    if (!driver.accountStatus) {
      const message = getAppMessage(MESSAGE_CODES.TRIP_ACCOUNT_NOT_APPROVED);
      Alert.alert(message.title, message.message);
      return;
    }

    setAcceptingTripID(tripID);

    try {
      // Confirm location permission.
      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        const message = getAppMessage(MESSAGE_CODES.TRIP_LOCATION_REQUIRED);
        Alert.alert(message.title, message.message);
        return;
      }

      let driverLatitude: number;
      let driverLongitude: number;

      // Reuse the provider's latest valid GPS reading.
      const locationAge = currentLocation
        ? Date.now() - currentLocation.timestamp
        : Infinity;

      if (
        currentLocation &&
        Number.isFinite(currentLocation.latitude) &&
        Number.isFinite(currentLocation.longitude) &&
        locationAge >= 0
      ) {
        driverLatitude = currentLocation.latitude;
        driverLongitude = currentLocation.longitude;

      } else {
        // The cached reading is missing or invalid; get a fresh fix.
        try {
          const position = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });

          driverLatitude = position.coords.latitude;
          driverLongitude = position.coords.longitude;

        } catch (error) {
          console.error('Get current location failed:', error);
          const message = getAppMessage(MESSAGE_CODES.TRIP_LOCATION_ERROR);
          Alert.alert(message.title, message.message);
          return;
        }
      }

      // Load the customer's saved pickup coordinates.
      const { data: tripLocation, error: locationError } =
        await supabase
          .from('trips')
          .select('trip_from_lat, trip_from_lon')
          .eq('trip_id', tripID)
          .eq('status', 'Requested')
          .maybeSingle();
      if (locationError || !tripLocation) {
        const message = getAppMessage(MESSAGE_CODES.TRIP_PICKUP_LOOKUP_FAILED,
          locationError?.message ?? 'Trip not found.');
        Alert.alert(message.title, message.message);
        return;
      }

      if (
        tripLocation.trip_from_lat == null ||
        tripLocation.trip_from_lon == null
      ) {
        const appMessage = getAppMessage(MESSAGE_CODES.TRIP_PICKUP_COORDINATES_MISSING);
        Alert.alert(appMessage.title, appMessage.message);
        return;
      }

      // Calculate driving distance from the driver to the pickup point.
      let arrivalDistance: number;

      try {
        const coordinates =
          `${driverLongitude},${driverLatitude};` +
          `${tripLocation.trip_from_lon},${tripLocation.trip_from_lat}`;

        const url =
          `https://router.project-osrm.org/route/v1/driving/${coordinates}` +
          '?overview=false&steps=false';

        const response = await fetch(url);

        if (!response.ok) {
          throw new Error('Could not calculate driving distance.');
        }

        const data = await response.json();
        const route = data.routes?.[0];

        if (
          data.code !== 'Ok' ||
          !route ||
          typeof route.distance !== 'number' ||
          !Number.isFinite(route.distance)
        ) {
          throw new Error('No valid driving route was found.');
        }

        // OSRM returns meters; convert to miles.
        arrivalDistance = route.distance / METERS_PER_MILE;
      } catch (error) {
        const appMessage = getAppMessage(
          MESSAGE_CODES.TRIP_ARRIVAL_DISTANCE_ERROR,
          error instanceof Error ? error.message: undefined
        );
        Alert.alert(appMessage.title, appMessage.message);
        return;
      }
      // The Edge Function authenticates the driver and performs
      // the secure, atomic trip acceptance.
      const { data: acceptance, error } =
        await supabase.functions.invoke('accept-trip', {
          body: {
            tripID,
            driverLatitude,
            driverLongitude,
            arrivalDistance,
          },
        });
        
      if (
        error ||
        acceptance?.error ||
        acceptance?.status !== 'Accepted'
      ) {
        let message =
          acceptance?.error ??
          'The trip could not be accepted. Please refresh and try again.';

        if (error) {
          try {
            const response = error.context;
            if (response && typeof response.json === 'function') {
              const details = await response.json();
              if (typeof details?.error === 'string') {
                message = details.error;
              }
            }
          } catch {
            // Keep the fallback message if the response body is unavailable.
          }
        }

        logDriverEvent('error', 'trip_accept');
        const messageCode = getMessageCode(message);
        const appMessage = getAppMessage(messageCode);
        Alert.alert(
          appMessage.title,
          messageCode === MESSAGE_CODES.TRIP_ACCEPTANCE_FAILED 
          ? message
          : appMessage.message);
        return;
      }

      // Keep the local UI in sync with the database.
      setTrips((currentTrips) =>
        currentTrips.map((trip) =>
          trip.tripID === tripID
            ? {
                ...trip,
                driverID: driver.driverID,
                driverFirstName: driver.firstName,
                truck: `${driver.make} ${driver.model}`,
                truckPhoto: driver.truckPhoto,
                driverLocationAtAcceptance: {
                  lat: driverLatitude,
                  lon: driverLongitude,
                },
                distanceToArrival: arrivalDistance,
                status: 'Accepted',
              }
            : trip
        )
      );
      logDriverEvent('info', 'trip_accept');
    } catch (error) {
      logDriverEvent('error', 'trip_accept');
      const appMessage = getAppMessage(MESSAGE_CODES.TRIP_ACCEPTANCE_UNEXPECTED_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    } finally {
      setAcceptingTripID(null);
    }
  };

  const arriveTrip = async (
    tripID: string,
    expectedStatus: 'ArrivedAtPickup' | 'ArrivedAtDestination'
  ) => {
    const withinRange =
      expectedStatus === 'ArrivedAtPickup'
        ? withinPickupRange
        : withinDestinationRange;

    if (
      !driver ||
      arrivingTripID !== null ||
      !withinRange
    ) {
      return;
    }

    setArrivingTripID(tripID);

    try {
      // Get a fresh location. The Edge Function independently
      // verifies the 500-meter distance to the appropriate location.
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { data, error } = await supabase.functions.invoke(
        'arrive-trip',
        {
          body: {
            tripID,
            driverLatitude: position.coords.latitude,
            driverLongitude: position.coords.longitude,
          },
        }
      );

      if (error || data?.error || data?.status !== expectedStatus) {
        logDriverEvent('error', 'driver_arrival');

        let message =
          data?.error ??
          'Could not report your arrival. Please try again.';

        if (error) {
          try {
            const response = error.context;
            if (response && typeof response.json === 'function') {
              const details = await response.json();
              if (typeof details?.error === 'string') {
                message = details.error;
              }
            }
          } catch {
            // Keep the fallback message.
          }
        }

        const appMessage = getAppMessage(
          MESSAGE_CODES.TRIP_ARRIVAL_NOT_REPORTED,
          message === 'Could not report your arrival. Please try again.'
            ? undefined
            : message
        );

        Alert.alert(appMessage.title, appMessage.message);
        return;
      }

      setTrips((currentTrips) =>
        currentTrips.map((trip) =>
          trip.tripID === tripID
            ? { ...trip, status: expectedStatus }
            : trip
        )
      );

      setWithinPickupRange(false);
      setWithinDestinationRange(false);

      logDriverEvent('info', 'driver_arrival');
    } catch (error) {
      logDriverEvent('error', 'driver_arrival');

      const appMessage = getAppMessage(
        MESSAGE_CODES.TRIP_ARRIVAL_UNEXPECTED_ERROR
      );

      Alert.alert(appMessage.title, appMessage.message);
    } finally {
      setArrivingTripID(null);
    }
  };

  // Automatically report arrival when the driver enters
  // the 500-meter destination range.
  useEffect(() => {
    if (
      activeTrip?.status === 'ArrivedAtPickup' &&
      withinDestinationRange
    ) {
      void arriveTrip(
        activeTrip.tripID,
        'ArrivedAtDestination'
      );
    }
  }, [
    activeTrip?.tripID,
    activeTrip?.status,
    withinDestinationRange,
  ]);

  const abortTrip = async (tripID: string) => {
    if (!driver || abortingTripID !== null) return;

    setAbortingTripID(tripID);

    try {
      const { data, error } = await supabase.functions.invoke(
        'abort-trip-driver',
        {
          body: { tripID },
        }
      );

      if (error || data?.error) {
        console.error(
          'Abort trip error:',
          error?.message ?? data?.error
        );

        const appMessage = getAppMessage(
          MESSAGE_CODES.TRIP_ABORT_FAILED,
          data?.error ?? error?.message ?? 'Please try again.'
        );
        Alert.alert(appMessage.title, appMessage.message);
        return;
      }

      setTrips((currentTrips) =>
        currentTrips.map((trip) =>
          trip.tripID === tripID
            ? {
                ...trip,
                status: 'Requested',
                driverID: null,
                driverFirstName: '',
              }
            : trip
        )
      );
    } catch (error) {
      console.error('Abort trip failed:', error);
      const appMessage = getAppMessage(MESSAGE_CODES.TRIP_ABORT_UNEXPECTED_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    } finally {
      setAbortingTripID(null);
    }
  };

  const visibleTrips = trips.filter((trip) => {
    // Always show the driver's active trip, regardless of distance.
    if (hasAcceptedTrip) {
      return (
        trip.status === 'Accepted' ||
        trip.status === 'ArrivedAtPickup' ||
        trip.status === 'ArrivedAtDestination'
      );
    }

    // Only show Requested trips when the driver's location is available.
    if (
      trip.status !== 'Requested' ||
      locationPermissionGranted !== true ||
      !currentLocation
    ) {
      return false;
    }

    const pickup = pickupLocations[trip.tripID];

    // Trips without pickup coordinates cannot be radius-filtered.
    if (!pickup) return false;

    const distance = distanceInMeters(
      currentLocation.latitude,
      currentLocation.longitude,
      pickup.latitude,
      pickup.longitude
    );

    return distance <= tripSearchRadius * METERS_PER_MILE;
  });

  return (
    <ScrollView
      style={commonStyles.container}
      contentContainerStyle={commonStyles.contentContainer}
    >
      {/* Page Header */}
      <View style={accountStylesCommon.pageHeader}>
        <View style={accountStylesCommon.pageHeaderContent}>
          <View style={accountStylesCommon.pageHeaderText}>
            <Text style={accountStylesCommon.pageSubtitle}>
              {hasAccount ? (
                'Browse available trips'
              ) : (
                <>
                  To view trips{' '}
                  <Text
                    style={accountStylesCommon.accountLink}
                    onPress={() => router.push('/driver_account')}
                  >
                    Log in
                  </Text>
                </>
              )}
            </Text>
          </View>

          <Pressable
            style={accountStylesCommon.accountButton}
            onPress={() => router.push('/driver_account')}
          >
            <MaterialCommunityIcons
              name={hasAccount ? 'account-check' : 'account-outline'}
              size={30}
              color={hasAccount ? '#F59E0B' : '#B8BCC4'}
            />
            {driver && (
              <Text style={accountStylesCommon.accountName}>
                {driver.firstName}
              </Text>
            )}            
          </Pressable>
        </View>
      </View>

      {/* Trip Cards */}
      {visibleTrips.length === 0 ? (
        <View style={driverStyles.tripCard}>
          <Text style={driverStyles.availabilityMessage}>
            {!hasAccount
              ? 'Log in to view available trips.'
              : locationPermissionGranted === false
                ? 'Enable access to phone&apos;s location see nearby trips.'
                : locationPermissionGranted !== true
                  ? 'Getting location...'
                  : `No trips available within ${tripSearchRadius} miles.`}
          </Text>
        </View>
      ) : (
        visibleTrips.map((trip) => (
          <View
            key={trip.tripID}
            style={driverStyles.tripCard}
          >
            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripID}>Trip </Text>
              {formatDisplayTripID(trip.displayTripID)}
            </Text>

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripLabel}>Fare: </Text>
              {trip.fare != null
                ? `$${trip.fare.toFixed(2)}`
                : '...'}
            </Text>

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripLabel}>Payout: </Text>
              {trip.payout != null
                ? `$${trip.payout.toFixed(2)}`
                : '...'}
            </Text>

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripLabel}>Trip Distance: </Text>
              {trip.distance != null
                ? `${trip.distance.toFixed(1)} mi`
                : '...'}
            </Text>

            <Text style={driverStyles.tripText}>
              {(() => {
                const pickupDistance =
                  trip.status === 'Requested'
                    ? distanceToPickup[trip.tripID]
                    : trip.distanceToArrival;

                return (
                  <Text style={driverStyles.tripText}>
                    <Text style={driverStyles.tripLabel}>
                      Distance to Pickup:{' '}
                    </Text>
                    {pickupDistance != null
                      ? `${pickupDistance.toFixed(1)} mi`
                      : '...'}
                  </Text>
                );
              })()}
            </Text>

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripLabel}>Rate: </Text>
              {trip.payout != null &&
              trip.distance != null &&
              trip.distance > 0
                ? `$${(trip.payout / trip.distance).toFixed(2)}/mi`
                : '...'}
            </Text>

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripLabel}>Cargo: </Text>
              {trip.cargo || '...'}
            </Text>

            {trip.cargoPhoto ? (
              <Image
                source={{ uri: trip.cargoPhoto }}
                style={{
                  width: '100%',
                  height: 180,
                  borderRadius: 8,
                  marginTop: 8,
                  marginBottom: 8,
                }}
                resizeMode="cover"
              />
            ) : null}

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripLabel}>From: </Text>
              {formatTripAddress(trip.from)}
            </Text>

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripLabel}>To: </Text>
              {formatTripAddress(trip.to)}
            </Text>

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripLabel}>Customer: </Text>
              {trip.customerFirstName || '...'}
            </Text>

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.tripLabel}>Phone: </Text>
              {trip.phone || '...'}
            </Text>

            <Text style={driverStyles.tripText}>
              <Text style={driverStyles.status}>Status: </Text>
              {trip.status === 'ArrivedAtPickup'
                ? 'Arrived at Pickup'
                : trip.status === 'ArrivedAtDestination'
                  ? 'Arrived at Destination'
                  : trip.status}
            </Text>

            {(
              trip.status === 'Accepted' ||
              trip.status === 'ArrivedAtPickup' ||
              trip.status === 'ArrivedAtDestination'
            ) && (
              <View style={driverStyles.sectionDivider} />
            )}

            {/* Google Maps Navigation */}
            {trip.status === 'Accepted' && (
              <>
                <Pressable
                  style={driverStyles.navigationAction}
                  onPress={() => {
                    const pickup = pickupLocations[trip.tripID];

                    void openGoogleMapsNavigation(
                      pickup?.latitude ?? null,
                      pickup?.longitude ?? null
                    );
                  }}
                >
                  <MaterialCommunityIcons
                    name="navigation"
                    size={18}
                    color="#FFFFFF"
                    style={{ lineHeight: 20 }}
                  />
                  <Text style={driverStyles.navigationLink}>
                    Navigate to Pickup Location
                  </Text>
                </Pressable>

                <View style={driverStyles.sectionDivider} />
              </>
            )}

            {(
              trip.status === 'ArrivedAtPickup' ||
              trip.status === 'ArrivedAtDestination'
            ) && (
              <Pressable
                style={driverStyles.navigationAction}
                onPress={() => {
                  void openGoogleMapsNavigation(
                    trip?.toLatitude ?? null,
                    trip?.toLongitude ?? null
                  );
                }}
              >
                <MaterialCommunityIcons
                  name="navigation"
                  size={18}
                  color="#FFFFFF"
                  style={{ lineHeight: 20 }}
                />
                <Text style={driverStyles.navigationLink}>
                  Navigate to Destination
                </Text>
              </Pressable>
            )}

          {/* Accept Trip */}
          {trip.status === 'Requested' &&
            hasAccount &&
            accountStatusApproved &&
            !hasAcceptedTrip && (
              <Pressable
                style={[
                  driverStyles.acceptButton,
                  acceptingTripID !== null && { opacity: 0.6 },
                ]}
                disabled={acceptingTripID !== null}
                onPress={() => acceptTrip(trip.tripID)}
              >
                <MaterialCommunityIcons
                  name="car-pickup"
                  size={22}
                  color="#FFFFFF"
                />
                <Text style={driverStyles.buttonText}>
                  {acceptingTripID === trip.tripID
                    ? 'Accepting...'
                    : 'Accept'}
                </Text>
              </Pressable>
            )}

            {/* Accepted Trip Actions */}
            {(
              trip.status === 'Accepted' ||
              trip.status === 'ArrivedAtPickup'
            ) && (
              <View style={{ marginTop: 12 }}>
                {trip.status === 'ArrivedAtPickup' || !withinPickupRange ? (
                  <Pressable
                    style={[
                      driverStyles.abortButton,
                      abortingTripID !== null && { opacity: 0.6 },
                    ]}
                    onPress={() => abortTrip(trip.tripID)}
                    disabled={abortingTripID !== null}
                  >
                    <MaterialCommunityIcons
                      name="close-circle"
                      size={22}
                      color="#FFFFFF"
                    />
                    <Text style={driverStyles.buttonText}>
                      {abortingTripID === trip.tripID ? 'Aborting...' : 'Abort'}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    style={[
                      driverStyles.acceptButton,
                      arrivingTripID !== null && { opacity: 0.6 },
                    ]}
                    onPress={() => arriveTrip(trip.tripID, 'ArrivedAtPickup')}
                    disabled={arrivingTripID !== null}
                  >
                    <MaterialCommunityIcons
                      name="map-marker-check"
                      size={22}
                      color="#FFFFFF"
                    />
                    <Text style={driverStyles.buttonText}>
                      {arrivingTripID === trip.tripID ? 'Reporting...' : "I'm here"}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* Arrived Trip Payment Instructions */}
            {trip.status === 'ArrivedAtDestination' && (
              <View style={{ gap: 8 }}>
                <View style={driverStyles.sectionDivider}/>

                {/* Important */}
                <View style={{ gap: 6 }}>
                  <View style={driverStyles.sectionHeader}>
                    <MaterialCommunityIcons
                      name="alert-circle"
                      size={22}
                      color="#F59E0B"
                    />
                    <Text style={driverStyles.tripLabel}>Important</Text>
                  </View>

                  <Text style={driverStyles.tripText}>
                    To initiate your Payout, the customer must press the{' '}
                    <Text style={driverStyles.tripLabel}>Complete Trip</Text> button.
                  </Text>
                </View>

                {/* Tip */}
                <View style={{ gap: 6 }}>
                  <View style={driverStyles.sectionHeader}>
                    <MaterialCommunityIcons
                      name="lightbulb-outline"
                      size={22}
                      color="#16A34A"
                    />
                    <Text style={driverStyles.tripLabel}>Tip</Text>
                  </View>

                  <Text style={driverStyles.tripText}>
                    Ask the customer to press{' '}
                    <Text style={driverStyles.tripLabel}>Complete Trip</Text>
                    {' '}before unloading the cargo.
                  </Text>
                </View>
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}