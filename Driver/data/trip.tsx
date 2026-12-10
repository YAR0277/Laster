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
import { supabase } from '../lib/supabase';
import { useAuth } from './auth';
import { useDriver } from './driverProvider';

import type { Trip } from '@laster/common';
export type { DriverLocationAtAcceptance, Trip, TripStatus } from '@laster/common';

type TripContextType = {
  trips: Trip[];
  setTrips: React.Dispatch<React.SetStateAction<Trip[]>>;
  refreshTrips: () => Promise<void>;
};

const TripContext = createContext<TripContextType | undefined>(undefined);

export function TripProvider({ children }: { children: ReactNode }) {
  const { loading: authLoading } = useAuth();
  const { driver, loading: driverLoading } = useDriver();
  const [trips, setTrips] = useState<Trip[]>([]);
  const previousTrips = useRef<Trip[]>([]);

  const refreshTrips = useCallback(async () => {
    if (authLoading || driverLoading) {
      return;
    }

    let query = supabase
      .from('trips')
      .select('*')
      .order('trip_id', { ascending: true });

    if (!driver) {
      previousTrips.current = [];
      setTrips((currentTrips) =>
        currentTrips.length === 0 ? currentTrips : []
      );
      return;
    }

    // Drivers see available Requested trips and their own trips.
    query = query.or(
      `status.eq.Requested,driver_id.eq.${driver.driverID}`
    );

    const { data, error } = await query;

    if (error) {
      console.error('Trip load error:', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return;
    }

    const updatedTrips = data.map(mapTripRow);

    if (
      updatedTrips.some((updatedTrip) =>
        previousTrips.current.some(
          (previousTrip) =>
            previousTrip.tripID === updatedTrip.tripID &&
            (previousTrip.status === 'Accepted' ||
              (
                previousTrip.status === 'ArrivedAtPickup' || 
                previousTrip.status === 'ArrivedAtDestination')
              ) &&
            updatedTrip.status === 'Completed'
        )
      )
    ) {
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_TRIP_COMPLETED_PAYOUT_INFO);
      Alert.alert(appMessage.title,appMessage.message,[{ text: 'OK' }]);
    }

    previousTrips.current = updatedTrips;
    setTrips(updatedTrips);
  }, [
    authLoading,
    driverLoading,
    driver,
  ]);

  useEffect(() => {
    void refreshTrips();

    // A driver may already be viewing this screen when a customer requests a
    // trip. Refresh periodically so newly requested trips appear without
    // requiring the driver to leave and reopen the page.
    if (!driver || authLoading || driverLoading) {
      return;
    }

    const refreshInterval = setInterval(() => {
      void refreshTrips();
    }, 10_000);

    return () => {
      clearInterval(refreshInterval);
    };
  }, [refreshTrips, driver, authLoading, driverLoading]);

  return (
    <TripContext.Provider value={{ trips, setTrips, refreshTrips }}>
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