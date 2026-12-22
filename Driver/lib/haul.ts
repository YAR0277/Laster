// Haul helpers shared by the Offers tab and the haul screen.
import { callApi } from './api';

export const METERS_PER_MILE = 1609.344;
export const ACTIVE_DRIVER_STATUSES = ['Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'];
/** The database checks arrival within this distance of pickup and drop-off. */
export const ARRIVAL_RANGE_METERS = 500;

type Point = { latitude: number; longitude: number };

/** Driving distance in miles (Google Routes, through the api function). Throws if no route was found. */
export async function drivingMiles(from: Point, to: Point) {
  const { miles } = await callApi<{ miles: number }>('route_miles', { from, to });
  if (typeof miles !== 'number' || !Number.isFinite(miles)) throw new Error('No driving route was found.');
  return miles;
}
