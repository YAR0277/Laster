import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  formatTripAddress,
  getAppMessage,
  MESSAGE_CODES,
} from '@laster/common';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View
} from 'react-native';
import 'react-native-get-random-values';
import { SafeAreaView } from 'react-native-safe-area-context';
import { v4 as uuidv4 } from 'uuid';
import { styles as accountStylesCommon } from '../../../Common/src/components/account';
import { styles as commonStyles } from '../../../Common/src/components/common';
import {
  calculateHaversineMeters,
  calculateHaversineMiles,
} from '../../../Common/src/utils/distance';
import { styles as customerStyles } from '../../components/customer';
import CustomerAccountButton from '../../components/CustomerAccountButton';
import { useAuth } from '../../data/auth';
import { useCustomer } from '../../data/customer';
import { Trip, useTrip } from '../../data/trip';
import { nativeLocationProvider } from '../../lib/location/nativeLocationProvider';
import { osmMappingProvider } from '../../lib/location/osmMappingProvider';
import type { Coordinates } from '../../lib/location/types';
import { appLog, logCustomerEvent } from '../../lib/logging';
import { supabase } from '../../lib/supabase';

const ROUTE_REQUEST_TIMEOUT_MS = 15_000;
const ORIGIN_AGE_LIMIT_MS = 60 * 1000;
const ORIGIN_DISTANCE_LIMIT_METERS = 500;
const ROUTE_CONNECTION_TIMEOUT_MESSAGE =
  getAppMessage(MESSAGE_CODES.CUSTOMER_ROUTE_CONNECTION_TIMEOUT).message;

// Persists while the app's JavaScript runtime remains running.
// A full app restart resets this flag.
let routeConnectionFailedThisSession = false;

