import { useAsync } from '../lib/useAsync'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getDrivers, type Driver } from '../lib/data'
import { Approved, ErrorNotice, Loading } from '../ui'

const FILTERS: { label: string; test: (d: Driver) => boolean }[] = [
  { label: 'Not approved', test: (d) => !d.account_status },
  { label: 'Approved', test: (d) => d.account_status },
  { label: 'Available now', test: (d) => d.account_status && d.is_available },
  { label: 'All', test: () => true },
]

export default function Drivers() {
  const nav = useNavigate()
  const [f, setF] = useState(0)
  const [q, setQ] = useState('')
  const [drivers, error, reload] = useAsync(getDrivers, [])

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (drivers ?? []).filter((d) =>
      FILTERS[f]!.test(d) &&
      (!term || [d.first_name, d.last_name, d.email, d.phone, d.make, d.model].some((v) => v?.toLowerCase().includes(term))),
    )
  }, [drivers, f, q])

  return (
    <div className="grid">
      <h1>Drivers</h1>
      <div className="toolbar">
        <div className="tabs">
          {FILTERS.map((x, i) => (
            <button key={x.label} className={i === f ? 'on' : ''} onClick={() => setF(i)}>
              {x.label}{drivers ? ` (${drivers.filter(x.test).length})` : ''}
            </button>
          ))}
        </div>
        <div className="filters">
          <input style={{ minWidth: 240 }} placeholder="Search name, email, phone, truck" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="secondary" onClick={reload}>Refresh</button>
        </div>
      </div>
      <ErrorNotice error={error} />
      {!drivers && !error ? <Loading /> : null}
      {drivers ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Phone</th><th>Truck</th><th>License</th><th>Insurance</th><th>Payouts</th><th>Account</th><th>Hauls</th><th>Rating</th></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.driver_id} className="click" onClick={() => nav(`/drivers/${d.driver_id}`)}>
                  <td><b>{d.first_name} {d.last_name}</b><span className="sub">{d.email}</span></td>
                  <td>{d.phone}</td>
                  <td className="small">{d.year} {d.make} {d.model}</td>
                  <td><Approved approved={d.license_status} /></td>
                  <td><Approved approved={d.insurance_status} /></td>
                  <td><Approved approved={d.payout_status} yes="Ready" no="Not set up" /></td>
                  <td>{d.account_status ? <span className="badge ok">{d.is_available ? 'Available' : 'Approved'}</span> : <span className="badge warn">Pending</span>}</td>
                  <td>{d.number_of_trips ?? 0}</td>
                  <td>{d.rating != null ? `★ ${Number(d.rating).toFixed(2)}` : '—'}<span className="sub">{d.number_of_ratings ? `${d.number_of_ratings} ratings` : ''}</span></td>
                </tr>
              ))}
              {rows.length === 0 ? <tr><td colSpan={9} className="muted">No drivers here.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}
