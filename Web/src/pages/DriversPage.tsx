import 'leaflet/dist/leaflet.css'
import { useEffect, useState } from 'react'
import { CircleMarker, MapContainer, TileLayer } from 'react-leaflet'

type DriverLocation = {
  latitude: number
  longitude: number
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

function DriversPage() {
  const [locations, setLocations] = useState<DriverLocation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    const loadLocations = async () => {
      if (!supabaseUrl || !supabaseKey) {
        if (active) {
          setError('Location service configuration is missing.')
          setLoading(false)
        }
        return
      }

      try {
        // Database function get_online_drivers(): approximate positions only.
        const response = await fetch(
          `${supabaseUrl}/rest/v1/rpc/get_online_drivers`,
          {
            method: 'POST',
            headers: {
              apikey: supabaseKey,
              'Content-Type': 'application/json',
            },
            body: '{}',
          },
        )

        if (!response.ok) {
          throw new Error(`Location service returned ${response.status}.`)
        }

        const result: DriverLocation[] = await response.json()

        if (active) {
          setLocations(Array.isArray(result) ? result : [])
          setError(null)
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not retrieve driver locations.',
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadLocations()

    const interval = window.setInterval(loadLocations, 30_000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

  return (
    <main className="drivers-page">
      <section className="drivers-heading">
        <span className="eyebrow">LASTER DRIVER NETWORK</span>
        <p>
          See where drivers are online and available.
        </p>
      </section>

      <section className="map-section">
        <div className="map-heading">
          <div>
            <h2>Online Drivers</h2>
            <p>United States</p>
          </div>

          <span className="driver-status">
            <span className="status-dot" />
            {loading
              ? 'Loading locations'
              : error
                ? 'Location service unavailable'
                : `${locations.length} drivers online`}
          </span>
        </div>

        <div className="map-container">
          <MapContainer
            center={[39.5, -98.35]}
            zoom={4}
            minZoom={3}
            maxZoom={10}
            scrollWheelZoom={true}
            className="drivers-map"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {locations.map((location, index) => (
              <CircleMarker
                key={`${location.latitude}-${location.longitude}-${index}`}
                center={[location.latitude, location.longitude]}
                radius={6}
                pathOptions={{
                  color: '#ffffff',
                  weight: 2,
                  fillColor: '#8B5CF6',
                  fillOpacity: 0.9,
                }}
              />
            ))}
          </MapContainer>
        </div>

        <p className="map-disclaimer">
          Locations are approximate and displayed anonymously to
          protect driver privacy. Drivers are shown when their
          location has been updated within the last five minutes.
        </p>

        {error && (
          <p role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  )
}

export default DriversPage