export default function RenterScreen() {
  const [to, setTo] = useState('');
  const [cargo, setCargo] = useState('');
  const [cargoPhoto, setCargoPhoto] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);
  const restoredTripIDRef = useRef<string | null>(null);  
  const [cameraPermission, requestCameraPermission] =
    useCameraPermissions();
  const [cameraVisible, setCameraVisible] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);  
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [payment, setPayment] = useState('');
  const [currentTripID, setCurrentTripID] = useState<string | null>(null);
  const [currentTripRestored, setCurrentTripRestored] = useState(false);
  const { trips, setTrips, liveDriverLocation } = useTrip();
  const { customer } = useCustomer();
  const currentTripStorageKey = customer?.customerID ? `laster_current_trip_id_${customer.customerID}`: null;
  const { user: supabaseAuthUser } = useAuth();

  const [rating, setRating] = useState<number | null>(null);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [originLocation, setOriginLocation] = useState<Coordinates | null>(null);
  const [originLocationTimestamp, setOriginLocationTimestamp] = useState<number | null>(null);
  const [resolvingOrigin, setResolvingOrigin] = useState(false);
  const [toLocation, setToLocation] = useState<Coordinates | null>(null);
  const [resolvingDestination, setResolvingDestination] = useState(false);
  const [requestingTrip, setRequestingTrip] = useState(false);
  const [completingTrip, setCompletingTrip] = useState(false);
  const [abortingTrip, setAbortingTrip] = useState(false);
  const [routeDistance, setRouteDistance] = useState<number | null>(null);
  const [routeFare, setRouteFare] = useState<number | null>(null);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [appIsActive, setAppIsActive] = useState(AppState.currentState === 'active');
  const [highlightMiles, setHighlightMiles] = useState(false);

  useEffect(() => {
    if (!liveDriverLocation) return;

    setHighlightMiles(true);

    const timeout = setTimeout(() => {
      setHighlightMiles(false);
    }, 700);

    return () => clearTimeout(timeout);
  }, [liveDriverLocation]);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextAppState) => {
        setAppIsActive(nextAppState === 'active');
      }
    );

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!appIsActive || currentTripID !== null) {
      setCalculatingRoute(false);
      return;
    }

    if (routeConnectionFailedThisSession) {
      setCalculatingRoute(false);
      setRouteError(ROUTE_CONNECTION_TIMEOUT_MESSAGE);
      return;
    }

    if (!originLocation || !toLocation) {
      setCalculatingRoute(false);
      setRouteError(null);
      return;
    }

    let cancelled = false;
    let activeController: AbortController | null = null;

    const runWithTimeout = async <T,>(
      request: (signal: AbortSignal) => Promise<T>
    ): Promise<T> => {
      const controller = new AbortController();
      activeController = controller;

      let timedOut = false;

      const timeoutID = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, ROUTE_REQUEST_TIMEOUT_MS);

      try {
        const result = await request(controller.signal);

        if (timedOut) {
          const timeoutError = new Error('Route request timed out.');
          timeoutError.name = 'TimeoutError';
          throw timeoutError;
        }

        return result;
      } catch (error) {
        if (timedOut) {
          const timeoutError = new Error('Route request timed out.');
          timeoutError.name = 'TimeoutError';
          throw timeoutError;
        }

        throw error;
      } finally {
        clearTimeout(timeoutID);

        if (activeController === controller) {
          activeController = null;
        }
      }
    };

    const calculateRoute = async () => {
      setCalculatingRoute(true);
      setRouteDistance(null);
      setRouteFare(null);
      setRouteError(null);

      try {
        // Calculate driving distance (15-second timeout).
        const route = await runWithTimeout((signal) =>
          osmMappingProvider.calcRouteDistance(
            originLocation,
            toLocation,
            signal
          )
        );

        if (cancelled) return;

        if (!route) {
          setRouteError('Route not found.');
          return;
        }

        const miles = route.distanceMeters / 1609.344;
        setRouteDistance(miles);

        // Calculate estimated fare (15-second timeout).
        const { data: fareResult, error: fareError } =
          await runWithTimeout(async (signal) =>
            await supabase
              .rpc('quote_fare', { p_miles: miles })
              .abortSignal(signal)
          );

        if (cancelled) return;

        const fare = Number(fareResult);
        if (fareError || fareResult === null || !Number.isFinite(fare)) {
          throw new Error('Fare calculation failed.');
        }

        setRouteFare(fare);

      } catch (error) {
        if (cancelled) return;

        appLog.error('Route or fare calculation failed:', error);

        if (
          error instanceof Error &&
          error.name === 'TimeoutError'
        ) {
          routeConnectionFailedThisSession = true;
          setRouteError(ROUTE_CONNECTION_TIMEOUT_MESSAGE);
        } else {
          setRouteError('Unable to calculate the route or fare.');
        }
      } finally {
        if (!cancelled) {
          setCalculatingRoute(false);
        }
      }
    };

    void calculateRoute();

    return () => {
      cancelled = true;
      activeController?.abort();
    };
  }, [originLocation, toLocation, currentTripID, appIsActive]);

  useEffect(() => {
    let cancelled = false;

    setCurrentTripRestored(false);

    if (!currentTripStorageKey) {
      setCurrentTripID(null);
      return () => {
        cancelled = true;
      };
    }

    const restoreCurrentTrip = async () => {
      try {
        const storedTripID = await AsyncStorage.getItem(
          currentTripStorageKey
        );

        if (!cancelled) {
          setCurrentTripID(storedTripID);
        }
      } catch (error) {
        appLog.warn('Could not restore current trip:', error);

        if (!cancelled) {
          setCurrentTripID(null);
        }
      } finally {
        if (!cancelled) {
          setCurrentTripRestored(true);
        }
      }
    };

    void restoreCurrentTrip();

    return () => {
      cancelled = true;
    };
  }, [currentTripStorageKey]);

  useEffect(() => {
    if (
      !currentTripRestored ||
      !currentTripStorageKey ||
      trips.length === 0
    ) {
      return;
    }

    // Keep the saved trip if it still exists.
    if (currentTripID && trips.some(
      (trip) => trip.tripID === currentTripID
    )) {
      return;
    }

    // Otherwise, find the newest active trip.
    const activeTrip = trips
      .filter(
        (trip) =>
          trip.status === 'Requested' ||
          trip.status === 'Accepted' ||
          (
            trip.status === 'ArrivedAtPickup' ||
            trip.status === 'ArrivedAtDestination'
          )
      )
      .sort(
        (a, b) =>
          new Date(b.requestedAt).getTime() -
          new Date(a.requestedAt).getTime()
      )[0];

    if (!activeTrip) {
      return;
    }

    setCurrentTripID(activeTrip.tripID);

    void AsyncStorage.setItem(
      currentTripStorageKey,
      activeTrip.tripID
    ).catch((error) => {
      appLog.warn('Could not save restored trip ID:', error);
    });
  }, [
    currentTripRestored,
    currentTripStorageKey,
    currentTripID,
    trips,
  ]);

  const currentTrip = trips.find(
    (trip) => trip.tripID === currentTripID
  );
  
  const liveDistanceToArrival =
    currentTrip?.status === 'Accepted' &&
    liveDriverLocation &&
    currentTrip.tripFromLat != null &&
    currentTrip.tripFromLon != null
      ? calculateHaversineMiles(
          liveDriverLocation.latitude,
          liveDriverLocation.longitude,
          currentTrip.tripFromLat,
          currentTrip.tripFromLon
        )
      : null;

  if (currentTrip?.status === 'Accepted') {
    appLog.log(
      'Customer distance calculation:',
      'Driver:', liveDriverLocation,
      'Pickup latitude:', currentTrip.tripFromLat,
      'Pickup longitude:', currentTrip.tripFromLon,
      'Distance:', liveDistanceToArrival
    );
  }      

  useEffect(() => {
    if (currentTrip) {
      if (restoredTripIDRef.current === currentTrip.tripID) {
        return;
      }
      restoredTripIDRef.current = currentTrip.tripID;

      // Restore the active trip.
      setTo(currentTrip.to);
      setToLocation(
        currentTrip.toLatitude != null &&
        currentTrip.toLongitude != null
          ? {
              latitude: currentTrip.toLatitude,
              longitude: currentTrip.toLongitude,
            }
          : null
      );

      setCargo(currentTrip.cargo);
      setCargoPhoto(currentTrip.cargoPhoto || null);

      setFirstName(currentTrip.customerFirstName);
      setPhone(currentTrip.phone);
      setPayment(currentTrip.payment);

      setRouteDistance(currentTrip.distance ?? null);
      setRouteFare(currentTrip.fare ?? null);

      return;
    }

    restoredTripIDRef.current = null;

    // No active trip: clear rental-specific fields.
    setTo('');
    setToLocation(null);
    setCargo('');
    setCargoPhoto(null);

    setRouteDistance(null);
    setRouteFare(null);
    setRouteError(null);

    // Populate account fields for the logged-in customer.
    setFirstName(customer?.firstName ?? '');
    setPhone(customer?.phone ?? '');
    setPayment(customer?.payment ?? '');

  }, [currentTrip, customer]);

  useEffect(() => {
    if (customer && !currentTrip) {
      setFirstName(customer.firstName);
      setPhone(customer.phone);
      setPayment(customer.payment);
    }

    if (!customer && !currentTrip) {
      setFirstName('');
      setPhone('');
      setPayment('');
    }    
  }, [customer, currentTrip]);  

  const resolveDestination = async (): Promise<Coordinates | null> => {
    const address = to.trim();

    if (routeConnectionFailedThisSession) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ROUTE_CONNECTION_TIMEOUT);
      Alert.alert(appMessage.title, appMessage.message);
      return null;
    }

    if (!address) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_DESTINATION_REQUIRED);
      Alert.alert(appMessage.title, appMessage.message);
      return null;
    }

    setResolvingDestination(true);

    try {
      const result = await osmMappingProvider.doGeocode(address);            
      if (!result) {
        logCustomerEvent('error', 'destination_search');
        const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_DESTINATION_NOT_FOUND);
        Alert.alert(appMessage.title, appMessage.message);
        return null;
      }

      setTo(result.formattedAddress);
      setToLocation(result.coordinates);
      logCustomerEvent('info', 'destination_search');

      return result.coordinates;
    } catch (error) {
      logCustomerEvent('error', 'destination_search');

      if (
        error instanceof Error &&
        error.name === 'TimeoutError'
      ) {
        routeConnectionFailedThisSession = true;

        const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ROUTE_CONNECTION_TIMEOUT);
        Alert.alert(appMessage.title, appMessage.message);
      } else {
        const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_DESTINATION_LOOKUP_ERROR);
        Alert.alert(appMessage.title, appMessage.message);
      }

      return null;
    } finally {
      setResolvingDestination(false);
    }
  };

  const resolveOrigin = async (): Promise<Coordinates | null> => {
    if (!supabaseAuthUser || !customer) {
      return null;
    }

    setResolvingOrigin(true);

    try {
      const coordinates =
        await nativeLocationProvider.getCurrentLocationLatLon();

      setOriginLocation(coordinates);
      setOriginLocationTimestamp(Date.now());

      return coordinates;
    } catch (error) {
      appLog.warn('Could not get current location:', error);

      const message = getAppMessage(
        MESSAGE_CODES.CUSTOMER_LOCATION_REQUIRED
      );

      Alert.alert(message.title, message.message);

      return null;
    } finally {
      setResolvingOrigin(false);
    }
  };

  const pickCargoPhoto = async () => {
    try {
      if (!cameraPermission?.granted) {
        const permission = await requestCameraPermission();

        if (!permission.granted) {
          const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_CAMERA_PERMISSION_REQUIRED);
          Alert.alert(appMessage.title, appMessage.message);
          return;
        }
      }

      setCameraReady(false);
      setCameraVisible(true);

    } catch (error) {
      appLog.error('Cargo camera permission error:', error);
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_CAMERA_ACCESS_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    }
  };

  const takeCargoPhoto = async () => {
    if (!cameraReady || !cameraRef.current) return;

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
      });

      if (photo?.uri) {
        setCargoPhoto(photo.uri);
        setCameraVisible(false);
      }
    } catch (error) {
      appLog.error('Cargo photo capture error:', error);
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_CARGO_PHOTO_CAPTURE_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    }
  };

  const status = currentTrip?.status ?? 'Not submitted';
  const router = useRouter();

  const requestTrip = async () => {
    if (requestingTrip) return;

    if (!supabaseAuthUser || !customer) {
      const message = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_REQUIRED);
      Alert.alert(
        message.title,
        message.message,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Login / Account',
            onPress: () => router.push('/customer_account?mode=default'),
          },
        ],
      );
      return;
    }

    // Required rental information
    if (!to.trim() || !cargo || !firstName || !phone || !payment) {
      const message = getAppMessage(MESSAGE_CODES.CUSTOMER_TRIP_MISSING_INFORMATION);
      Alert.alert(message.title, message.message);
      return;
    }

    if (!originLocation || originLocationTimestamp === null) {
      const message = getAppMessage(MESSAGE_CODES.CUSTOMER_PICKUP_LOCATION_REQUIRED);
      Alert.alert(message.title, message.message);
      return;
    }

    if (!toLocation) {
      const message = getAppMessage(MESSAGE_CODES.CUSTOMER_DESTINATION_NOT_LOCATED);
      Alert.alert(message.title, message.message);
      return;
    }

    const pickupLocation = originLocation;
    const pickupTimestamp = originLocationTimestamp;

    setRequestingTrip(true);

    try {
      const destinationCoordinates = toLocation;

      // Check the age of the original pickup position.
      const locationAge = Date.now() - pickupTimestamp;

      if (locationAge >= ORIGIN_AGE_LIMIT_MS) {
        let pickupLocationRefreshed: Coordinates;

        try {
          pickupLocationRefreshed =
            await nativeLocationProvider.getCurrentLocationLatLon();
        } catch (error) {
          appLog.warn('Could not refresh pickup location:', error);

          const message = getAppMessage(
            MESSAGE_CODES.CUSTOMER_LOCATION_REQUIRED
          );

          Alert.alert(message.title, message.message);
          return;
        }

        const distanceMeters = calculateHaversineMeters(
          pickupLocation.latitude,
          pickupLocation.longitude,
          pickupLocationRefreshed.latitude,
          pickupLocationRefreshed.longitude
        );

        if (distanceMeters >= ORIGIN_DISTANCE_LIMIT_METERS) {
          // Save the new position for the next trip.
          setOriginLocation(pickupLocationRefreshed);
          setOriginLocationTimestamp(Date.now());

          const message = getAppMessage(MESSAGE_CODES.CUSTOMER_PICKUP_LOCATION_CHANGED);

          Alert.alert(
            message.title,
            message.message,
            [
              {
                text: 'OK',
                onPress: () => {
                  void startNewTrip();
                },
              },
            ]
          );

          return;
        }
      }

      // Verify that the route and fare have been calculated.
      if (routeDistance === null || routeFare === null) {
        const message = getAppMessage(MESSAGE_CODES.CUSTOMER_ROUTE_NOT_READY);
        Alert.alert(message.title, message.message);        
        return;
      }

      let cargoPhotoUrl = '';

      if (cargoPhoto) {
        const file = new File(cargoPhoto);
        const arrayBuffer = await file.arrayBuffer();

        const fileName = `${uuidv4()}.jpg`;

        const { error: uploadError } = await supabase.storage
          .from('cargo-photos')
          .upload(fileName, arrayBuffer, {
            contentType: 'image/jpeg',
            upsert: false,
          });

        if (uploadError) {
          logCustomerEvent('error', 'trip_request');
          const message = getAppMessage(MESSAGE_CODES.CUSTOMER_CARGO_PHOTO_UPLOAD_ERROR,uploadError.message);
          Alert.alert(message.title, message.message);
          return;
        }

        const { data } = supabase.storage
          .from('cargo-photos')
          .getPublicUrl(fileName);

        cargoPhotoUrl = data.publicUrl;
      }

      const pickupAddress = await osmMappingProvider.doReverseGeocode({
        latitude: pickupLocation.latitude,
        longitude: pickupLocation.longitude,
      });

      if (!pickupAddress) {
        throw new Error('Could not determine the pickup address.');
      }

      const { data: result, error } = await supabase.functions.invoke(
        'api?action=request_haul',
        {
          body: {
            from: pickupAddress,
            to,
            cargo,
            cargoPhoto: cargoPhotoUrl,
            firstName,
            phone,
            payment,
            fromLatitude: pickupLocation.latitude,
            fromLongitude: pickupLocation.longitude,
            toLatitude: destinationCoordinates.latitude,
            toLongitude: destinationCoordinates.longitude,
          },
        },
      );

      if (error || !result?.trip) {
        logCustomerEvent('error', 'trip_request');
        const message = getAppMessage(MESSAGE_CODES.CUSTOMER_TRIP_REQUEST_ERROR,
          result?.error ?? error?.message ?? 'Unknown error');
        Alert.alert(message.title, message.message);
        return;
      }

      const savedTrip = result.trip;

      const newTrip: Trip = {
        tripID: savedTrip.trip_id,
        displayTripID: savedTrip.display_trip_id,
        customerID: savedTrip.customer_id,
        driverID: savedTrip.driver_id,
        customerFirstName: savedTrip.customer_first_name,
        driverFirstName: savedTrip.driver_first_name,
        truck: savedTrip.truck,
        truckPhoto: savedTrip.truck_photo,
        from: savedTrip.from_location,
        to: savedTrip.to_location,
        tripFromLat: null,
        tripFromLon: null,
        toLatitude: savedTrip.trip_to_lat,
        toLongitude: savedTrip.trip_to_lon,        
        cargo: savedTrip.cargo,
        cargoPhoto: savedTrip.cargo_photo,
        phone: savedTrip.phone,
        payment: savedTrip.payment,
        distance: savedTrip.distance,
        distanceToArrival: savedTrip.distance_to_arrival,
        fare: savedTrip.fare,
        payout: savedTrip.payout,
        requestedAt: savedTrip.requested_at,
        completedAt: savedTrip.completed_at,
        status: savedTrip.status,
        driverRating: null,
        driverLocationAtAcceptance: null,
      };

      // Keep the local context in sync with the saved database record.
      setTrips((currentTrips) => [
        ...currentTrips,
        newTrip,
      ]);

      setCurrentTripID(newTrip.tripID);
      setRouteDistance(Number(newTrip.distance));
      setRouteFare(Number(newTrip.fare));

      if (currentTripStorageKey) {
        await AsyncStorage.setItem(currentTripStorageKey,newTrip.tripID,);
      }

      const message = getAppMessage(MESSAGE_CODES.CUSTOMER_TRIP_REQUESTED,
        `Fare: $${Number(newTrip.fare).toFixed(2)}`);
      Alert.alert(message.title, message.message);
      logCustomerEvent('info', 'trip_request');
    } catch (error) {
      logCustomerEvent('error', 'trip_request');
      const message = getAppMessage(MESSAGE_CODES.CUSTOMER_TRIP_REQUEST_UNEXPECTED_ERROR);
      Alert.alert(message.title, message.message);
    } finally {
      setRequestingTrip(false);
    }      
  };

  const completeTrip = async () => {
    if (!currentTripID || completingTrip) return;

    setCompletingTrip(true);

    try {
      const { data, error } = await supabase.functions.invoke('api?action=complete_haul', {
        body: { tripID: currentTripID },
      });

      if (error || data?.error) {
        logCustomerEvent('error', 'trip_complete');
        const message = getAppMessage(MESSAGE_CODES.CUSTOMER_TRIP_COMPLETION_ERROR,
          error?.message ?? 'Please try again.');
        Alert.alert(message.title, message.message);
        return;
      }

      setTrips((currentTrips) =>
        currentTrips.map((trip) =>
          trip.tripID === currentTripID ? { ...trip, status: 'Completed' } : trip
        )
      );
      logCustomerEvent('info', 'trip_complete');
    } catch (error) {
      logCustomerEvent('error', 'trip_complete');
      const message = getAppMessage(MESSAGE_CODES.CUSTOMER_TRIP_COMPLETION_UNEXPECTED_ERROR);
      Alert.alert(message.title, message.message);
    } finally {
      setCompletingTrip(false);
    }
  };

  const abortTrip = async () => {
    if (!currentTripID || currentTrip?.status !== 'Requested' || abortingTrip) return;

    setAbortingTrip(true);

    try {
      const { data, error } = await supabase.functions.invoke('api?action=cancel_haul', {
        body: { tripID: currentTripID },
      });

      if (error || data?.error) {
        appLog.error('Abort trip error:', error?.message ?? data?.error);
        const message = getAppMessage(MESSAGE_CODES.CUSTOMER_TRIP_ABORT_ERROR,
          error?.message ?? 'Please try again.');
        Alert.alert(message.title, message.message);
        return;
      }

      setTrips((currentTrips) =>
        currentTrips.map((trip) =>
          trip.tripID === currentTripID ? { ...trip, status: 'Aborted' } : trip
        )
      );
    } catch (error) {
      appLog.error('Abort trip failed:', error);
      const message = getAppMessage(MESSAGE_CODES.CUSTOMER_TRIP_ABORT_UNEXPECTED_ERROR);
      Alert.alert(message.title, message.message);
    } finally {
      setAbortingTrip(false);
    }
  };

  const startNewTrip = async () => {
    setCurrentTripID(null);

    if (currentTripStorageKey) {
      await AsyncStorage.removeItem(currentTripStorageKey);
    }

    // Keep the customer's starting location and logged-in profile/payment
    // details for the next trip. Only clear trip-specific destination/cargo data.
    setTo('');
    setToLocation(null);
    setRouteFare(null);
    setRouteDistance(null);
    setCargo('');
    setCargoPhoto(null);
    setRating(null);
    setRatingSubmitted(false);
  };

  const submitRating = async () => {
    if (rating === null || !currentTrip) {
      return;
    }

    if (!currentTrip.tripID) {
      return;
    }

    const { error } = await supabase.rpc(
      'submit_driver_rating',
      {
        p_trip_id: currentTrip.tripID,
        p_rating: rating,
      }
    );

    if (error) {
      appLog.error('Driver rating submission error:',error.message);
      return;
    }

    setRatingSubmitted(true);
    startNewTrip();
  };

  const skipRating = () => {
    startNewTrip();
  };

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
              {customer
                ? 'Request and manage trips'
                : (
                  <>
                    <Text
                      style={accountStylesCommon.accountLink}
                      onPress={() => router.push('/(tabs)/customer_account?mode=default')}
                    >
                      Log in
                    </Text>
                    {' to request and manage your trips'}
                  </>
                )}
            </Text>
          </View>
          <CustomerAccountButton />
        </View>
      </View>

      {/* Trip Details — authenticated customers only */}
      {supabaseAuthUser && customer && (
        <View style={customerStyles.tripCard}>

        <Text style={customerStyles.sectionTitle}>Trip Details</Text>

        {/* To */}
        <View style={[customerStyles.inputGroup, { marginBottom: 20 }]}>
          <View style={customerStyles.fieldHeader}>
            <MaterialCommunityIcons
              name="map-marker-check-outline"
              size={22}
              color="#B8BCC4"
            />
            <Text style={customerStyles.fieldLabel}>To</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1, marginRight: -5, }}>
            {toLocation ? (
              <Text
                style={[
                  customerStyles.input,
                  { flex: 1, textAlignVertical: 'center' },
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {to}
              </Text>
            ) : (
              <TextInput
                style={[customerStyles.input, { flex: 1 }]}
                placeholder="Where to?"
                placeholderTextColor="#888"
                value={to}
                onChangeText={(text) => {
                  setTo(text);
                  setToLocation(null);
                }}
                editable={status === 'Not submitted' && !resolvingDestination}
              />
            )}

            {/* Search */}
            <Pressable
              onPress={async () => {
                // Clear the previous pickup while obtaining the new quote inputs.
                setOriginLocation(null);
                setOriginLocationTimestamp(null);

                const destination = await resolveDestination();

                if (!destination) return;

                await resolveOrigin();
              }}
              disabled={
                !to.trim() ||
                resolvingDestination ||
                resolvingOrigin ||
                status !== 'Not submitted'
              }
              style={{ padding: 8 }}
            >
              <MaterialCommunityIcons
                name="magnify"
                size={24}
                color="#B8BCC4"
              />
            </Pressable>

            {/* Clear */}
            <Pressable
              onPress={() => {
                setTo('');
                setToLocation(null);
              }}
              disabled={!to || resolvingDestination}
              style={{ padding: 2 }}
            >
              <MaterialCommunityIcons
                name="close"
                size={22}
                color="#B8BCC4"
              />
            </Pressable>
          </View>

          {resolvingDestination && (
            <Text style={{ color: '#B8BCC4', marginTop: 6 }}>
              Searching...
            </Text>
          )}

          {toLocation && (
            <Text
              style={{ color: '#8BCFAE', marginTop: 5 }}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              Destination located.
            </Text>
          )}
        </View>

        {/* Cargo */}
        <View style={customerStyles.inputGroup}>
          <Text style={customerStyles.fieldLabel}>Cargo</Text>

          <TextInput
            style={customerStyles.input}
            placeholder="What are you transporting?"
            placeholderTextColor="#888"
            value={cargo}
            onChangeText={setCargo}
            editable={status === 'Not submitted'}
          />
        </View>

        {/* Cargo Photo */}
        <View style={customerStyles.inputGroup}>
          <Text style={customerStyles.fieldLabel}>Cargo Photo</Text>

          {status === 'Not submitted' && (
            <Pressable
              style={customerStyles.photoButton}
              onPress={pickCargoPhoto}
            >
              <MaterialCommunityIcons
                name="camera-outline"
                size={22}
                color="#FFFFFF"
              />
              <Text style={customerStyles.photoButtonText}>
                {cargoPhoto ? 'Change Cargo Photo' : 'Add Cargo Photo'}
              </Text>
            </Pressable>
          )}

          {cargoPhoto && (
            <Image
              source={{
                uri: cargoPhoto,
              }}
              style={{
                width: 300,
                height: 200,
                marginTop: 10,
                backgroundColor: '#DDDDDD',
              }}
              onError={(event) =>
                appLog.log('Cargo photo load error:',event.nativeEvent.error)
              }
              resizeMode="contain"
            />
          )}
        </View>

        {/* First Name */}
        <View style={customerStyles.inputGroup}>
          <Text style={customerStyles.fieldLabel}>First Name</Text>

          <TextInput
            style={customerStyles.input}
            placeholder="Enter first name"
            placeholderTextColor="#888"
            value={firstName}
            onChangeText={setFirstName}
            editable={status === 'Not submitted'}
          />
        </View>

        {/* Phone */}
        <View style={customerStyles.inputGroup}>
          <Text style={customerStyles.fieldLabel}>Phone</Text>

          <TextInput
            style={customerStyles.input}
            placeholder="Enter telephone number"
            placeholderTextColor="#888"
            value={phone}
            onChangeText={setPhone}
            editable={status === 'Not submitted'}
            keyboardType="phone-pad"
          />
        </View>

        {/* Payment */}
        <View style={customerStyles.inputGroup}>
          <Text style={customerStyles.fieldLabel}>Payment</Text>

          <TextInput
            style={customerStyles.input}
            placeholder="Enter payment information"
            placeholderTextColor="#888"
            value={payment}
            onChangeText={setPayment}
            editable={status === 'Not submitted'}
          />
        </View>

        {/* To Address */}
        <View style={customerStyles.infoRow}>
          <View style={[customerStyles.infoContent, {flexDirection: 'row', alignItems: 'center'}]}>
            <Text style={customerStyles.infoLabel}>TO</Text>
            <Text style={[customerStyles.infoValue, {marginLeft: 12, flex: 1 }]}>
              {formatTripAddress(to)}
            </Text>
          </View>
        </View>

        {/* Fare */}
        <View style={customerStyles.infoRow}>
          <View style={customerStyles.infoContent}>
            <Text style={customerStyles.infoLabel}>FARE</Text>
              <Text style={customerStyles.infoValue}>
                {routeFare === null ? '-' : `$${routeFare.toFixed(2)}`}
              </Text>
          </View>
        </View>

        {/* Distance */}
        <View style={customerStyles.infoRow}>
          <View style={customerStyles.infoContent}>
            <Text style={customerStyles.infoLabel}>DISTANCE</Text>
              <Text style={customerStyles.infoValue}>
                {calculatingRoute
                  ? 'Calculating...'
                  : routeDistance === null
                    ? '-'
                    : `${routeDistance.toFixed(1)} mi`}
              </Text>
          </View>
        </View>

        {/* Status */}
        <View
          style={[
            customerStyles.infoRow,
            customerStyles.statusRow,
          ]}
        >
          <View style={customerStyles.infoContent}>
            <Text style={customerStyles.infoLabel}>STATUS</Text>
            <Text style={customerStyles.infoValue}>
              {status === 'ArrivedAtPickup'
                ? 'Arrived at Pickup'
                : status === 'ArrivedAtDestination'
                  ? 'Arrived at Destination'
                  : status}
            </Text>
          </View>
        </View>

        {routeError && (
          <Text style={{ color: '#FF7777' }}>
            {routeError}
          </Text>
        )}

        {/* Abort Trip */}
        {status === 'Requested' && (
          <>
            <Text style={[customerStyles.infoValue, customerStyles.findingDrivers]}>
              Finding drivers...
            </Text>

            <Pressable
              style={[
                customerStyles.abortButton,
                abortingTrip && { opacity: 0.6 },
              ]}
              onPress={abortTrip}
              disabled={abortingTrip}
            >
              <Text style={customerStyles.abortButtonText}>
                {abortingTrip ? 'Aborting Trip...' : 'Abort Trip'}
              </Text>

              <MaterialCommunityIcons
                name="close"
                size={22}
                color="#FFFFFF"
              />
            </Pressable>

            <Text style={customerStyles.abortMessage}>
              You can abort a trip until a driver accepts it.
            </Text>
          </>
        )}

        {/* Start New Trip */}
        {status === 'Aborted' && (
          <>
            <Pressable
              style={customerStyles.button}
              onPress={startNewTrip}
            >
              <Text style={customerStyles.buttonText}>
                Start New Trip
              </Text>

              <MaterialCommunityIcons
                name="arrow-right"
                size={22}
                color="#FFFFFF"
              />
            </Pressable>

            <Text style={customerStyles.abortMessage}>
              {!currentTrip?.driverFirstName
                ? `Trip aborted by customer ${firstName}`
                : `Trip aborted by driver ${currentTrip.driverFirstName}`}
            </Text>
          </>
        )}

        {/* Request Trip */}
        {status === 'Not submitted' && (
          <Pressable
            style={[
              customerStyles.button,
              (requestingTrip || resolvingDestination) && { opacity: 0.6 },
            ]}
            onPress={requestTrip}
            disabled={requestingTrip || resolvingDestination}
          >
            <Text style={customerStyles.buttonText}>
              {resolvingDestination
                ? 'Locating Destination...'
                : requestingTrip
                  ? 'Requesting Trip...'
                  : 'Request Trip'}
            </Text>

            <MaterialCommunityIcons
              name="arrow-right"
              size={22}
              color="#FFFFFF"
            />
          </Pressable>
        )}        

        {/* Cancel — only before trip is submitted */}
        {status === 'Not submitted' && (
          <Pressable
            style={[
              customerStyles.abortButton,
              { backgroundColor: '#555C68' },
              (requestingTrip || resolvingDestination) && {
                opacity: 0.6,
              },
            ]}
            onPress={() => {
              void startNewTrip();
            }}
            disabled={requestingTrip || resolvingDestination}
          >
            <Text style={customerStyles.abortButtonText}>
              Cancel
            </Text>

            <MaterialCommunityIcons
              name="close"
              size={22}
              color="#FFFFFF"
            />
          </Pressable>
        )}

        {/* Accepted */}
        {status === 'Accepted' && (
          <View style={customerStyles.driverInfo}>
            <Text style={customerStyles.driverMessage}>
              {(currentTrip?.driverFirstName.trim() || 'Your driver') + ' is on his way'}
            </Text>

            {currentTrip?.truckPhoto ? (
              <Image
                source={{ uri: currentTrip.truckPhoto }}
                style={customerStyles.truckPhoto}
                resizeMode="cover"
              />
            ) : null}

            <Text style={customerStyles.driverInfoText}>
              <Text style={customerStyles.driverInfoLabel}>
                Driver:{' '}
              </Text>
              {currentTrip?.driverFirstName || '...'}
            </Text>

            <Text style={customerStyles.driverInfoText}>
              <Text style={customerStyles.driverInfoLabel}>
                Truck:{' '}
              </Text>
              {currentTrip?.truck || '...'}
            </Text>

            <Text style={customerStyles.driverInfoText}>
              <Text style={customerStyles.driverInfoLabel}>
                Miles to arrival:{' '}
              </Text>
              <Text
                style={highlightMiles && { backgroundColor: '#DCFCE7' }}
              >
                {liveDistanceToArrival != null
                  ? `${liveDistanceToArrival.toFixed(1)} mi`
                  : '...'}
              </Text>
            </Text>
          </View>
        )}

        {/* Arrived */}
        {(
          status === 'ArrivedAtPickup' ||
          status === 'ArrivedAtDestination'
        ) && (
          <>
            <View style={customerStyles.driverInfo}>
              <Text style={customerStyles.driverMessage}>
                {status === 'ArrivedAtPickup'
                  ? (currentTrip?.driverFirstName.trim() || 'Your driver') + ' is here'
                  : (currentTrip?.driverFirstName.trim() || 'Your driver') + ' has arrived at your destination'}
              </Text>

              {currentTrip?.truckPhoto ? (
                <Image
                  source={{ uri: currentTrip.truckPhoto }}
                  style={customerStyles.truckPhoto}
                  resizeMode="cover"
                />
              ) : null}

              <Text style={customerStyles.driverInfoText}>
                <Text style={customerStyles.driverInfoLabel}>
                  Driver:{' '}
                </Text>
                {currentTrip?.driverFirstName || '...'}
              </Text>

              <Text style={customerStyles.driverInfoText}>
                <Text style={customerStyles.driverInfoLabel}>
                  Truck:{' '}
                </Text>
                {currentTrip?.truck || '...'}
              </Text>
            </View>

            {status === 'ArrivedAtDestination' && (
              <Pressable
                style={[
                  customerStyles.button,
                  completingTrip && { opacity: 0.6 },
                ]}
                onPress={completeTrip}
                disabled={completingTrip}
              >
                <Text style={customerStyles.buttonText}>
                  {completingTrip ? 'Completing Trip...' : 'Complete Trip'}
                </Text>

                <MaterialCommunityIcons
                  name="check"
                  size={22}
                  color="#FFFFFF"
                />
              </Pressable>
            )}
          </>
        )}
        </View>
      )}

      {/* Rate Your Driver */}
      {status === 'Completed' && (
        <View style={customerStyles.ratingCard}>

          <Text style={customerStyles.sectionTitle}>
            Rate Your Driver
          </Text>

          {!ratingSubmitted ? (
            <>
              <Text style={customerStyles.ratingSubtitle}>
                How was your experience?
              </Text>

              <View style={customerStyles.stars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Pressable
                    key={star}
                    onPress={() => setRating(star)}
                    style={customerStyles.starButton}
                  >
                    <MaterialCommunityIcons
                      name={
                        star <= (rating ?? 0)
                          ? 'star'
                          : 'star-outline'
                      }
                      size={38}
                      color={
                        star <= (rating ?? 0)
                          ? '#8B5CF6'
                          : '#B8BCC4'
                      }
                    />
                  </Pressable>
                ))}
              </View>

              <Pressable
                style={[
                  customerStyles.ratingButton,
                  rating === null &&
                    customerStyles.ratingButtonDisabled,
                ]}
                onPress={submitRating}
                disabled={rating === null}
              >
                <Text style={customerStyles.ratingButtonText}>
                  Submit Rating
                </Text>
              </Pressable>

              <Pressable
                style={customerStyles.ratingButton}
                onPress={skipRating}
              >
                <Text style={customerStyles.ratingButtonText}>
                  Skip Rating
                </Text>
              </Pressable>
            </>
          ) : (
            <View style={customerStyles.ratingSubmitted}>
              <Text style={customerStyles.ratingMessage}>
                Thank you for rating your driver!
              </Text>

              <View style={customerStyles.stars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <MaterialCommunityIcons
                    key={star}
                    name={
                      star <= (rating ?? 0)
                        ? 'star'
                        : 'star-outline'
                    }
                    size={38}
                    color={
                      star <= (rating ?? 0)
                        ? '#8B5CF6'
                        : '#B8BCC4'
                    }
                  />
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {/* Cargo Camera */}
      <Modal
        visible={cameraVisible}
        animationType="slide"
        onRequestClose={() => setCameraVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: '#000000',
          }}
        >
          <CameraView
            ref={cameraRef}
            style={{ flex: 1 }}
            facing="back"
            onCameraReady={() => setCameraReady(true)}
          />

          <SafeAreaView
            edges={['bottom']}
            style={{
              backgroundColor: '#263746',
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-around',
                alignItems: 'center',
                padding: 20,
                backgroundColor: '#263746',
              }}
            >
              <Pressable
                onPress={() => setCameraVisible(false)}
                style={{ padding: 15 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 16 }}>
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={takeCargoPhoto}
                disabled={!cameraReady}
                style={{
                  backgroundColor: '#477DA5',
                  padding: 15,
                  borderRadius: 8,
                  opacity: cameraReady ? 1 : 0.5,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 16 }}>
                  Take Photo
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </ScrollView>
  );
}