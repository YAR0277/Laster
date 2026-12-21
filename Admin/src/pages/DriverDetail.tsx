import { useAsync } from '../lib/useAsync'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getDrivers, getTransfers, getTrips, setDocumentStatus } from '../lib/data'
import { money, routeLabel, when } from '../lib/format'
import { Approved, ErrorNotice, Fact, Loading, Msg, TripBadge, type Message } from '../ui'

export default function DriverDetail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const [msg, setMsg] = useState<Message>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const [data, error, reload] = useAsync(async () => {
    const [drivers, trips, transfers] = await Promise.all([
      getDrivers(),
      // Hauls need the admin migration; show the driver even without it.
      getTrips(2000).catch(() => null),
      getTransfers().catch(() => []),
    ])
    const driver = drivers.find((d) => d.driver_id === id)
    if (!driver) throw new Error('Driver not found.')
    return {
      driver,
      trips: trips?.filter((t) => t.driver_id === id) ?? null,
      transfers: transfers.filter((t) => t.driver_id === id),
    }
  }, [id])

  if (error) return <div className="grid"><h1>Driver</h1><ErrorNotice error={error} /></div>
  if (!data) return <Loading />
  const { driver: d, trips, transfers } = data

  const setDoc = async (document: 'license' | 'insurance', approved: boolean) => {
    setMsg(null)
    setBusy(document)
    try {
      await setDocumentStatus(d.driver_id, document, approved)
      setMsg({ ok: true, text: `${document === 'license' ? "Driver's license" : 'Insurance'} ${approved ? 'approved' : 'marked not approved'}.` })
      reload()
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    }
    setBusy(null)
  }

  const paid = transfers.filter((t) => t.transfer_status === 'transferred').reduce((s, t) => s + Number(t.transfer_amount), 0)

  return (
    <div className="grid">
      <div className="row between">
        <h1>
          {d.first_name} {d.last_name}
          {d.account_status ? <span className="badge ok">Approved</span> : <span className="badge warn">Not approved</span>}
          {d.account_status && d.is_available ? <span className="badge brand">Available</span> : null}
        </h1>
        <Link to="/drivers" className="small muted">← All drivers</Link>
      </div>
      <Msg msg={msg} />

      <div className="grid g2">
        <div className="card stack">
          <h2>Driver</h2>
          <div className="facts">
            <Fact label="Email" value={d.email} />
            <Fact label="Phone" value={d.phone} />
            <Fact label="Date of birth" value={d.date_of_birth} />
            <Fact label="Hauls" value={d.number_of_trips ?? 0} />
            <Fact label="Rating" value={d.rating != null ? `★ ${Number(d.rating).toFixed(2)} (${d.number_of_ratings})` : null} />
            <Fact label="Paid out" value={money(paid)} />
          </div>
        </div>
        <div className="card stack">
          <h2>Truck</h2>
          <div className="facts">
            <Fact label="Vehicle" value={`${d.year} ${d.make} ${d.model}`} />
            <Fact label="VIN" value={d.vin_number} />
          </div>
        </div>
      </div>

      <div className="card stack">
        <div className="row between">
          <h2 style={{ margin: 0 }}>Verification</h2>
          <span className="small muted">The account is approved automatically once license, insurance and payouts are all approved.</span>
        </div>
        <div className="grid g3">
          <div className={`doc ${d.license_status ? 'approved' : ''}`}>
            <div className="row between"><b>Driver's license</b><Approved approved={d.license_status} /></div>
            <div className="facts">
              <Fact label="Number" value={d.license_number} />
              <Fact label="State" value={d.license_state} />
              <Fact label="Expires" value={d.license_expiration_date} />
            </div>
            <div className="row">
              <button className="small" disabled={busy !== null || d.license_status} onClick={() => void setDoc('license', true)}>Approve</button>
              <button className="small secondary" disabled={busy !== null || !d.license_status} onClick={() => void setDoc('license', false)}>Mark not approved</button>
            </div>
          </div>
          <div className={`doc ${d.insurance_status ? 'approved' : ''}`}>
            <div className="row between"><b>Insurance</b><Approved approved={d.insurance_status} /></div>
            <div className="facts">
              <Fact label="Company" value={d.insurance_company} />
              <Fact label="Policy" value={d.insurance_policy} />
              <Fact label="Expires" value={d.insurance_expiration_date} />
            </div>
            <div className="row">
              <button className="small" disabled={busy !== null || d.insurance_status} onClick={() => void setDoc('insurance', true)}>Approve</button>
              <button className="small secondary" disabled={busy !== null || !d.insurance_status} onClick={() => void setDoc('insurance', false)}>Mark not approved</button>
            </div>
          </div>
          <div className={`doc ${d.payout_status ? 'approved' : ''}`}>
            <div className="row between"><b>Payouts</b><Approved approved={d.payout_status} yes="Ready" no="Not set up" /></div>
            <p className="small muted" style={{ margin: 0 }}>Set by Stripe when the driver finishes payout onboarding. It can't be changed here.</p>
          </div>
        </div>
      </div>

      <h2 style={{ marginTop: 8 }}>Hauls</h2>
      {trips === null ? <div className="notice warn">Haul history needs the database update in supabase/migrations/20261221120000_admin_trip_history.sql.</div> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Code</th><th>Item</th><th>Route</th><th>Status</th><th>Payout</th><th>When</th></tr></thead>
            <tbody>
              {trips.map((t) => (
                <tr key={t.trip_id} className="click" onClick={() => nav(`/hauls/${t.trip_id}`)}>
                  <td className="mono"><b>{t.code ?? '—'}</b></td>
                  <td>{t.cargo || '—'}</td>
                  <td className="small">{routeLabel(t)}</td>
                  <td><TripBadge status={t.status} /></td>
                  <td>{money(t.payout)}</td>
                  <td className="small muted">{when(t.requested_at)}</td>
                </tr>
              ))}
              {trips.length === 0 ? <tr><td colSpan={6} className="muted">No hauls yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
