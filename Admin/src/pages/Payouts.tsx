import { useAsync } from '../lib/useAsync'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getPayouts, getTransfers, getTrips, retryTransfer, type Transfer } from '../lib/data'
import { localDateKey, money, num, shortId, when } from '../lib/format'
import { ErrorNotice, Loading, Msg, Stat, type Message } from '../ui'

type Status = Transfer['transfer_status']
const TONE: Record<string, string> = {
  pending: 'warn', transferred: 'ok', failed: 'bad', reversed: 'grey',
  in_transit: '', paid: 'ok', canceled: 'grey',
}

// A transfer whose processing started less than 5 minutes ago is still being worked on.
function claimActive(value: string | null) {
  if (!value) return false
  const t = new Date(value).getTime()
  return !Number.isFinite(t) || Date.now() - t < 5 * 60 * 1000
}

export default function Payouts() {
  const [tab, setTab] = useState<'transfers' | 'bank'>('transfers')
  return (
    <div className="grid">
      <h1>Payouts</h1>
      <div className="tabs">
        <button className={tab === 'transfers' ? 'on' : ''} onClick={() => setTab('transfers')}>Transfers to drivers</button>
        <button className={tab === 'bank' ? 'on' : ''} onClick={() => setTab('bank')}>Payouts to banks</button>
      </div>
      {tab === 'transfers' ? <Transfers /> : <BankPayouts />}
    </div>
  )
}

function Transfers() {
  const [transfers, error, reload] = useAsync(getTransfers, [])
  // Haul codes for the Haul column.
  const [codes] = useAsync(async () => new Map((await getTrips(2000)).map((t) => [t.trip_id, t.code ?? ''])), [])
  const [status, setStatus] = useState<Status | 'all'>('all')
  const [driver, setDriver] = useState('')
  const [date, setDate] = useState('')
  const [retrying, setRetrying] = useState<string | null>(null)
  const [msg, setMsg] = useState<Message>(null)

  const drivers = useMemo(() => {
    const m = new Map<string, string>()
    for (const t of transfers ?? []) m.set(t.driver_id, t.driver_name || 'Unknown driver')
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [transfers])

  const rows = (transfers ?? []).filter((t) =>
    (status === 'all' || t.transfer_status === status) &&
    (!driver || t.driver_id === driver) &&
    (!date || localDateKey(t.created_at) === date))

  const count = (s: Status) => rows.filter((t) => t.transfer_status === s).length
  const total = rows.filter((t) => t.transfer_status === 'transferred').reduce((s, t) => s + num(t.transfer_amount), 0)

  const retry = async (tripId: string) => {
    setRetrying(tripId)
    setMsg(null)
    try {
      const r = await retryTransfer(tripId)
      setMsg({ ok: true, text: r.alreadyTransferred ? 'This transfer was already completed.' : 'Transfer completed.' })
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    }
    reload()
    setRetrying(null)
  }

  return (
    <>
      <p className="muted" style={{ margin: 0 }}>Money moved from Laster to each driver's Stripe account after a completed haul.</p>
      {transfers ? (
        <div className="grid g4">
          <Stat label="Pending" value={String(count('pending'))} />
          <Stat label="Failed" value={String(count('failed'))} />
          <Stat label="Transferred" value={String(count('transferred'))} />
          <Stat label="Total transferred" value={money(total)} />
        </div>
      ) : null}
      <div className="toolbar">
        <div className="filters">
          <select value={status} onChange={(e) => setStatus(e.target.value as Status | 'all')}>
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="transferred">Transferred</option>
            <option value="reversed">Reversed</option>
          </select>
          <select value={driver} onChange={(e) => setDriver(e.target.value)}>
            <option value="">All drivers</option>
            {drivers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} title="Created on" />
        </div>
        <button className="secondary" onClick={reload}>Refresh</button>
      </div>
      <ErrorNotice error={error} />
      <Msg msg={msg} />
      {!transfers && !error ? <Loading /> : null}
      {transfers ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Status</th><th>Driver</th><th>Haul</th><th>Amount</th><th>Created</th><th>Transferred</th><th>Stripe transfer</th><th></th></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.transfer_id}>
                  <td><span className={`badge ${TONE[t.transfer_status] ?? ''}`}>{t.transfer_status}</span>{t.processing_started_at ? <span className="sub">processing claimed</span> : null}</td>
                  <td><Link to={`/drivers/${t.driver_id}`}><b>{t.driver_name || 'Unknown driver'}</b></Link></td>
                  <td><Link to={`/hauls/${t.trip_id}`} className="code">{codes?.get(t.trip_id) || shortId(t.trip_id)}</Link><span className="sub">{t.trip_status ?? '—'} · payment {t.payment_status ?? '—'}</span></td>
                  <td><b>{money(t.transfer_amount)}</b></td>
                  <td className="small">{when(t.created_at)}</td>
                  <td className="small">{when(t.transferred_at)}</td>
                  <td className="mono">{t.stripe_transfer_id ?? '—'}</td>
                  <td>
                    {t.transfer_status === 'pending' ? (
                      <button className="small secondary" disabled={retrying !== null || claimActive(t.processing_started_at)} onClick={() => void retry(t.trip_id)}>
                        {retrying === t.trip_id ? 'Retrying…' : 'Retry'}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? <tr><td colSpan={8} className="muted">{transfers.length ? 'No transfers match.' : 'No transfers yet.'}</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  )
}

function BankPayouts() {
  const [payouts, error, reload] = useAsync(getPayouts, [])
  return (
    <>
      <div className="row between">
        <p className="muted" style={{ margin: 0 }}>Money moved from a driver's Stripe balance to their bank, with Stripe's fee.</p>
        <button className="secondary" onClick={reload}>Refresh</button>
      </div>
      <ErrorNotice error={error} />
      {!payouts && !error ? <Loading /> : null}
      {payouts ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Status</th><th>Driver</th><th>Type</th><th>Amount</th><th>Fee</th><th>Net</th><th>Created</th><th>Paid</th><th>Stripe payout</th></tr></thead>
            <tbody>
              {payouts.map((p) => (
                <tr key={p.payout_id}>
                  <td><span className={`badge ${TONE[p.payout_status] ?? ''}`}>{p.payout_status.replace('_', ' ')}</span></td>
                  <td><Link to={`/drivers/${p.driver_id}`}><b>{p.driver_name || 'Unknown driver'}</b></Link></td>
                  <td>{p.payout_type}</td>
                  <td>{money(p.payout_amount)}</td>
                  <td>{money(p.fees)}</td>
                  <td><b>{money(p.net_payout)}</b></td>
                  <td className="small">{when(p.created_at)}</td>
                  <td className="small">{when(p.paid_at)}</td>
                  <td className="mono">{p.stripe_payout_id ?? '—'}</td>
                </tr>
              ))}
              {payouts.length === 0 ? <tr><td colSpan={9} className="muted">No bank payouts yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  )
}
