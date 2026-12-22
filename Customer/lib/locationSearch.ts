// Address suggestions and lookups through the `api` function, which asks
// Google (Places, Geocoding, Routes) with the key kept on the server.
import { callApi } from './api';
import type { Coordinates, RouteInfo } from './location/types';

export type SelectedLocation = {
  address: string;
  latitude: number;
  longitude: number;
};

export type SearchResult = {
  /** Google's place name, passed back to retrieveLocation. */
  id: string;
  name: string;
  full_address?: string;
  /** Meters from the phone's location (closest first). */
  distance?: number;
  /** A business or landmark, not a street address. */
  place?: boolean;
};

/** One token per search, from the first letter typed to the address chosen (Google bills per session). */
export const createSessionToken = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;

export const searchLocations = async (text: string, sessionToken: string, near?: Coordinates): Promise<SearchResult[]> => {
  const input = text.trim();
  if (input.length < 2) return [];
  const { suggestions } = await callApi<{ suggestions: SearchResult[] }>('place_suggest', {
    input,
    sessionToken,
    near: near ? { latitude: near.latitude, longitude: near.longitude } : undefined,
  });
  return suggestions ?? [];
};

export const retrieveLocation = (item: SearchResult, sessionToken: string) =>
  callApi<SelectedLocation>('place_details', { id: item.id, sessionToken });

/** The street address at a GPS position, or null. */
export const addressAt = async (point: Coordinates) =>
  (await callApi<{ address: string | null }>('reverse_geocode', { point })).address;

/** Driving distance and time. Throws if no road route was found. */
export const drivingRoute = (from: Coordinates, to: Coordinates) =>
  callApi<RouteInfo & { miles: number }>('route_miles', {
    from: { latitude: from.latitude, longitude: from.longitude },
    to: { latitude: to.latitude, longitude: to.longitude },
  });
