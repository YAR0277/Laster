// Haul statuses as defined in Common/src/data/Trip.ts.
export type TripStatus =
  | 'Not submitted'
  | 'Requested'
  | 'Accepted'
  | 'ArrivedAtPickup'
  | 'ArrivedAtDestination'
  | 'Completed'
  | 'Aborted'

// Loose shape: rows come from admin_get_trips() as jsonb, so every column may be missing.
export type Trip = {
  trip_id: string
  // Short code shown to people (e.g. 24GHR7); trip_id stays internal.
  code?: string | null
  customer_id?: string | null
  driver_id?: string | null
  customer_first_name?: string | null
  driver_first_name?: string | null
  truck?: string | null
  from_location?: string | null
  to_location?: string | null
  trip_from_lat?: number | null
  trip_from_lon?: number | null
  trip_to_lat?: number | null
  trip_to_lon?: number | null
  cargo?: string | null
  cargo_photo?: string | null
  loaded_photo?: string | null
  delivered_photo?: string | null
  phone?: string | null
  distance?: number | string | null
  fare?: number | string | null
  payout?: number | string | null
  status: TripStatus
  payment_status?: string | null
  stripe_payment_intent_id?: string | null
  requested_at?: string | null
  completed_at?: string | null
  payment_authorized_at?: string | null
  payment_captured_at?: string | null
  payment_refunded_at?: string | null
}

export const STATUS_LABEL: Record<TripStatus, string> = {
  'Not submitted': 'Not submitted',
  Requested: 'Requested',
  Accepted: 'Accepted',
  ArrivedAtPickup: 'At pickup',
  ArrivedAtDestination: 'At destination',
  Completed: 'Completed',
  Aborted: 'Aborted',
}

export const ACTIVE_STATUSES: TripStatus[] = ['Requested', 'Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination']

// The haul life cycle shown as the vertical timeline.
export const TRIP_STEPS: { status: TripStatus; label: string }[] = [
  { status: 'Requested', label: 'Requested' },
  { status: 'Accepted', label: 'Driver accepted' },
  { status: 'ArrivedAtPickup', label: 'Arrived at pickup' },
  { status: 'ArrivedAtDestination', label: 'Arrived at destination' },
  { status: 'Completed', label: 'Completed' },
]

export function stepIndex(status: TripStatus) {
  if (status === 'Not submitted') return -1
  return TRIP_STEPS.findIndex((s) => s.status === status)
}

export function statusTone(status: TripStatus) {
  if (status === 'Completed') return 'ok'
  if (status === 'Aborted') return 'bad'
  if (status === 'Not submitted') return 'grey'
  if (status === 'Requested') return 'warn'
  return 'brand'
}

export function num(value: number | string | null | undefined) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

export function money(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === '') return '—'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num(value))
}

export function when(value: string | null | undefined) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function timeAgo(value: string | null | undefined) {
  if (!value) return '—'
  const t = new Date(value).getTime()
  if (!Number.isFinite(t)) return '—'
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`
  return when(value)
}

export function localDateKey(value: string | null | undefined) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function shortId(id: string | null | undefined) {
  if (!id) return '—'
  return id.length > 10 ? `${id.slice(0, 9)}…` : id
}

const US_STATES = new Set([
  'alabama','alaska','arizona','arkansas','california','colorado','connecticut','delaware','district of columbia',
  'florida','georgia','hawaii','idaho','illinois','indiana','iowa','kansas','kentucky','louisiana','maine','maryland',
  'massachusetts','michigan','minnesota','mississippi','missouri','montana','nebraska','nevada','new hampshire',
  'new jersey','new mexico','new york','north carolina','north dakota','ohio','oklahoma','oregon','pennsylvania',
  'rhode island','south carolina','south dakota','tennessee','texas','utah','vermont','virginia','washington',
  'west virginia','wisconsin','wyoming',
])

// Shortens a full address to "street or place, town", e.g.
// "609, Beauregard Drive Southeast, Beaureguard Estates, Leesburg, Loudoun County, Virginia, 20175, United States"
// becomes "609 Beauregard Drive Southeast, Leesburg".
export function shortPlace(address: string | null | undefined) {
  if (!address) return '—'
  let parts = address.split(',').map((p) => p.trim()).filter(Boolean)
  parts = parts.filter((p) => {
    const lower = p.toLowerCase().replace(/\s+\d{5}(-\d{4})?$/, '')
    return !(
      /^\d{5}(-\d{4})?$/.test(p) ||
      /^(united states( of america)?|usa|us)$/i.test(p) ||
      /\bcounty$/i.test(p) ||
      US_STATES.has(lower) ||
      /^[A-Z]{2}( \d{5}(-\d{4})?)?$/.test(p)
    )
  })
  if (parts.length > 1 && /^\d+[A-Za-z]?$/.test(parts[0]!)) {
    parts = [`${parts[0]} ${parts[1]}`, ...parts.slice(2)]
  }
  if (parts.length === 0) return address
  if (parts.length === 1) return parts[0]!
  return `${parts[0]}, ${parts[parts.length - 1]}`
}

export function routeLabel(t: Pick<Trip, 'from_location' | 'to_location'>) {
  return `${shortPlace(t.from_location)} → ${shortPlace(t.to_location)}`
}
