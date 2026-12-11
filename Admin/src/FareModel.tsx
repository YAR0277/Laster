import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type FareModelType = 'ProductionFare' | 'TestFare'

function FareModel() {
  const [fareModel, setFareModel] = useState<FareModelType | ''>('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    async function loadFareModel() {
      const { data, error } = await supabase
        .from('fare_settings')
        .select('fare_model')
        .eq('id', true)
        .single()

      if (error) {
        setMessage(`Could not load Fare Model: ${error.message}`)
      } else if (
        data.fare_model === 'ProductionFare' ||
        data.fare_model === 'TestFare'
      ) {
        setFareModel(data.fare_model)
      } else {
        setMessage('The saved Fare Model is invalid.')
      }

      setLoading(false)
    }

    void loadFareModel()
  }, [])

  async function handleSave() {
    if (!fareModel || saving) return

    setSaving(true)
    setMessage('')

    const { error } = await supabase
      .from('fare_settings')
      .update({ fare_model: fareModel })
      .eq('id', true)

    if (error) {
      setMessage(`Could not save Fare Model: ${error.message}`)
    } else {
      setMessage(
        `Fare Model saved: ${
          fareModel === 'TestFare' ? 'Test Fare ($0.50)' : 'Production Fare'
        }.`,
      )
    }

    setSaving(false)
  }
  return (
    <>
      <section className="welcome">
        <p className="eyebrow">ADMINISTRATION</p>
        <h1>Fare Model</h1>
        <p>Choose the fare calculation used for new trip requests.</p>
      </section>

      <section className="fare-workspace">
        <div style={{ maxWidth: '420px' }}>
          <h3>Active Fare Model</h3>

          {loading ? (
            <p>Loading Fare Model...</p>
          ) : (
            <>
              <div className="fare-controls">
                <select
                  className="driver-search"
                  style={{
                    width: '100%',
                    maxWidth: '320px',
                    margin: 0,
                    boxSizing: 'border-box',
                  }}
                  value={fareModel}
                  onChange={(event) =>
                    setFareModel(event.target.value as FareModelType)
                  }
                  disabled={saving}
                >
                  <option value="ProductionFare">Production Fare</option>
                  <option value="TestFare">Test Fare ($0.50)</option>
                </select>

                <button
                  className="secondary-button"
                  onClick={() => void handleSave()}
                  disabled={saving || !fareModel}
                >
                  {saving ? 'Saving...' : 'Save Fare Model'}
                </button>
              </div>
            </>
          )}

          {message && (
            <div className="fare-message">
              {message}
            </div>
          )}

          <p className="status-note">
            Production Fare uses the standard Laster fare calculation.
            Test Fare charges $0.50 per trip. This setting does not change
            Stripe Transaction Mode.
          </p>
        </div>
      </section>
    </>
  )
}

export default FareModel
