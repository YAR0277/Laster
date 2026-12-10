import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ARRIVAL_RADIUS_METERS = 500;
const EARTH_RADIUS_METERS = 6371000;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function distanceInMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;

  const dLat = radians(lat2 - lat1);
  const dLon = radians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(lat1)) *
      Math.cos(radians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return EARTH_RADIUS_METERS *
    2 *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!url || !anonKey || !serviceKey) {
      return jsonResponse(
        { error: 'Arrival service is not configured.' },
        500,
      );
    }

    const authorization = req.headers.get('Authorization');

    if (!authorization?.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Authentication required.' }, 401);
    }

    const userClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: { Authorization: authorization },
      },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse(
        { error: 'Invalid or expired session.' },
        401,
      );
    }

    const body = await req.json().catch(() => null);

    const tripID = body?.tripID;
    const driverLatitude = body?.driverLatitude;
    const driverLongitude = body?.driverLongitude;

    if (
      typeof tripID !== 'string' ||
      !tripID.trim() ||
      typeof driverLatitude !== 'number' ||
      !Number.isFinite(driverLatitude) ||
      driverLatitude < -90 ||
      driverLatitude > 90 ||
      typeof driverLongitude !== 'number' ||
      !Number.isFinite(driverLongitude) ||
      driverLongitude < -180 ||
      driverLongitude > 180
    ) {
      return jsonResponse(
        { error: 'Valid trip and location information is required.' },
        400,
      );
    }

    const admin = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: trip, error: tripError } = await admin
      .from('trips')
      .select(
        'trip_id, driver_id, status, ' +
        'trip_from_lat, trip_from_lon, trip_to_lat, trip_to_lon',
      )
      .eq('trip_id', tripID)
      .maybeSingle();

    if (tripError) {
      console.error('Trip lookup failed:', tripError.message);
      return jsonResponse({ error: 'Could not load the trip.' }, 500);
    }

    if (!trip) {
      return jsonResponse({ error: 'Trip not found.' }, 404);
    }

    if (trip.driver_id !== user.id) {
      return jsonResponse(
        { error: 'You are not assigned to this trip.' },
        403,
      );
    }

    let targetLatitude: number | null;
    let targetLongitude: number | null;
    let newStatus: string;
    let locationName: string;

    if (trip.status === 'Accepted') {
      targetLatitude = trip.trip_from_lat;
      targetLongitude = trip.trip_from_lon;
      newStatus = 'ArrivedAtPickup';
      locationName = 'pickup';
    } else if (trip.status === 'ArrivedAtPickup') {
      targetLatitude = trip.trip_to_lat;
      targetLongitude = trip.trip_to_lon;
      newStatus = 'ArrivedAtDestination';
      locationName = 'destination';
    } else {
      return jsonResponse(
        { error: 'This trip is not awaiting an arrival update.' },
        409,
      );
    }

    if (targetLatitude == null || targetLongitude == null) {
      return jsonResponse(
        { error: `The ${locationName} coordinates are missing.` },
        409,
      );
    }

    const distance = distanceInMeters(
      driverLatitude,
      driverLongitude,
      Number(targetLatitude),
      Number(targetLongitude),
    );

    if (distance > ARRIVAL_RADIUS_METERS) {
      return jsonResponse(
        {
          error: `You must be within 500 meters of the ${locationName} location.`,
          distanceMeters: Math.round(distance),
        },
        409,
      );
    }

    // Only the assigned driver can advance the trip to its next arrival status.
    const { data: updated, error: updateError } = await admin
      .from('trips')
      .update({ status: newStatus })
      .eq('trip_id', tripID)
      .eq('driver_id', user.id)
      .eq('status', trip.status)
      .select('trip_id, status')
      .maybeSingle();

    if (updateError) {
      console.error('Arrival update failed:', updateError.message);
      return jsonResponse(
        { error: 'Could not update the trip arrival status.' },
        500,
      );
    }

    if (!updated) {
      return jsonResponse(
        { error: 'The trip status changed. Please refresh your trips.' },
        409,
      );
    }

    return jsonResponse({
      tripID: updated.trip_id,
      status: updated.status,
    });
  } catch (error) {
    console.error(
      'Arrive-trip failed:',
      error instanceof Error ? error.message : error,
    );

    return jsonResponse(
      { error: 'Unable to report arrival. Please try again.' },
      500,
    );
  }
});
