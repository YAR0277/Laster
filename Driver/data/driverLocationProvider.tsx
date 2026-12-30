import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { appLog } from '../lib/logging';
import { BACKGROUND_LOCATION_TASK } from './backgroundLocationTask';
import { useDriver } from './driverProvider';

export type DriverLocation = {
  latitude: number;
  longitude: number;
  timestamp: number;
};

type DriverLocationContextType = {
  currentLocation: DriverLocation | null;
  locationPermissionGranted: boolean | null;
  locationError: string | null;
  stopLocationTracking: () => Promise<void>;
};

const DriverLocationContext =
  createContext<DriverLocationContextType | undefined>(undefined);

export function DriverLocationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { driver, loading: driverLoading } = useDriver();

  const [currentLocation, setCurrentLocation] =
    useState<DriverLocation | null>(null);

  const [locationPermissionGranted, setLocationPermissionGranted] =
    useState<boolean | null>(null);

  const [locationError, setLocationError] = useState<string | null>(null);

  const permissionRequests = useRef(
    new Map<string, Promise<boolean>>()
  );

  const stopTrackingRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (driverLoading) {
      return;
    }

    if (!driver) {
      permissionRequests.current.clear();
      setCurrentLocation(null);
      setLocationPermissionGranted(null);
      setLocationError(null);
      return;
    }

    let cancelled = false;

    const subscriptionHolder: {
      current: Location.LocationSubscription | null;
    } = {
      current: null,
    };

    const removeSubscription = () => {
      const current = subscriptionHolder.current;

      if (current) {
        subscriptionHolder.current = null;
        current.remove();
      }
    };

    let stopPromise: Promise<void> | null = null;
    let startPromise: Promise<void> = Promise.resolve();

    const pendingUpdates = new Set<Promise<void>>();
    const updateErrors: Error[] = [];

    setCurrentLocation(null);
    setLocationPermissionGranted(null);
    setLocationError(null);

    const getLocationPermission = () => {
      const existingRequest = permissionRequests.current.get(
        driver.driverID
      );

      if (existingRequest) {
        return existingRequest;
      }

      const request = (async () => {
        const existingPermission =
          await Location.getForegroundPermissionsAsync();

        let foregroundGranted = existingPermission.granted;

        if (!foregroundGranted) {
          const requestedPermission =
            await Location.requestForegroundPermissionsAsync();

          foregroundGranted = requestedPermission.granted;
        }

        if (!foregroundGranted) {
          return false;
        }

        if (Platform.OS === 'ios') {
          const backgroundPermission =
            await Location.getBackgroundPermissionsAsync();

          if (backgroundPermission.granted) {
            return true;
          }

          const requestedBackgroundPermission =
            await Location.requestBackgroundPermissionsAsync();

          return requestedBackgroundPermission.granted;
        }

        return true;
      })();

      permissionRequests.current.set(driver.driverID, request);

      return request;
    };

    const stopSession = (): Promise<void> => {
      if (stopPromise) {
        return stopPromise;
      }

      cancelled = true;
      removeSubscription();

      stopPromise = (async () => {
        await startPromise;

        removeSubscription();

        if (Platform.OS === 'android' || Platform.OS === 'ios') {
          const backgroundTrackingStarted =
            await Location.hasStartedLocationUpdatesAsync(
              BACKGROUND_LOCATION_TASK
            );

          if (backgroundTrackingStarted) {
            await Location.stopLocationUpdatesAsync(
              BACKGROUND_LOCATION_TASK
            );

            appLog.log('Driver background GPS tracking stopped:',driver.driverID);
          }
        }

        await Promise.all([...pendingUpdates]);

        if (updateErrors.length > 0) {
          throw new Error(
            `A location update failed. Account deletion was stopped to protect your driver record. ${updateErrors[0].message}`
          );
        }
      })();

      return stopPromise;
    };

    stopTrackingRef.current = stopSession;

    const startLocationTracking = async () => {
      try {
        const permissionGranted = await getLocationPermission();

        if (cancelled) return;

        setLocationPermissionGranted(permissionGranted);

        if (!permissionGranted) {
          setLocationError(
            'Location permission is required for location-based trip matching.'
          );
          return;
        }

        // Start Android background GPS tracking while the app is foregrounded.
        if (Platform.OS === 'android' || Platform.OS === 'ios') {
          const alreadyStarted =
            await Location.hasStartedLocationUpdatesAsync(
              BACKGROUND_LOCATION_TASK
            );

          if (!alreadyStarted) {

            const locationOptions: Location.LocationTaskOptions = {
              accuracy: Location.Accuracy.Balanced,
              timeInterval: 30000,
              distanceInterval: 25,
            };

            if (Platform.OS === 'android') {
              locationOptions.foregroundService = {
                notificationTitle: 'Laster Driver',
                notificationBody: 'Laster Driver is sharing your location.',
              };
            }

            await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, locationOptions);
          }

          appLog.log('Driver background GPS tracking started:',driver.driverID);
        }

        if (cancelled) return;

        // Keep the foreground watcher for updating the Driver UI. Android
        // hands the same fix to it again when the app asks for a fresh
        // position (the arrival check, refreshing offers) or comes back from
        // the camera; skip a fix that is not newer than the last one.
        let lastFixTime = 0;
        subscriptionHolder.current = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 30000,
            distanceInterval: 25,
          },
          (position) => {
            if (cancelled) return;
            if (position.timestamp <= lastFixTime) return;
            lastFixTime = position.timestamp;

            const location = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              timestamp: position.timestamp,
            };

            appLog.log(
              'Driver GPS position received:',
              driver.driverID,
              location.latitude,
              location.longitude,
              new Date(location.timestamp).toISOString()
            );

            setCurrentLocation(location);        
          }
        );

        if (cancelled) {
          removeSubscription();
        }
      } catch (error) {
        console.error('Driver location tracking failed:', error);

        appLog.error(
          'Driver location tracking failed:',
          driver.driverID,
          error instanceof Error
            ? error.message
            : 'Unknown location tracking error.'
        );

        if (!cancelled) {
          setLocationError(
            error instanceof Error
              ? error.message
              : 'Unable to start location tracking.'
          );
        }
      }
    };

    startPromise = startLocationTracking();

    return () => {
      void stopSession().catch((error) => {
        appLog.error(
          'Driver location tracking shutdown failed:',
          error instanceof Error ? error.message : 'Unknown shutdown error.'
        );
      });

      if (stopTrackingRef.current === stopSession) {
        stopTrackingRef.current = null;
      }
    };
  }, [driver?.driverID, driverLoading]);

  const stopLocationTracking = async () => {
    await stopTrackingRef.current?.();
  };

  return (
    <DriverLocationContext.Provider
      value={{
        currentLocation,
        locationPermissionGranted,
        locationError,
        stopLocationTracking,
      }}
    >
      {children}
    </DriverLocationContext.Provider>
  );
}

export function useDriverLocation() {
  const context = useContext(DriverLocationContext);

  if (!context) {
    throw new Error(
      'useDriverLocation must be used inside a DriverLocationProvider'
    );
  }

  return context;
}
