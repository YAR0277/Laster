const METERS_PER_MILE = 1609.344;
const EARTH_RADIUS_METERS = 6371000;

export function calculateHaversineMiles(
  driverLat: number,
  driverLon: number,
  pickupLat: number,
  pickupLon: number
): number {
  const toRadians = (degrees: number) =>
    (degrees * Math.PI) / 180;

  const latitudeDifference = toRadians(pickupLat - driverLat);
  const longitudeDifference = toRadians(pickupLon - driverLon);

  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(driverLat)) *
      Math.cos(toRadians(pickupLat)) *
      Math.sin(longitudeDifference / 2) ** 2;

  const centralAngle =
    2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return (EARTH_RADIUS_METERS * centralAngle) / METERS_PER_MILE;
}