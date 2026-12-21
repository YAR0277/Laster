import { STATUS_LABEL, stepIndex, statusTone, TRIP_STEPS, type TripStatus } from './lib/format'

export type Message = { ok: boolean; text: string } | null

export function Msg({ msg }: { msg: Message }) {
  if (!msg) return null
  return <div className={`notice ${msg.ok ? 'ok' : 'bad'}`}>{msg.text}</div>
}

export function ErrorNotice({ error }: { error: string | null }) {
  if (!error) return null
  return <div className="notice bad">{error}</div>
}

export function Loading({ text = 'Loading…' }: { text?: string }) {
  return <div className="center">{text}</div>
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
    </div>
  )
}

export function TripBadge({ status }: { status: TripStatus }) {
  return <span className={`badge ${statusTone(status)}`}>{STATUS_LABEL[status] ?? status}</span>
}

export function Approved({ approved, yes = 'Approved', no = 'Not approved' }: { approved: boolean; yes?: string; no?: string }) {
  return <span className={`badge ${approved ? 'ok' : 'warn'}`}>{approved ? yes : no}</span>
}

export function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  const empty = value === null || value === undefined || value === ''
  return (
    <div>
      <span>{label}</span>
      <b>{empty ? '—' : value}</b>
    </div>
  )
}

// Vertical timeline of the haul life cycle: dots joined by a line.
export function Steps({ status, times = {} }: { status: TripStatus; times?: Partial<Record<TripStatus, string>> }) {
  const current = stepIndex(status)
  return (
    <ol className="steps">
      {TRIP_STEPS.map((step, i) => {
        const cls = status === 'Completed' || i < current ? 'done' : i === current ? 'current' : ''
        return (
          <li key={step.status} className={cls}>
            <span className="dot" />
            <span className="label">
              {step.label}
              {times[step.status] ? <span className="when">{times[step.status]}</span> : null}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
