import { useAsync } from '../lib/useAsync'
import { useParams, Link } from 'react-router-dom'
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip } from 'react-leaflet'
import { getTrip } from '../lib/data'
import { formatAddress, money, num, routeLabel, when, type Trip } from '../lib/format'
import { ErrorNotice, Fact, Loading, Steps, TripBadge } from '../ui'

export default function HaulDetail() {
  const { id = '' } = useParams()
  const [data, error, reload] = useAsync(() => getTrip(id), [id])

  if (error) return <div className="grid"><h1>Haul</h1><ErrorNotice error={error} /></div>
  if (!data) return <Loading />
  const { trip, transfer } = data
  const laster = num(trip.fare) - num(trip.payout)

  return (
    <div className="grid">
      <div className="row between">
        <h1>Haul {trip.code ?? ''} <TripBadge status={trip.status} /></h1>
        <div className="row">
          <Link to="/hauls" className="small muted">← All hauls</Link>
          <button className="secondary" onClick={reload}>Refresh</button>
        </div>
      </div>
      <p className="muted" style={{ margin: 0 }}><b>{trip.cargo || '—'}</b> · {routeLabel(trip)} · requested {when(trip.requested_at)}</p>

      <div className="grid g2">
        <div className="card stack">
          <h2>Route</h2>
          <RouteMap trip={trip} />
          <div className="facts">
            <Fact label="From" value={formatAddress(trip.from_location)} />
            <Fact label="To" value={formatAddress(trip.to_location)} />
            <Fact label="Distance" value={trip.distance != null ? `${num(trip.distance).toFixed(1)} mi` : null} />
          </div>
        </div>
        <div className="card stack">
          <h2>Life cycle</h2>
          {trip.status === 'Aborted' ? <div className="notice bad">This haul was aborted{trip.completed_at ? ` on ${when(trip.completed_at)}` : ''}.</div> : null}
          {trip.status === 'Not submitted' ? <div className="notice warn">Never submitted: the card was not authorized.</div> : null}
          <Steps
            status={trip.status === 'Aborted' || trip.status === 'Not submitted' ? 'Not submitted' : trip.status}
            times={{ Requested: when(trip.requested_at), Completed: trip.status === 'Completed' ? when(trip.completed_at) : undefined }}
          />
        </div>
      </div>

      <div className="grid g3">
        <div className="card stack">
          <h2>Items</h2>
          <Photo url={trip.cargo_photo} alt="Items (customer)" />
          {trip.extra_cargo_photos?.length ? (
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {trip.extra_cargo_photos.map((url, i) => (
                <div key={url} style={{ flex: '1 1 30%', minWidth: 0 }}>
                  <Photo url={url} alt={`Item photo ${i + 2}`} />
                </div>
              ))}
            </div>
          ) : null}
          <b>{trip.cargo || '—'}</b>
          <div className="row" style={{ gap: 8 }}>
            <div className="stack" style={{ flex: 1, gap: 4 }}>
              <span className="small muted">Loaded (driver, at pickup)</span>
              <Photo url={trip.loaded_photo} alt="Loaded" />
            </div>
            <div className="stack" style={{ flex: 1, gap: 4 }}>
              <span className="small muted">Delivered (driver, at drop-off)</span>
              <Photo url={trip.delivered_photo} alt="Delivered" />
            </div>
          </div>
        </div>
        <div className="card stack">
          <h2>People</h2>
          <div className="facts">
            <Fact label="Customer" value={trip.customer_id ? trip.customer_first_name : 'Deleted account'} />
            <Fact label="Customer phone" value={trip.phone} />
            <Fact label="Driver" value={trip.driver_id ? <Link to={`/drivers/${trip.driver_id}`}>{trip.driver_first_name || 'Driver'}</Link> : null} />
            <Fact label="Truck" value={trip.truck} />
          </div>
        </div>
        <div className="card stack">
          <h2>Money</h2>
          <div className="facts">
            <Fact label="Fare (customer)" value={money(trip.fare)} />
            <Fact label="Driver payout" value={money(trip.payout)} />
            <Fact label="Laster keeps" value={trip.fare != null ? money(laster) : null} />
            <Fact label="Payment" value={trip.payment_status} />
            <Fact label="Authorized" value={when(trip.payment_authorized_at)} />
            <Fact label="Captured" value={when(trip.payment_captured_at)} />
            {trip.payment_refunded_at ? <Fact label="Refunded" value={when(trip.payment_refunded_at)} /> : null}
          </div>
          {trip.stripe_payment_intent_id ? <span className="mono muted">{trip.stripe_payment_intent_id}</span> : null}
        </div>
      </div>

      <div className="card stack">
        <h2>Transfer to driver</h2>
        {transfer ? (
          <div className="facts">
            <Fact label="Status" value={transfer.transfer_status} />
            <Fact label="Amount" value={money(transfer.transfer_amount)} />
            <Fact label="Created" value={when(transfer.created_at)} />
            <Fact label="Transferred" value={when(transfer.transferred_at)} />
            <Fact label="Stripe transfer" value={transfer.stripe_transfer_id ? <span className="mono">{transfer.stripe_transfer_id}</span> : null} />
          </div>
        ) : <p className="muted small" style={{ margin: 0 }}>No transfer yet. One is created when the haul is completed.</p>}
      </div>
    </div>
  )
}

function RouteMap({ trip }: { trip: Trip }) {
  const from = coords(trip.trip_from_lat, trip.trip_from_lon)
  const to = coords(trip.trip_to_lat, trip.trip_to_lon)
  if (!from && !to) return <div className="map photo"><span className="muted small">No coordinates saved for this haul</span></div>
  const points = [from, to].filter(Boolean) as [number, number][]
  return (
    <div className="map">
      <MapContainer bounds={points.length > 1 ? points : undefined} center={points.length === 1 ? points[0] : undefined} zoom={13}
        boundsOptions={{ padding: [40, 40] }} style={{ height: '100%' }} scrollWheelZoom={false}>
        <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {from ? <CircleMarker center={from} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#15803d', fillOpacity: 1 }}><Tooltip>Pickup</Tooltip></CircleMarker> : null}
        {to ? <CircleMarker center={to} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#f26b1d', fillOpacity: 1 }}><Tooltip>Destination</Tooltip></CircleMarker> : null}
        {from && to ? <Polyline positions={[from, to]} pathOptions={{ color: '#111827', weight: 3, dashArray: '6 8' }} /> : null}
      </MapContainer>
    </div>
  )
}

function coords(lat: unknown, lon: unknown): [number, number] | null {
  const a = Number(lat), b = Number(lon)
  return lat != null && lon != null && Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null
}

/** A haul photo that opens full size, or a placeholder. */
function Photo({ url, alt }: { url?: string | null; alt: string }) {
  return url
    ? <a href={url} target="_blank" rel="noreferrer"><img className="photo" src={url} alt={alt} /></a>
    : <div className="photo"><span className="muted small">No photo</span></div>
}
