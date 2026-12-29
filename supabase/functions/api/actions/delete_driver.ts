import { createClient } from 'jsr:@supabase/supabase-js@2';

import { BLANK_DRIVER_ON_TRIP, folderFiles, removeFiles, storageFile } from '../personalData.ts';

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

export const handle = async (req: Request): Promise<Response> => {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (
      !supabaseUrl ||
      !supabaseAnonKey ||
      !serviceRoleKey
    ) {
      return new Response(
        JSON.stringify({
          error: 'Server configuration error.',
        }),
        {
          status: 500,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    }

    const authorization = req.headers.get('Authorization');

    if (!authorization) {
      return new Response(
        JSON.stringify({
          error: 'Missing authorization.',
        }),
        {
          status: 401,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    }

    const supabase = createClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        global: {
          headers: {
            Authorization: authorization,
          },
        },
      },
    );

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return new Response(
        JSON.stringify({
          error: 'You must be logged in to delete your account.',
        }),
        {
          status: 401,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    }

    const admin = createClient(
      supabaseUrl,
      serviceRoleKey,
    );

    const { data: acceptedTrip, error: tripError } =
      await admin
        .from('trips')
        .select('trip_id')
        .eq('driver_id', user.id)
        .in('status', ['Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'])
        .limit(1)
        .maybeSingle();

    if (tripError) {
      return new Response(
        JSON.stringify({
          error: `The driver's current haul could not be checked: ${tripError.message}`,
        }),
        {
          status: 500,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    }

    if (acceptedTrip) {
      return new Response(
        JSON.stringify({
          error:
            'You have a haul under way. Finish it before deleting your account.',
        }),
        {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    }

    // 1. The driver's truck photos and documents.
    const { data: driverRow, error: driverReadError } = await admin
      .from('drivers')
      .select('truck_photo, insurance_card_path')
      .eq('driver_id', user.id)
      .maybeSingle();
    if (driverReadError) {
      return json({ error: `The driver account could not be read: ${driverReadError.message}` }, 500);
    }
    const { data: trips, error: tripsError } = await admin
      .from('trips')
      .select('truck_photo')
      .eq('driver_id', user.id);
    if (tripsError) {
      return json({ error: `The driver's hauls could not be read: ${tripsError.message}` }, 500);
    }
    try {
      await removeFiles(admin, [
        storageFile(driverRow?.truck_photo, supabaseUrl),
        ...(trips ?? []).map((t) => storageFile(t.truck_photo, supabaseUrl)),
        driverRow?.insurance_card_path ? { bucket: 'driver-documents', path: driverRow.insurance_card_path } : null,
        ...(await folderFiles(admin, 'driver-documents', user.id)),
      ]);
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : 'The photos could not be deleted.' }, 500);
    }

    // 2. The driver's name, truck, truck photo link and location on their hauls.
    const { error: blankError } = await admin
      .from('trips')
      .update(BLANK_DRIVER_ON_TRIP)
      .eq('driver_id', user.id);
    if (blankError) {
      return json({ error: `The driver's hauls could not be updated: ${blankError.message}` }, 500);
    }

    // 2b. The driver's chat messages on their hauls.
    const { error: messagesError } = await admin.from('messages').delete().eq('sender_id', user.id);
    if (messagesError) {
      return json({ error: `The driver's messages could not be deleted: ${messagesError.message}` }, 500);
    }

    // 3. The account itself (its hauls keep a NULL driver_id).
    const { error: driverError } = await admin
      .from('drivers')
      .delete()
      .eq('driver_id', user.id);

    if (driverError) {
      return new Response(
        JSON.stringify({
          error: `The driver account could not be deleted: ${driverError.message}`,
        }),
        {
          status: 500,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    }

    const { error: authError } =
      await admin.auth.admin.deleteUser(user.id);

    if (authError) {
      return new Response(
        JSON.stringify({
          error:
            `The driver profile was deleted, but the login account could not be deleted: ${authError.message}`,
        }),
        {
          status: 500,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected server error.',
      }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    );
  }
};
