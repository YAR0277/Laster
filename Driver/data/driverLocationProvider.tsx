import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import * as Location from 'expo-location';

import { supabase } from '../lib/supabase';
import { useDriver } from './driverProvider';

export type DriverLocation = {
  latitude: number;
  longitude: number;
};

type DriverLocationContextType = {
  currentLocation: DriverLocation | null;
  locationPermissionGranted: boolean | null;
  locationError: string | null;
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

  // Reuse an in-progress permission request if the effect is restarted.
  const permissionRequests = useRef(
    new Map<string, Promise<boolean>>()
  );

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
    let subscription: Location.LocationSubscription | null = null;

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

        subscription = await Location.watchPositionAsync(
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
            };

            setCurrentLocation(location);

            // Maintain one current-location row per driver.
            void supabase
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
              )
              .then(({ error }) => {
                if (error) {
                  console.error(
                    'Driver location update failed:',
                    error.message
                  );
                }
              });
          }
        );

        if (cancelled) {
          subscription.remove();
          subscription = null;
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

    void startLocationTracking();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [driver?.driverID, driverLoading]);

  return (
    <DriverLocationContext.Provider
      value={{
        currentLocation,
        locationPermissionGranted,
        locationError,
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
