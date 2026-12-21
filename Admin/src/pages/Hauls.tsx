import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '../lib/useAsync'
import { getTrips } from '../lib/data'
import { localDateKey, money, num, routeLabel, when, type TripStatus } from '../lib/format'
import { ErrorNotice, Loading, TripBadge } from '../ui'

const FILTERS: { label: string; statuses: TripStatus[] | null }[] = [
  { label: 'All', statuses: null },
  { label: 'Requested', statuses: ['Requested'] },
  { label: 'In progress', statuses: ['Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'] },
  { label: 'Completed', statuses: ['Completed'] },
  { label: 'Aborted', statuses: ['Aborted'] },
]

export default function Hauls() {
  const nav = useNavigate()
  const [f, setF] = useState(0)
  const [q, setQ] = useState('')
  const [date, setDate] = useState('')
  const [hauls, error, reload] = useAsync(() => getTrips(2000), [])

  const rows = useMemo(() => {
    const statuses = FILTERS[f]!.statuses
    const term = q.trim().toLowerCase()
    return (hauls ?? []).filter((h) =>
      (!statuses || statuses.includes(h.status)) &&
      (!date || localDateKey(h.requested_at) === date) &&
      (!term || [h.code, h.cargo, h.customer_first_name, h.driver_first_name, h.from_location, h.to_location]
        .some((v) => v?.toLowerCase().includes(term))),
    )
  }, [hauls, f, q, date])

  const total = rows.filter((h) => h.status === 'Completed').reduce((s, h) => s + num(h.fare), 0)

  return (
    <div className="grid">
      <h1>Hauls</h1>
      <div className="toolbar">
        <div className="tabs">
          {FILTERS.map((x, i) => <button key={x.label} className={i === f ? 'on' : ''} onClick={() => setF(i)}>{x.label}</button>)}
        </div>
        <div className="filters">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} title="Requested on" />
          <input style={{ minWidth: 240 }} placeholder="Search code, item, name, address" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="secondary" onClick={reload}>Refresh</button>
        </div>
      </div>
      <ErrorNotice error={error} />
      {!hauls && !error ? <Loading /> : null}
      {hauls ? (
        <>
          <p className="small muted" style={{ margin: 0 }}>{rows.length} hauls · completed fares {money(total)}</p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Code</th><th>Customer</th><th>Item</th><th>Route</th><th>Driver</th><th>Status</th><th>Payment</th><th>Fare</th><th>When</th></tr></thead>
              <tbody>
                {rows.map((h) => (
                  <tr key={h.trip_id} className="click" onClick={() => nav(`/hauls/${h.trip_id}`)}>
                    <td className="code"><b>{h.code ?? '—'}</b></td>
                    <td>{h.customer_first_name || '—'}</td>
                    <td>{h.cargo || '—'}</td>
                    <td className="small" title={`${h.from_location ?? ''} → ${h.to_location ?? ''}`}>
                      {routeLabel(h)}{h.distance != null ? ` · ${num(h.distance).toFixed(1)} mi` : ''}
                    </td>
                    <td>{h.driver_first_name || '—'}</td>
                    <td><TripBadge status={h.status} /></td>
                    <td className="small">{h.payment_status ?? '—'}</td>
                    <td>{money(h.fare)}</td>
                    <td className="small muted">{when(h.requested_at)}</td>
                  </tr>
                ))}
                {rows.length === 0 ? <tr><td colSpan={9} className="muted">No hauls match.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  )
}
