import { useState } from 'react'
import { useAsync } from '../lib/useAsync'
import { getPricing, savePricing, type ItemSize, type Pricing } from '../lib/data'
import { money } from '../lib/format'
import { ErrorNotice, Loading, Msg, type Message } from '../ui'

const SIZES: { key: ItemSize; label: string }[] = [
  { key: 'small', label: 'Small' },
  { key: 'medium', label: 'Medium' },
  { key: 'large', label: 'Large' },
  { key: 'xl', label: 'Extra large' },
]

const dollars = (cents: number) => String(Number(cents) / 100)
const toCents = (value: string) => Math.max(0, Math.round(parseFloat(value || '0') * 100))

export default function Settings() {
  const [saved, error, reload] = useAsync(getPricing, [])
  const [draft, setDraft] = useState<Pricing | null>(null)
  const [msg, setMsg] = useState<Message>(null)
  const [busy, setBusy] = useState(false)

  if (error) return <div className="grid"><h1>Settings</h1><ErrorNotice error={error} /></div>
  if (!saved) return <Loading />

  const f = draft ?? saved
  const set = (patch: Partial<Pricing>) => setDraft({ ...f, ...patch })
  const changed = JSON.stringify(f) !== JSON.stringify(saved)
  const isTest = saved.fare_model === 'TestFare'
  const fee = 100 - Number(f.driver_payout_percent)

  const save = async (next: Pricing, ok: string) => {
    setBusy(true)
    setMsg(null)
    try {
      await savePricing(next)
      setDraft(null)
      setMsg({ ok: true, text: ok })
      reload()
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    }
    setBusy(false)
  }

  // The switch saves at once; it keeps any unsaved price edits out of it.
  const switchModel = (test: boolean) => {
    const next: Pricing = { ...saved, fare_model: test ? 'TestFare' : 'ProductionFare' }
    if (test && !window.confirm(`Switch to Test? Every new haul will cost ${money(saved.test_fare_cents / 100)}.`)) return
    void save(next, test ? 'Test fare is on for new hauls.' : 'Production fare is on for new hauls.')
  }

  // Example: 10 miles, large item, no stairs.
  const ex10 = Math.max(f.base_fare_cents + f.per_mile_cents * 10, f.minimum_fare_cents)
  const exLarge = ex10 + (f.size_surcharge_cents.large ?? 0)
  const exFee = Math.round((ex10 * fee) / 100)

  return (
    <div className="grid" style={{ maxWidth: 980 }}>
      <h1>Settings</h1>
      <Msg msg={msg} />

      <div className="card row between" style={{ borderLeft: `4px solid ${isTest ? 'var(--warn)' : 'var(--ok)'}` }}>
        <div>
          <h2 style={{ marginBottom: 4 }}>Fare model</h2>
          <span className="small muted">
            {isTest
              ? `Test: every new haul costs ${money(saved.test_fare_cents / 100)}, for testing with real cards.`
              : 'Production: new hauls are priced with the settings below.'}
            {' '}It doesn't switch Stripe between test and live mode.
          </span>
        </div>
        <div className="tabs" role="radiogroup" aria-label="Fare model">
          <button role="radio" aria-checked={!isTest} className={!isTest ? 'on' : ''} disabled={busy} onClick={() => { if (isTest) switchModel(false) }}>Production</button>
          <button role="radio" aria-checked={isTest} className={isTest ? 'on' : ''} disabled={busy} onClick={() => { if (!isTest) switchModel(true) }}>Test</button>
        </div>
      </div>

      <div className="grid g2">
        <div className="card stack" style={{ gap: 12 }}>
          <h2>Production pricing (dollars)</h2>
          <label>Laster fee (% of haul price)
            <input type="number" step="0.5" min={0} max={100} value={String(fee)}
              onChange={(e) => set({ driver_payout_percent: 100 - Math.min(100, Math.max(0, parseFloat(e.target.value || '0'))) })} />
          </label>
          <label>Base fare<input type="number" step="0.5" min={0} value={dollars(f.base_fare_cents)} onChange={(e) => set({ base_fare_cents: toCents(e.target.value) })} /></label>
          <label>Per mile<input type="number" step="0.05" min={0} value={dollars(f.per_mile_cents)} onChange={(e) => set({ per_mile_cents: toCents(e.target.value) })} /></label>
          <label>Minimum fare<input type="number" step="1" min={0} value={dollars(f.minimum_fare_cents)} onChange={(e) => set({ minimum_fare_cents: toCents(e.target.value) })} /></label>
          <div className="notice">
            Example, 10 miles: customer pays <b>{money(ex10 / 100)}</b>, driver gets <b>{money((ex10 - exFee) / 100)}</b>, Laster keeps <b>{money(exFee / 100)}</b> before Stripe's fee (about {money((ex10 * 0.029 + 30) / 100)}).
          </div>
        </div>

        <div className="card stack" style={{ gap: 12 }}>
          <h2>Size and stairs (dollars)</h2>
          <div className="notice warn">Not charged yet: these apply once the Rent or Haul screen asks for item size and stairs. With them, the 10-mile example with a large item would be {money(exLarge / 100)}.</div>
          {SIZES.map((s) => (
            <label key={s.key}>{s.label} item
              <input type="number" step="1" min={0} value={dollars(f.size_surcharge_cents[s.key] ?? 0)}
                onChange={(e) => set({ size_surcharge_cents: { ...f.size_surcharge_cents, [s.key]: toCents(e.target.value) } })} />
            </label>
          ))}
          <label>Stairs (per side)<input type="number" step="1" min={0} value={dollars(f.stairs_surcharge_cents)} onChange={(e) => set({ stairs_surcharge_cents: toCents(e.target.value) })} /></label>
          <h2 style={{ marginTop: 6 }}>Test pricing</h2>
          <label>Test fare (every haul)<input type="number" step="0.5" min={0.5} value={dollars(f.test_fare_cents)} onChange={(e) => set({ test_fare_cents: Math.max(50, toCents(e.target.value)) })} /></label>
        </div>
      </div>

      <div className="row">
        <button onClick={() => void save({ ...f, fare_model: saved.fare_model }, 'Pricing saved. New prices apply to new hauls only.')} disabled={busy || !changed}>
          {busy ? 'Saving…' : 'Save pricing'}
        </button>
        {changed ? <button className="secondary" onClick={() => setDraft(null)} disabled={busy}>Discard changes</button> : null}
      </div>
    </div>
  )
}
