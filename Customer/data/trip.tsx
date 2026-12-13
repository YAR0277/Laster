import {
  getAppMessage,
  mapTripRow,
  MESSAGE_CODES,
} from '@laster/common';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react';
import { Alert } from 'react-native';
import { appLog } from '../lib/logging';
import { supabase } from '../lib/supabase';
import { useAuth } from './auth';
import { useCustomer } from './customer';

import type { Trip } from '@laster/common';
export type { DriverLocationAtAcceptance, Trip, TripStatus } from '@laster/common';

type LiveDriverLocation = {
  latitude: number;
  longitude: number;
};

type TripContextType = {
  trips: Trip[];
  setTrips: React.Dispatch<React.SetStateAction<Trip[]>>;
  refreshTrips: () => Promise<void>;
  liveDriverLocation: LiveDriverLocation | null;
};

const TripContext = createContext<TripContextType | undefined>(undefined);

export function TripProvider({ children }: { children: ReactNode }) {
  const { user: supabaseAuthUser, loading: authLoading } = useAuth();
  const { customer } = useCustomer();
  const [trips, setTrips] = useState<Trip[]>([]);
  const previousTrips = useRef<Trip[]>([]);
  const [liveDriverLocation, setLiveDriverLocation] = useState<LiveDriverLocation | null>(null);  
  const customerID = customer?.customerID ?? null;
  const authUserID = supabaseAuthUser?.id ?? null;

  const refreshTrips = useCallback(async () => {
    if (authLoading) return;

    if (!customerID || !authUserID) {
      previousTrips.current = [];
      setTrips([]);
      return;
    }

    const { data, error } = await supabase
      .from('trips')
      .select('*')
      .eq('customer_id', customerID)
      .order('trip_id', { ascending: true });

    if (error) {
      appLog.error('Trip load error:', error.message);
      return;
    }

    const updatedTrips = data.map(mapTripRow);

    const driverAbortedTrip = updatedTrips.some((updatedTrip) => {
      const previousTrip = previousTrips.current.find(
        (trip) => trip.tripID === updatedTrip.tripID
      );

      return (
        previousTrip !== undefined &&
        previousTrip.driverID !== null &&
        (
          previousTrip.status === 'Accepted' ||
          previousTrip.status === 'ArrivedAtPickup'
        ) &&
        updatedTrip.status === 'Requested' &&
        updatedTrip.driverID === null
      );
    });

    if (driverAbortedTrip) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_TRIP_ABORT_BY_DRIVER);
      Alert.alert(appMessage.title, appMessage.message, [
        { text: 'OK' },
      ]);
    }

    previousTrips.current = updatedTrips;
    setTrips(updatedTrips);
  }, [authLoading, customerID, authUserID]);

  useEffect(() => {
    if (authLoading || !customerID || !authUserID) return;

    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const setupTripUpdates = async () => {
      // Load the customer's trips initially.
      await refreshTrips();

      if (cancelled) return;

      channel = supabase
        .channel(`customer-trips-${customerID}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'trips',
            filter: `customer_id=eq.${customerID}`,
          },
          (payload) => {
            const updatedTrip = mapTripRow(
              payload.new as Parameters<typeof mapTripRow>[0]
            );

            appLog.log('Customer received trip update:',updatedTrip.tripID,updatedTrip.status);

            setTrips((currentTrips) => {
              const index = currentTrips.findIndex(
                (trip) => trip.tripID === updatedTrip.tripID
              );

              if (index === -1) {
                return [...currentTrips, updatedTrip];
              }

              return currentTrips.map((trip) =>
                trip.tripID === updatedTrip.tripID
                  ? updatedTrip
                  : trip
              );
            });
          }
        )
        .subscribe((status) => {
          appLog.log('Customer trip Realtime status:', status);

          if (status === 'SUBSCRIBED') {
            void refreshTrips();
          }          
        });
    };

    void setupTripUpdates();

    return () => {
      cancelled = true;

      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [authLoading, refreshTrips, customerID, authUserID]);

  useEffect(() => {
    if (authLoading || !customerID || !authUserID) {
      return;
    }

    const refreshInterval = setInterval(() => {
      void refreshTrips();
    }, 10_000);

    return () => {
      clearInterval(refreshInterval);
    };
  }, [authLoading,customerID,authUserID,refreshTrips,]);

  const acceptedDriverID =
    trips.find(
      (trip) =>
        trip.status === 'Accepted' &&
        trip.driverID !== null
    )?.driverID ?? null;

  // live-location useEffect
  useEffect(() => {
    setLiveDriverLocation(null);

    if (!acceptedDriverID) {
      return;
    }

    const driverID = acceptedDriverID;
    let cancelled = false;

    const loadDriverLocation = async () => {
      const { data, error } = await supabase
        .from('driver_locations')
        .select('latitude, longitude')
        .eq('driver_id', driverID)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        appLog.error('Driver location load error:',error.message);
        return;
      }

      if (data) {
        setLiveDriverLocation({
          latitude: data.latitude,
          longitude: data.longitude,
        });
      } else {
        setLiveDriverLocation(null);
      }
    };

    void loadDriverLocation();

    const channel = supabase
      .channel(`customer-driver-location-${driverID}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'driver_locations',
          filter: `driver_id=eq.${driverID}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            appLog.log('Customer received driver location DELETE:', driverID);
            setLiveDriverLocation(null);
            return;
          }

          const location = payload.new as {
            latitude: number;
            longitude: number;
          };

          appLog.log(
            'Customer received driver location UPDATE:',
            driverID,
            location.latitude,
            location.longitude
          );

          setLiveDriverLocation({
            latitude: location.latitude,
            longitude: location.longitude,
          });
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void loadDriverLocation();
        }
      });

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [acceptedDriverID]);

  return (
    <TripContext.Provider value={{ trips, setTrips, refreshTrips, liveDriverLocation }}>
      {children}
    </TripContext.Provider>
  );
}

export function useTrip() {
  const context = useContext(TripContext);

  if (!context) {
    throw new Error('useTrip must be used inside a TripProvider');
  }

  return context;
}