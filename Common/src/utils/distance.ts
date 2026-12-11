const EARTH_RADIUS_METERS = 6371000;

export const calculateHaversineMeters = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const toRadians = (degrees: number) => degrees * (Math.PI / 180);

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METERS * c;
};

export const calculateHaversineMiles = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  return calculateHaversineMeters(lat1, lon1, lat2, lon2) / 1609.344;
};