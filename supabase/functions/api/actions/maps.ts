// Map lookups for the apps, through Google on the server (see ../google.ts).
// Signed-in users only, so the key can't be used by anyone else.
//   place_suggest   { input, sessionToken, near? }  → { suggestions }
//   place_details   { id, sessionToken }            → { address, latitude, longitude }
//   reverse_geocode { point }                       → { address | null }
//   route_miles     { from, to }                    → { distanceMeters, durationSeconds, miles }
import { createClient } from 'jsr:@supabase/supabase-js@2';

import { drivingRoute, placeDetails, reverseGeocode, suggestPlaces, validPoint } from '../google.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

async function signedIn(req: Request) {
  const authorization = req.headers.get('Authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  if (!authorization?.startsWith('Bearer ') || !url || !anon) return false;
  const client = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser();
  return !error && !!data.user;
}

const token = (t: unknown) => (typeof t === 'string' && /^[A-Za-z0-9_-]{1,36}$/.test(t) ? t : null);

export function makeHandler(action: 'place_suggest' | 'place_details' | 'reverse_geocode' | 'route_miles') {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
    if (!(await signedIn(req))) return json({ error: 'Please sign in again.' }, 401);
    const body = await req.json().catch(() => ({}));
    try {
      if (action === 'place_suggest') {
        const input = typeof body.input === 'string' ? body.input.trim() : '';
        const sessionToken = token(body.sessionToken);
        if (input.length < 2 || input.length > 200 || !sessionToken) return json({ error: 'Type at least 2 letters.' }, 400);
        const suggestions = await suggestPlaces(input, sessionToken, validPoint(body.near) ? body.near : undefined);
        return json({ suggestions });
      }
      if (action === 'place_details') {
        const sessionToken = token(body.sessionToken);
        if (typeof body.id !== 'string' || !sessionToken) return json({ error: 'Choose an address from the list.' }, 400);
        return json(await placeDetails(body.id, sessionToken));
      }
      if (action === 'reverse_geocode') {
        if (!validPoint(body.point)) return json({ error: 'A valid location is required.' }, 400);
        return json({ address: await reverseGeocode(body.point) });
      }
      if (!validPoint(body.from) || !validPoint(body.to)) return json({ error: 'Valid start and end locations are required.' }, 400);
      const route = await drivingRoute(body.from, body.to);
      if (!route) return json({ error: 'No driving route was found between these addresses.' }, 404);
      return json({ ...route, miles: route.distanceMeters / 1609.344 });
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      if (code === 'GOOGLE_NOT_CONFIGURED') {
        console.error('GOOGLE_MAPS_SERVER_KEY is not set.');
        return json({ error: 'Address lookup is not set up yet.' }, 503);
      }
      if (code === 'BAD_PLACE' || code === 'NO_COORDINATES') return json({ error: 'This address has no location. Choose another.' }, 400);
      console.error(`${action} failed:`, code);
      return json({ error: 'Address lookup failed. Please try again.' }, 502);
    }
  };
}
