// Laster's single edge function. Every app, Admin and database call comes
// here with an action name, in the JSON body ({ action: 'request_haul', ... })
// or in the address (?action=transfer_haul). Each action keeps its own
// sign-in or secret check inside its handler.
//
// Map lookups (place_suggest, place_details, reverse_geocode, route_miles)
// go to Google from here, so the Google key stays on the server.
//
// Stripe calls two functions of its own: stripe-payout-webhook and
// driver-payout-onboarding-callback.
import { handle as adminRetryTransfer } from './actions/admin_retry_transfer.ts';
import { handle as cancelHaul } from './actions/cancel_haul.ts';
import { handle as cleanupPhoto } from './actions/cleanup_photo.ts';
import { handle as completeHaul } from './actions/complete_haul.ts';
import { handle as customerPaymentSetup } from './actions/customer_payment_setup.ts';
import { handle as customerVerifyPayment } from './actions/customer_verify_payment.ts';
import { handle as deleteCustomer } from './actions/delete_customer.ts';
import { handle as deleteDriver } from './actions/delete_driver.ts';
import { handle as driverPayout } from './actions/driver_payout.ts';
import { handle as driverPayoutOnboarding } from './actions/driver_payout_onboarding.ts';
import { handle as driverVerifyPayout } from './actions/driver_verify_payout.ts';
import { makeHandler as maps } from './actions/maps.ts';
import { handle as requestHaul } from './actions/request_haul.ts';
import { handle as transferHaul } from './actions/transfer_haul.ts';

type Handler = (req: Request) => Promise<Response>;

const ACTIONS: Record<string, Handler> = {
  request_haul: requestHaul,
  cancel_haul: cancelHaul,
  complete_haul: completeHaul,
  transfer_haul: transferHaul,
  admin_retry_transfer: adminRetryTransfer,
  cleanup_photo: cleanupPhoto,
  customer_payment_setup: customerPaymentSetup,
  customer_verify_payment: customerVerifyPayment,
  driver_payout: driverPayout,
  driver_payout_onboarding: driverPayoutOnboarding,
  driver_verify_payout: driverVerifyPayout,
  delete_customer: deleteCustomer,
  delete_driver: deleteDriver,
  place_suggest: maps('place_suggest'),
  place_details: maps('place_details'),
  reverse_geocode: maps('reverse_geocode'),
  route_miles: maps('route_miles'),
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-transfer-trip-secret, x-cargo-cleanup-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  let action = new URL(req.url).searchParams.get('action');
  if (!action && req.method === 'POST') {
    const body = await req.clone().json().catch(() => null);
    action = typeof body?.action === 'string' ? body.action : null;
  }

  const handler = action ? ACTIONS[action] : undefined;
  if (!handler) {
    return json({ error: 'Unknown action.' }, 400);
  }

  return await handler(req);
});
