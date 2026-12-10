import { createClient } from 'jsr:@supabase/supabase-js@2';
import { calculateFare } from '../common/fare.ts';
import { createRouteQuoteToken } from '../common/routeQuote.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function validCoordinates(
  latitude: unknown,
  longitude: unknown,
): latitude is number {
  return typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    latitude >= -90 && latitude <= 90 &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    longitude >= -180 && longitude <= 180;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ error: 'Route and fare service is not configured.' }, 500);
    }

    const authorization = req.headers.get('Authorization');

    if (!authorization?.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Authentication required.' }, 401);
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: 'Invalid or expired session.' }, 401);
    }

    const body = await req.json();
    const {
      fromLatitude,
      fromLongitude,
      toLatitude,
      toLongitude,
    } = body ?? {};

    if (
      !validCoordinates(fromLatitude, fromLongitude) ||
      !validCoordinates(toLatitude, toLongitude)
    ) {
      return jsonResponse({ error: 'Valid pickup and destination coordinates are required.' }, 400);
    }

    const pickupLatitude = fromLatitude as number;
    const pickupLongitude = fromLongitude as number;
    const destinationLatitude = toLatitude as number;
    const destinationLongitude = toLongitude as number;

    // Calculate the route before submission. request-trip validates the signed quote
    // and does not make a second OSRM request.
    const coordinates =
      `${pickupLongitude},${pickupLatitude};${destinationLongitude},${destinationLatitude}`;

    const osrmUrl =
      `https://router.project-osrm.org/route/v1/driving/${coordinates}` +
      '?overview=false&steps=false';

    const routeResponse = await fetch(osrmUrl);

    if (!routeResponse.ok) {
      console.error('OSRM route request failed:', routeResponse.status);
      return jsonResponse({ error: 'Could not calculate the driving route.' }, 502);
    }

    const routeData = await routeResponse.json();
    const route = routeData.routes?.[0];

    if (
      routeData.code !== 'Ok' ||
      !route ||
      typeof route.distance !== 'number' ||
      !Number.isFinite(route.distance)
    ) {
      return jsonResponse({ error: 'No valid driving route was found.' }, 400);
    }

    const miles = route.distance / 1609.344;
    const fare = calculateFare(miles);
    const expiresAt = Date.now() + 30 * 60 * 1000;

    const quoteToken = await createRouteQuoteToken(
      {
        customerId: user.id,
        fromLatitude: pickupLatitude,
        fromLongitude: pickupLongitude,
        toLatitude: destinationLatitude,
        toLongitude: destinationLongitude,
        miles,
        fare,
        expiresAt,
      },
      serviceRoleKey,
    );

    return jsonResponse({ miles, fare, quoteToken }, 200);
  } catch (error) {
    console.error(
      'Calculate-fare error:',
      error instanceof Error ? error.message : error,
    );

    return jsonResponse({ error: 'Could not calculate the trip route and fare.' }, 500);
  }
});
