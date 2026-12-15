import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type AppLog = {
  id: number
  timestamp: string
  app_version: string
  app: 'Customer' | 'Driver'
  level: 'info' | 'warning' | 'error'
  function: string
  message: string | null
}

function formatTimestamp(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

function Logs() {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [logs, setLogs] = useState<AppLog[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  function handleClear() {
    setLogs([])
  }

  async function handleDelete() {
    if (deleting) return

    const confirmed = window.confirm(
      'Are you sure you want to permanently delete ALL production log entries? This cannot be undone.',
    )

    if (!confirmed) return

    setDeleting(true)
    setError('')

    const { error } = await supabase
      .from('app_logs')
      .delete()
      .not('id', 'is', null)

    if (error) {
      setError(`Could not delete logs: ${error.message}`)
    } else {
      setLogs([])
    }

    setDeleting(false)
  }

  async function loadLogs() {
    setLoading(true)
    setError('')

    const [settingsResult, logsResult] = await Promise.all([
      supabase
        .from('app_logging_settings')
        .select('enabled')
        .eq('id', true)
        .single(),
      supabase
        .from('app_logs')
        .select('id, timestamp, app_version, app, level, function, message')
        .order('timestamp', { ascending: false })
        .order('id', { ascending: false })
        .limit(1000),
    ])

    if (settingsResult.error) {
      setError(`Could not load logging setting: ${settingsResult.error.message}`)
    } else {
      setEnabled(settingsResult.data.enabled)
    }

    if (logsResult.error) {
      setError((current) =>
        current
          ? `${current} | Could not load logs: ${logsResult.error.message}`
          : `Could not load logs: ${logsResult.error.message}`,
      )
    } else {
      setLogs((logsResult.data ?? []) as AppLog[])
    }

    setLoading(false)
  }

  async function handleToggle() {
    if (enabled === null || saving) return

    const nextEnabled = !enabled
    setSaving(true)
    setError('')

    const { error } = await supabase
      .from('app_logging_settings')
      .update({ enabled: nextEnabled })
      .eq('id', true)

    if (error) {
      setError(`Could not update logging setting: ${error.message}`)
    } else {
      setEnabled(nextEnabled)
    }

    setSaving(false)
  }

  useEffect(() => {
    void loadLogs()
  }, [])

  return (
    <>
      <section className="welcome">
        <p className="eyebrow">SYSTEM MONITORING</p>
        <h1>Production Logs</h1>
        <p>Control and review production events from Customer and Driver.</p>
      </section>

      <section className="logs-workspace">
        <div className="logs-panel">
          <div className="logs-panel-heading">
            <div>
              <h2>Logging control</h2>
              <span>
                {enabled === null
                  ? 'Loading setting...'
                  : enabled
                    ? 'Production logging is enabled'
                    : 'Production logging is disabled'}
              </span>
            </div>

            <button
              className={`logging-toggle ${enabled ? 'logging-enabled' : ''}`}
              onClick={() => void handleToggle()}
              disabled={enabled === null || saving}
              type="button"
            >
              {saving
                ? 'Saving...'
                : enabled
                  ? 'Disable logging'
                  : 'Enable logging'}
            </button>
          </div>

          <div className="logs-panel-heading logs-history-heading">
            <div>
              <h2>Recent events</h2>
              <span>{logs.length} of 1,000 most recent entries</span>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="refresh-button"
                onClick={handleClear}
                disabled={loading || logs.length === 0}
                type="button"
              >
                Clear
              </button>

              <button
                className="refresh-button"
                onClick={() => void loadLogs()}
                disabled={loading || deleting}
                type="button"
              >
                {loading ? 'Loading...' : 'Refresh'}
              </button>
              
              <button
                className="refresh-button"
                onClick={() => void handleDelete()}
                disabled={loading || deleting || logs.length === 0}
                type="button"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>

          {error && <div className="logs-error">{error}</div>}

          {loading ? (
            <p className="empty-state">Loading production logs...</p>
          ) : logs.length === 0 ? (
            <p className="empty-state">No log entries found.</p>
          ) : (
            <div className="logs-table-wrapper">
              <table className="logs-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>App version</th>
                    <th>App</th>
                    <th>Level</th>
                    <th>Function</th>
                    <th>Message</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td>{formatTimestamp(log.timestamp)}</td>
                      <td>{log.app_version}</td>
                      <td>{log.app}</td>
                      <td>
                        <span className={`log-level log-level-${log.level}`}>
                          {log.level}
                        </span>
                      </td>
                      <td>{log.function}</td>
                      <td>{log.message ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  )
}

export default Logs