// Haul helpers shared by the Offers tab and the haul screen.
export const METERS_PER_MILE = 1609.344;
export const ACTIVE_DRIVER_STATUSES = ['Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'];
/** The database checks arrival within this distance of pickup and drop-off. */
export const ARRIVAL_RANGE_METERS = 500;

type Point = { latitude: number; longitude: number };

/** Driving distance in miles (OSRM). Throws if no route was found. */
export async function drivingMiles(from: Point, to: Point) {
  const coords = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
  const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=false&steps=false`);
  if (!res.ok) throw new Error('Could not calculate the driving distance.');
  const data = await res.json();
  const meters = data.routes?.[0]?.distance;
  if (data.code !== 'Ok' || typeof meters !== 'number' || !Number.isFinite(meters)) {
    throw new Error('No driving route was found.');
  }
  return meters / METERS_PER_MILE;
}
