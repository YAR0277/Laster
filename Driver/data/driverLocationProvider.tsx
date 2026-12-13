import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import * as Location from 'expo-location';
import { appLog } from '../lib/logging';
import { supabase } from '../lib/supabase';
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

        if (existingPermission.granted) {
          return true;
        }

        const requestedPermission =
          await Location.requestForegroundPermissionsAsync();

        return requestedPermission.granted;
      })();

      permissionRequests.current.set(driver.driverID, request);

      return request;
    };

    const stopSession = (): Promise<void> => {
      if (stopPromise) {
        return stopPromise;
      }

      // Prevent any new GPS callback from starting a location update.
      cancelled = true;

      removeSubscription();

      stopPromise = (async () => {
        // Wait for watcher startup to finish. If it finishes after
        // cancellation, startLocationTracking removes its subscription.
        await startPromise;

        removeSubscription();

        // Wait for every location write that was already started.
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

        subscriptionHolder.current = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 10000,
            distanceInterval: 25,
          },
          (position) => {
            if (cancelled) return;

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

            // Maintain one current-location row per driver.
            const update = (async () => {
              try {
                const { error } = await supabase
                  .from('driver_locations')
                  .upsert(
                    {
                      driver_id: driver.driverID,
                      latitude: location.latitude,
                      longitude: location.longitude,
                    },
                    {
                      onConflict: 'driver_id',
                    }
                  );

                if (error) {
                  throw new Error(error.message);
                }

                appLog.log(
                  'Driver location successfully saved to Supabase:',
                  driver.driverID,
                  location.latitude,
                  location.longitude
                );

              } catch (error) {
                const updateError =
                  error instanceof Error
                    ? error
                    : new Error('Unknown location update error.');

                updateErrors.push(updateError);

                appLog.error(
                  'Driver location update failed:',
                  driver.driverID,
                  updateError.message
                );
              }
            })();

            pendingUpdates.add(update);

            void update.finally(() => {
              pendingUpdates.delete(update);
            });
          }
        );

        if (cancelled) {
          removeSubscription();
        }
      } catch (error) {
        console.error('Driver location tracking failed:', error);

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
      void stopSession();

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
