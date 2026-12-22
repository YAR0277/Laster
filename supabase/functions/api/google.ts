// Google Maps Platform, called from the server only, with the key in the
// GOOGLE_MAPS_SERVER_KEY secret (never in the apps). Used for address
// suggestions (Places), GPS → street address (Geocoding) and driving distance
// (Routes), which also sets the fare.

type Point = { latitude: number; longitude: number };

export type Suggestion = {
  /** Google's place name, e.g. "places/ChIJ…", passed back to placeDetails. */
  id: string;
  name: string;
  full_address?: string;
  /** Meters from the origin sent (when one was sent). */
  distance?: number;
  /** A business or landmark (its name goes in front of the address), not a street address. */
  place?: boolean;
};

function key() {
  const k = Deno.env.get('GOOGLE_MAPS_SERVER_KEY');
  if (!k) throw new Error('GOOGLE_NOT_CONFIGURED');
  return k;
}

export function validPoint(p: unknown): p is Point {
  const q = p as Point;
  return (
    !!q && typeof q.latitude === 'number' && typeof q.longitude === 'number' &&
    Number.isFinite(q.latitude) && Number.isFinite(q.longitude) &&
    Math.abs(q.latitude) <= 90 && Math.abs(q.longitude) <= 180
  );
}

async function googleJson(res: Response, what: string) {
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    console.error(`Google ${what} failed:`, res.status, data?.error?.status, data?.error?.message);
    throw new Error('GOOGLE_REQUEST_FAILED');
  }
  return data;
}

async function autocomplete(input: string, sessionToken: string, near: Point | undefined, local: boolean) {
  // Only latitude and longitude: Google rejects any other field.
  const center = near && { latitude: near.latitude, longitude: near.longitude };
  const area = center && { circle: { center, radius: 50000 } };
  const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key() },
    body: JSON.stringify({
      input,
      sessionToken,
      includedRegionCodes: ['us'],
      ...(center && { origin: center }),
      ...(area && (local ? { locationRestriction: area } : { locationBias: area })),
    }),
  });
  const data = await googleJson(res, 'autocomplete');
  const found: Suggestion[] = [];
  for (const s of data?.suggestions ?? []) {
    const p = s.placePrediction;
    if (!p?.place) continue;
    found.push({
      id: p.place,
      name: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
      full_address: p.structuredFormat?.secondaryText?.text,
      distance: typeof p.distanceMeters === 'number' ? p.distanceMeters : undefined,
      place: (p.types ?? []).some((t: string) => t === 'establishment' || t === 'point_of_interest'),
    });
  }
  return found;
}

/**
 * Places Autocomplete (New): businesses and addresses in the US, closest
 * first. Searches within 50 km of `near` first, so "home depot" lists the
 * local stores; only when nothing local matches does it search further.
 */
export async function suggestPlaces(input: string, sessionToken: string, near?: Point): Promise<Suggestion[]> {
  let found = near ? await autocomplete(input, sessionToken, near, true) : [];
  if (!found.length) found = await autocomplete(input, sessionToken, near, false);
  return found
    .map((s, i) => ({ s, i }))
    .sort((a, b) => (a.s.distance ?? Number.MAX_VALUE) - (b.s.distance ?? Number.MAX_VALUE) || a.i - b.i)
    .map(({ s }) => s);
}

/** Place Details (New): the chosen suggestion's address and coordinates. Ends the session. */
export async function placeDetails(id: string, sessionToken: string) {
  if (!/^places\/[A-Za-z0-9_-]+$/.test(id)) throw new Error('BAD_PLACE');
  const res = await fetch(
    `https://places.googleapis.com/v1/${id}?sessionToken=${encodeURIComponent(sessionToken)}`,
    { headers: { 'X-Goog-Api-Key': key(), 'X-Goog-FieldMask': 'formattedAddress,location' } },
  );
  const data = await googleJson(res, 'place details');
  if (!validPoint(data?.location)) throw new Error('NO_COORDINATES');
  return { address: String(data.formattedAddress ?? ''), latitude: data.location.latitude, longitude: data.location.longitude };
}

/** Geocoding: the street address at a GPS position, or null. */
export async function reverseGeocode(p: Point): Promise<string | null> {
  const params = new URLSearchParams({ latlng: `${p.latitude},${p.longitude}`, key: key() });
  const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${params}`);
  const data = await googleJson(res, 'reverse geocode');
  if (data?.status === 'ZERO_RESULTS') return null;
  if (data?.status !== 'OK') {
    console.error('Google reverse geocode status:', data?.status);
    throw new Error('GOOGLE_REQUEST_FAILED');
  }
  return data.results?.[0]?.formatted_address ?? null;
}

/** Routes: driving distance and time, or null when there is no road route. */
export async function drivingRoute(from: Point, to: Point) {
  const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key(),
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration',
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: from.latitude, longitude: from.longitude } } },
      destination: { location: { latLng: { latitude: to.latitude, longitude: to.longitude } } },
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
    }),
  });
  const data = await googleJson(res, 'route');
  const route = data?.routes?.[0];
  if (!route) return null;
  // Google leaves out a zero distance (same start and end).
  return { distanceMeters: typeof route.distanceMeters === 'number' ? route.distanceMeters : 0, durationSeconds: parseInt(String(route.duration ?? '0'), 10) || 0 };
}
