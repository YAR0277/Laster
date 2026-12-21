// All Admin reads go through these helpers, so a later backend change
// only needs to touch this file.
import { supabase } from './supabase'
import type { Trip } from './format'

export type Driver = {
  driver_id: string
  first_name: string
  last_name: string
  phone: string
  email: string
  make: string
  model: string
  year: string
  license_number: string
  license_state: string
  date_of_birth: string
  insurance_policy: string
  insurance_company: string
  insurance_expiration_date: string
  license_expiration_date: string
  vin_number: string
  rating: number | null
  number_of_ratings: number
  number_of_trips: number
  is_available: boolean
  license_status: boolean
  insurance_status: boolean
  payout_status: boolean
  account_status: boolean
}

export type Transfer = {
  transfer_id: string
  trip_id: string
  driver_id: string
  driver_name: string | null
  transfer_amount: number | string
  transfer_status: 'pending' | 'transferred' | 'failed' | 'reversed'
  stripe_transfer_id: string | null
  trip_status: string | null
  payment_status: string | null
  created_at: string
  transferred_at: string | null
  processing_started_at: string | null
}

export type Payout = {
  payout_id: string
  driver_id: string
  driver_name: string | null
  payout_amount: number | string
  payout_type: 'standard' | 'instant'
  fees: number | string
  net_payout: number | string
  currency: string
  payout_status: 'pending' | 'in_transit' | 'paid' | 'failed' | 'canceled'
  stripe_payout_id: string | null
  created_at: string
  paid_at: string | null
}

export type AppLog = {
  id: number
  timestamp: string
  app_version: string
  app: 'Customer' | 'Driver'
  level: 'info' | 'warning' | 'error'
  function: string
  message: string | null
}

function fail(what: string, error: { message: string; code?: string }): never {
  // PGRST202: function not found, i.e. the admin migration has not been applied yet.
  if (error.code === 'PGRST202') {
    throw new Error(`${what}: this needs the database update in supabase/migrations/20261221120000_admin_trip_history.sql.`)
  }
  throw new Error(`${what}: ${error.message}`)
}

export async function getDrivers() {
  const { data, error } = await supabase.rpc('admin_get_drivers')
  if (error) fail('Could not load drivers', error)
  return (data ?? []) as Driver[]
}

export async function setDocumentStatus(driverId: string, document: 'license' | 'insurance', approved: boolean) {
  const { error } = await supabase.rpc('admin_set_driver_document_status', {
    p_driver_id: driverId,
    p_document: document,
    p_approved: approved,
  })
  if (error) fail(`Could not update ${document} status`, error)
}

export async function getTrips(limit = 500) {
  const { data, error } = await supabase.rpc('admin_get_trips', { p_limit: limit })
  if (error) fail('Could not load hauls', error)
  return (data ?? []) as Trip[]
}

export async function getTrip(tripId: string) {
  const { data, error } = await supabase.rpc('admin_get_trip', { p_trip_id: tripId })
  if (error) fail('Could not load the haul', error)
  if (!data) throw new Error('Haul not found.')
  return data as { trip: Trip; transfer: Omit<Transfer, 'driver_name' | 'trip_status' | 'payment_status'> | null }
}

export async function getTransfers() {
  const { data, error } = await supabase.rpc('admin_get_transfers')
  if (error) fail('Could not load transfers', error)
  return (data ?? []) as Transfer[]
}

export async function retryTransfer(tripID: string) {
  const { data, error } = await supabase.functions.invoke('api?action=admin_retry_transfer', { body: { tripID } })
  if (error) throw new Error(`Transfer retry failed: ${error.message}`)
  if (data?.error) throw new Error(`Transfer retry failed: ${data.error}`)
  return { alreadyTransferred: !!data?.alreadyTransferred }
}

export async function getPayouts() {
  const { data, error } = await supabase.rpc('admin_get_payouts', { p_limit: 500 })
  if (error) fail('Could not load bank payouts', error)
  return (data ?? []) as Payout[]
}

export async function getLogs() {
  const [settings, logs] = await Promise.all([
    supabase.from('app_logging_settings').select('enabled').eq('id', true).single(),
    supabase
      .from('app_logs')
      .select('id, timestamp, app_version, app, level, function, message')
      .order('timestamp', { ascending: false })
      .order('id', { ascending: false })
      .limit(1000),
  ])
  if (settings.error) fail('Could not load logging setting', settings.error)
  if (logs.error) fail('Could not load logs', logs.error)
  return { enabled: settings.data.enabled as boolean, logs: (logs.data ?? []) as AppLog[] }
}

export async function setLogging(enabled: boolean) {
  const { error } = await supabase.from('app_logging_settings').update({ enabled }).eq('id', true)
  if (error) fail('Could not update logging setting', error)
}

export async function deleteAllLogs() {
  const { error } = await supabase.from('app_logs').delete().not('id', 'is', null)
  if (error) fail('Could not delete logs', error)
}

export type FareModel = 'ProductionFare' | 'TestFare'
export type ItemSize = 'small' | 'medium' | 'large' | 'xl'

// fare_settings plus the driver's share from payment_settings.
export type Pricing = {
  fare_model: FareModel
  base_fare_cents: number
  per_mile_cents: number
  minimum_fare_cents: number
  size_surcharge_cents: Record<ItemSize, number>
  stairs_surcharge_cents: number
  test_fare_cents: number
  driver_payout_percent: number
  updated_at?: string
}

export async function getPricing() {
  const { data, error } = await supabase.rpc('admin_get_pricing')
  if (error) fail('Could not load pricing', error)
  return data as Pricing
}

export async function savePricing(pricing: Pricing) {
  const { error } = await supabase.rpc('admin_save_pricing', { p_settings: pricing })
  if (error) fail('Could not save pricing', error)
}
