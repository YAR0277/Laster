import { useAsync } from '../lib/useAsync'
import { useNavigate } from 'react-router-dom'
import { getDrivers, getTransfers, getTrips } from '../lib/data'
import { ACTIVE_STATUSES, money, num, routeLabel, timeAgo } from '../lib/format'
import { ErrorNotice, Loading, Stat, TripBadge } from '../ui'

export default function Overview() {
  const nav = useNavigate()
  const [data, error] = useAsync(async () => {
    const [trips, drivers, transfers] = await Promise.all([
      getTrips(1000),
      getDrivers(),
      getTransfers().catch(() => []),
    ])
    const since = Date.now() - 7 * 86400e3
    const recent = trips.filter((t) => t.status === 'Completed' && new Date(t.completed_at ?? t.requested_at ?? 0).getTime() >= since)
    return {
      active: trips.filter((t) => ACTIVE_STATUSES.includes(t.status)),
      completed: recent.length,
      bookings: recent.reduce((s, t) => s + num(t.fare), 0),
      revenue: recent.reduce((s, t) => s + num(t.fare) - num(t.payout), 0),
      approved: drivers.filter((d) => d.account_status).length,
      available: drivers.filter((d) => d.account_status && d.is_available).length,
      waiting: drivers.filter((d) => !d.account_status).length,
      failedTransfers: transfers.filter((t) => t.transfer_status === 'failed').length,
    }
  }, [])

  return (
    <div className="grid">
      <h1>Overview</h1>
      <ErrorNotice error={error} />
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <div className="grid g4">
            <Stat label="Completed (7 days)" value={String(data.completed)} />
            <Stat label="Gross bookings (7 days)" value={money(data.bookings)} />
            <Stat label="Laster revenue (7 days)" value={money(data.revenue)} />
            <Stat label="Drivers available / approved" value={`${data.available} / ${data.approved}`} />
          </div>
          {data.waiting ? (
            <div className="notice warn">
              {data.waiting} driver{data.waiting > 1 ? 's are' : ' is'} not approved yet. <a href="/drivers" onClick={(e) => { e.preventDefault(); nav('/drivers') }}>Review drivers</a>
            </div>
          ) : null}
          {data.failedTransfers ? (
            <div className="notice bad">
              {data.failedTransfers} driver transfer{data.failedTransfers > 1 ? 's' : ''} failed. <a href="/payouts" onClick={(e) => { e.preventDefault(); nav('/payouts') }}>Open payouts</a>
            </div>
          ) : null}

          <h2 style={{ marginTop: 8 }}>Live hauls ({data.active.length})</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Code</th><th>Item</th><th>Route</th><th>Customer</th><th>Driver</th><th>Status</th><th>Fare</th><th>Requested</th></tr></thead>
              <tbody>
                {data.active.map((t) => (
                  <tr key={t.trip_id} className="click" onClick={() => nav(`/hauls/${t.trip_id}`)}>
                    <td className="mono"><b>{t.code ?? '—'}</b></td>
                    <td>{t.cargo || '—'}</td>
                    <td className="small">{routeLabel(t)}</td>
                    <td>{t.customer_first_name || '—'}</td>
                    <td>{t.driver_first_name || '—'}</td>
                    <td><TripBadge status={t.status} /></td>
                    <td>{money(t.fare)}</td>
                    <td className="small muted">{timeAgo(t.requested_at)}</td>
                  </tr>
                ))}
                {data.active.length === 0 ? <tr><td colSpan={8} className="muted">Nothing in progress.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  )
}
