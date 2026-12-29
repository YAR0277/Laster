import { createClient } from 'jsr:@supabase/supabase-js@2';

import { BLANK_CUSTOMER_ON_TRIP, removeFiles, storageFile } from '../personalData.ts';

const STRIPE_API_VERSION = '2026-09-30.endive';

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

export const handle = async (req: Request): Promise<Response> => {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Server configuration error.' }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    const authorization = req.headers.get('Authorization');

    if (!authorization) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization.' }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: { Authorization: authorization },
      },
    });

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
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    // Not while a haul is waiting for a driver or under way: it still needs
    // the addresses and the phone number.
    const { data: acceptedTrip, error: tripError } = await admin
      .from('trips')
      .select('trip_id')
      .eq('customer_id', user.id)
      .in('status', ['Requested', 'Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'])
      .limit(1)
      .maybeSingle();

    if (tripError) {
      return new Response(
        JSON.stringify({
          error: `The customer's current haul could not be checked: ${tripError.message}`,
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    if (acceptedTrip) {
      return new Response(
        JSON.stringify({
          error:
            'You have a haul waiting for a driver or under way. Finish or cancel it before deleting your account.',
        }),
        {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    // 1. The saved card: delete the customer at Stripe.
    const { data: customerRow, error: customerReadError } = await admin
      .from('customers')
      .select('stripe_customer_id')
      .eq('customer_id', user.id)
      .maybeSingle();
    if (customerReadError) {
      return json({ error: `The customer account could not be read: ${customerReadError.message}` }, 500);
    }
    const stripeCustomerId = customerRow?.stripe_customer_id;
    if (stripeCustomerId) {
      const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');
      if (!stripeSecretKey) return json({ error: 'Server configuration error.' }, 500);
      const result = await fetch(`https://api.stripe.com/v1/customers/${encodeURIComponent(stripeCustomerId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${stripeSecretKey}`, 'Stripe-Version': STRIPE_API_VERSION },
      });
      if (!result.ok) {
        const data = await result.json().catch(() => null);
        if (data?.error?.code !== 'resource_missing') {
          console.error('Stripe customer delete failed:', result.status, data?.error?.code);
          return json({ error: 'Your saved card could not be removed. Please try again.' }, 502);
        }
      }
    }

    // 2. Photos of the customer's items on their hauls.
    const { data: trips, error: tripsError } = await admin
      .from('trips')
      .select('cargo_photo, extra_cargo_photos, loaded_photo, delivered_photo')
      .eq('customer_id', user.id);
    if (tripsError) {
      return json({ error: `The customer's hauls could not be read: ${tripsError.message}` }, 500);
    }
    try {
      await removeFiles(
        admin,
        (trips ?? []).flatMap((t) =>
          [t.cargo_photo, ...(t.extra_cargo_photos ?? []), t.loaded_photo, t.delivered_photo].map((url) => storageFile(url, supabaseUrl)),
        ),
      );
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : 'The photos could not be deleted.' }, 500);
    }

    // 3. The customer's name, phone, addresses and photo links on their hauls.
    const { error: blankError } = await admin
      .from('trips')
      .update(BLANK_CUSTOMER_ON_TRIP)
      .eq('customer_id', user.id);
    if (blankError) {
      return json({ error: `The customer's hauls could not be updated: ${blankError.message}` }, 500);
    }

    // 3b. The customer's chat messages on their hauls.
    const { error: messagesError } = await admin.from('messages').delete().eq('sender_id', user.id);
    if (messagesError) {
      return json({ error: `The customer's messages could not be deleted: ${messagesError.message}` }, 500);
    }

    // 4. The account itself (its hauls keep a NULL customer_id).
    const { error: customerError } = await admin
      .from('customers')
      .delete()
      .eq('customer_id', user.id);

    if (customerError) {
      return new Response(
        JSON.stringify({
          error: `The customer account could not be deleted: ${customerError.message}`,
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    const { error: authError } =
      await admin.auth.admin.deleteUser(user.id);

    if (authError) {
      return new Response(
        JSON.stringify({
          error:
            `The customer profile was deleted, but the login account could not be deleted: ${authError.message}`,
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    return new Response(
      JSON.stringify({ success: true }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
};
