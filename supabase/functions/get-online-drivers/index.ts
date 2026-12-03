import { createClient } from 'jsr:@supabase/supabase-js@2';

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
      'Cache-Control': 'no-store',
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
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      console.error('Supabase server configuration is missing.');
      return jsonResponse(
        { error: 'Location service is not configured.' },
        500,
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Only drivers reporting a location within the last five minutes.
    const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();

    const { data, error } = await supabase
      .from('driver_locations')
      .select('latitude, longitude')
      .gt('updated_at', cutoff)
      .not('latitude', 'is', null)
      .not('longitude', 'is', null);

    if (error) {
      console.error('Online driver location query failed:', error.message);
      return jsonResponse(
        { error: 'Could not retrieve driver locations.' },
        500,
      );
    }

    // Return approximate coordinates only.
    // No driver names, IDs, or exact coordinates are exposed.
    const locations = (data ?? [])
      .filter((item) =>
        Number.isFinite(item.latitude) &&
        Number.isFinite(item.longitude) &&
        item.latitude >= -90 &&
        item.latitude <= 90 &&
        item.longitude >= -180 &&
        item.longitude <= 180
      )
      .map((item) => ({
        latitude: Math.round(item.latitude * 100) / 100,
        longitude: Math.round(item.longitude * 100) / 100,
      }));

    return jsonResponse({ locations });
  } catch (error) {
    console.error(
      'Online driver service failed:',
      error instanceof Error ? error.message : error,
    );

    return jsonResponse(
      { error: 'Online driver service is unavailable.' },
      500,
    );
  }
});
