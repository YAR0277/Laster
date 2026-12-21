import { useAsync } from '../lib/useAsync'
import { useMemo, useState } from 'react'
import { deleteAllLogs, getLogs, setLogging } from '../lib/data'
import { ErrorNotice, Loading, Msg, type Message } from '../ui'

const LEVEL_TONE = { info: '', warning: 'warn', error: 'bad' } as const

export default function Logs() {
  const [data, error, reload] = useAsync(getLogs, [])
  const [msg, setMsg] = useState<Message>(null)
  const [busy, setBusy] = useState(false)
  const [app, setApp] = useState('')
  const [level, setLevel] = useState('')
  const [q, setQ] = useState('')
  const [hidden, setHidden] = useState(false)

  const rows = useMemo(() => {
    if (hidden) return []
    const term = q.trim().toLowerCase()
    return (data?.logs ?? []).filter((l) =>
      (!app || l.app === app) && (!level || l.level === level) &&
      (!term || [l.function, l.message, l.app_version].some((v) => v?.toLowerCase().includes(term))))
  }, [data, app, level, q, hidden])

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true)
    setMsg(null)
    try { await fn(); setMsg({ ok: true, text: ok }); setHidden(false); reload() }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) }) }
    setBusy(false)
  }

  const toggle = () => data && run(() => setLogging(!data.enabled), `Logging ${data.enabled ? 'disabled' : 'enabled'}.`)
  const remove = () => {
    if (!window.confirm('Permanently delete ALL log entries? This cannot be undone.')) return
    void run(deleteAllLogs, 'All log entries deleted.')
  }

  return (
    <div className="grid">
      <h1>Logs</h1>
      <ErrorNotice error={error} />
      <Msg msg={msg} />
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <div className="card row between">
            <div>
              <h2 style={{ marginBottom: 4 }}>Logging from the Customer and Driver apps</h2>
              <span className={`badge ${data.enabled ? 'ok' : 'grey'}`}>{data.enabled ? 'On' : 'Off'}</span>
              <span className="small muted" style={{ marginLeft: 8 }}>When on, the apps record events here.</span>
            </div>
            <button className={data.enabled ? 'secondary' : ''} disabled={busy} onClick={() => void toggle()}>
              {data.enabled ? 'Turn logging off' : 'Turn logging on'}
            </button>
          </div>

          <div className="toolbar">
            <div className="filters">
              <select value={app} onChange={(e) => setApp(e.target.value)}>
                <option value="">Both apps</option><option value="Customer">Customer</option><option value="Driver">Driver</option>
              </select>
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="">All levels</option><option value="info">Info</option><option value="warning">Warning</option><option value="error">Error</option>
              </select>
              <input style={{ minWidth: 220 }} placeholder="Search function or message" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="row">
              <button className="secondary" onClick={() => setHidden(true)} disabled={rows.length === 0} title="Hide from this view; nothing is deleted">Clear view</button>
              <button className="secondary" onClick={() => { setHidden(false); reload() }} disabled={busy}>Refresh</button>
              <button className="danger" onClick={remove} disabled={busy || data.logs.length === 0}>Delete all</button>
            </div>
          </div>

          <p className="small muted" style={{ margin: 0 }}>{rows.length} shown · newest 1,000 entries loaded</p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Time</th><th>App</th><th>Version</th><th>Level</th><th>Function</th><th>Message</th></tr></thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id}>
                    <td className="small" style={{ whiteSpace: 'nowrap' }}>{new Date(l.timestamp).toLocaleString()}</td>
                    <td>{l.app}</td>
                    <td className="small">{l.app_version}</td>
                    <td><span className={`badge ${LEVEL_TONE[l.level]}`}>{l.level}</span></td>
                    <td className="mono">{l.function}</td>
                    <td className="small">{l.message ?? '—'}</td>
                  </tr>
                ))}
                {rows.length === 0 ? <tr><td colSpan={6} className="muted">No log entries.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  )
}
