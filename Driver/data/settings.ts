
import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_TRIP_SEARCH_RADIUS_MILES = 25;

const getStorageKey = (driverID: string) =>
  `@laster/driver/${driverID}/trip-search-radius-miles`;

export async function getTripSearchRadiusMiles(
  driverID: string
): Promise<number> {
  try {
    const value = await AsyncStorage.getItem(getStorageKey(driverID));

    if (value === null) {
      return DEFAULT_TRIP_SEARCH_RADIUS_MILES;
    }

    const radius = Number(value);

    return Number.isFinite(radius) && radius > 0
      ? radius
      : DEFAULT_TRIP_SEARCH_RADIUS_MILES;
  } catch (error) {
    console.error('Could not load trip search radius:', error);
    return DEFAULT_TRIP_SEARCH_RADIUS_MILES;
  }
}

export async function saveTripSearchRadiusMiles(
  driverID: string,
  radius: number
): Promise<void> {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new Error('Trip search radius must be greater than zero.');
  }

  await AsyncStorage.setItem(
    getStorageKey(driverID),
    String(radius)
  );
}
