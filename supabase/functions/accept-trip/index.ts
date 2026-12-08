import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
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
      console.error('accept-trip configuration is incomplete');
      return jsonResponse(
        { error: 'Trip acceptance service is not configured.' },
        500,
      );
    }

    // Authenticate the driver making this request.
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

    // Validate the acceptance request.
    const body = await req.json().catch(() => null);
    const tripID = body?.tripID;
    const driverLatitude = body?.driverLatitude;
    const driverLongitude = body?.driverLongitude;
    const arrivalDistance = body?.arrivalDistance;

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
      driverLongitude > 180 ||
      typeof arrivalDistance !== 'number' ||
      !Number.isFinite(arrivalDistance) ||
      arrivalDistance < 0
    ) {
      return jsonResponse(
        { error: 'Trip ID, location, and arrival distance are required.' },
        400,
      );
    }

    const admin = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // The database checks account status and accepts the trip atomically.
    const { data: accepted, error: acceptError } = await admin.rpc(
      'accept_trip_secure',
      {
        p_trip_id: tripID,
        p_driver_id: user.id,
        p_driver_lat: driverLatitude,
        p_driver_lon: driverLongitude,
        p_distance_to_arrival: arrivalDistance,
      },
    );

    if (acceptError) {
      console.error(
        'Atomic trip acceptance failed:',
        acceptError.message,
      );

      const message = acceptError.message ?? '';

      if (message.includes('TRIP_NOT_REQUESTED')) {
        return jsonResponse(
          { error: 'This trip is no longer available.' },
          409,
        );
      }

      if (message.includes('PAYMENT_NOT_AUTHORIZED')) {
        return jsonResponse(
          { error: 'This trip does not have an authorized payment.' },
          409,
        );
      }

      if (message.includes('DRIVER_HAS_ACTIVE_TRIP')) {
        return jsonResponse(
          { error: 'You can only accept one trip at a time.' },
          409,
        );
      }

      if (message.includes('DRIVER_NOT_FOUND')) {
        return jsonResponse(
          { error: 'A Laster driver account is required.' },
          403,
        );
      }

      if (message.includes('DRIVER_NOT_ACTIVE')) {
        return jsonResponse(
          {
            error: 'Your driver account is not active. Please check your account status.',
            code: 'DRIVER_NOT_ACTIVE',
          },
          403,
        );
      }

      return jsonResponse(
        { error: 'The trip could not be accepted. Refresh and try again.' },
        409,
      );
    }

    return jsonResponse({
      tripID,
      status: 'Accepted',
      driverID: user.id,
      accepted,
    });
  } catch (error) {
    console.error(
      'accept-trip failed:',
      error instanceof Error ? error.message : error,
    );

    return jsonResponse(
      { error: 'Unable to accept the trip. Please try again.' },
      500,
    );
  }
});
