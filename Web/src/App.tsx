
import 'leaflet/dist/leaflet.css'
import { useState } from 'react'
import { MapContainer, TileLayer } from 'react-leaflet'
import './App.css'

type Page = 'home' | 'download' | 'drivers'

const deliveryCategories = [
  {
    title: 'Furniture & Home',
    items: 'Couches, chairs, tables, beds, mattresses, bookcases, cabinets, vanities',
    icon: '🛋️',
  },
  {
    title: 'Appliances',
    items: 'Refrigerators, freezers, washers, dryers, dishwashers',
    icon: '🏠',
  },
  {
    title: 'Outdoor & Garden',
    items: 'Grills, lawn mowers, garden tools, saplings, shrubs, mulch, soil, stone',
    icon: '🌳',
  },
  {
    title: 'Building Materials',
    items: 'Lumber, drywall, doors, windows, fencing, pavers',
    icon: '🪵',
  },
  {
    title: 'Equipment & Machinery',
    items: 'Generators, snow blowers, pressure washers, shop equipment',
    icon: '⚙️',
  },
  {
    title: 'Recreation & Fitness',
    items: 'Kayaks, canoes, bicycles, motorcycles, exercise equipment',
    icon: '🚲',
  },
  {
    title: 'Specialty Items',
    items: 'Pianos, hot tubs, safes, large aquariums',
    icon: '🎹',
  },
  {
    title: 'Business & Commercial',
    items: 'Restaurant equipment, office furniture, commercial fixtures',
    icon: '🏢',
  },
]

function Header({
  page,
  onNavigate,
}: {
  page: Page
  onNavigate: (page: Page) => void
}) {
  return (
    <header className="site-header">
      <button
        className="brand"
        onClick={() => onNavigate('home')}
        aria-label="Laster home"
      >
        <img src="/laster-icon.png" alt="" className="brand-icon" />
        <span>Laster</span>
      </button>

      <nav className="main-nav" aria-label="Main navigation">
        <button
          className={page === 'home' ? 'nav-link active' : 'nav-link'}
          onClick={() => onNavigate('home')}
        >
          Home
        </button>
        <button
          className={page === 'download' ? 'nav-link active' : 'nav-link'}
          onClick={() => onNavigate('download')}
        >
          Download App
        </button>        
        <button
          className={page === 'drivers' ? 'nav-link active' : 'nav-link'}
          onClick={() => onNavigate('drivers')}
        >
          Online Drivers
        </button>
      </nav>
    </header>
  )
}

function HomePage() {
  return (
    <>
      <main>
        <section className="hero-section">
          <div className="hero-content">
            <span className="eyebrow">TRANSPORTING CARGO WITH LOCAL PICKUP TRUCK DRIVERS.</span>
            <h1 className="hero-headline">
              <span>Large Items.</span>
              <span>Local Drivers.</span>
              <span>Easy Delivery.</span>
            </h1>
            <p>
              Need something large picked up and delivered? Laster connects
              you with local drivers and their pickup trucks to move the
              things that don't fit in an ordinary car.
            </p>
          </div>

          <img
            className="delivery-photo-top"
            src="/laster-delivery-image-top.jpg"
            alt="Laster pickup truck and driver"
          />
        </section>

        <section className="intro-section">
          <span className="eyebrow">WHAT CAN WE MOVE?</span>
          <p>
            From a single piece of furniture to equipment for your home
            or business, Laster helps you find local transportation for
            the items you need moved.
          </p>
        </section>

        <section className="categories-section">
          <div className="category-grid">
            {deliveryCategories.map((category) => (
              <article className="category-card" key={category.title}>
                <span className="category-icon" aria-hidden="true">
                  {category.icon}
                </span>
                <h3>{category.title}</h3>
                <p>{category.items}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="recipient-section">
          <img
            className="delivery-photo-bottom"
            src="/laster-delivery-image-bottom.jpg"
            alt="Customer receiving a delivery"
          />
          <div className="recipient-content">
            <span className="eyebrow">DELIVERY MADE EASIER</span>
            <h2>From pickup to your doorstep.</h2>
            <p>
              Find a local driver for your large-item delivery.
              No need to borrow a truck or figure out how to move
              bulky purchases yourself.
            </p>
          </div>
        </section>

        <section className="how-section">
          <span className="eyebrow">HOW LASTER WORKS</span>
          <h2>A simpler way to move big items.</h2>
          <div className="steps-grid">
            <article className="step-card">
              <span className="step-number">01</span>
              <h3>Find a driver</h3>
              <p>See local drivers available in your area.</p>
            </article>
            <article className="step-card">
              <span className="step-number">02</span>
              <h3>Arrange your delivery</h3>
              <p>Provide the pickup, destination, and item details.</p>
            </article>
            <article className="step-card">
              <span className="step-number">03</span>
              <h3>Get it delivered</h3>
              <p>Your driver handles the trip to its destination.</p>
            </article>
          </div>
        </section>
      </main>
    </>
  )
}

function DownloadPage() {
  return (
    <main className="download-page">
      <section className="download-heading">
        <span className="eyebrow">GET STARTED WITH LASTER</span>
        <h1>Download the Laster Apps</h1>
        <p>
          Whether you're looking for a delivery or ready to become
          a Laster driver, there's an app for you.
        </p>
      </section>

      <section className="download-grid">
        <article className="download-card">
          <img
            src="/laster-icon.png"
            alt="Laster app icon"
            className="download-app-icon"
          />
          <h2>Laster</h2>
          <p>
            Need something large picked up and delivered?
            Find a local pickup truck and driver.
          </p>
          <div className="download-options">
            <span className="download-link coming-soon">
              Google Play — Coming Soon
            </span>
            <span className="download-link coming-soon">
              Direct APK — Coming Soon
            </span>
          </div>
        </article>

        <article className="download-card">
          <img
            src="/laster-driver-icon.jpeg"
            alt="Laster Driver app icon"
            className="download-app-icon"
          />
          <h2>Laster Driver</h2>
          <p>
            Have a pickup truck? Join the Laster driver network
            and accept delivery requests.
          </p>
          <div className="download-options">
            <span className="download-link coming-soon">
              Google Play — Coming Soon
            </span>
            <span className="download-link coming-soon">
              Direct APK — Coming Soon
            </span>
          </div>
        </article>
      </section>
    </main>
  )
}

function DriversPage() {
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
            Live locations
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
          </MapContainer>
        </div>

        <p className="map-disclaimer">
          Driver locations will appear here when the public location
          service is connected. Locations displayed on this map will
          be approximate to protect driver privacy.
        </p>
      </section>
    </main>
  )
}

function Footer({ onNavigate }: { onNavigate: (page: Page) => void }) {
  return (
    <footer className="site-footer">
      <button className="footer-brand" onClick={() => onNavigate('home')}>
        <img src="/laster-icon.png" alt="" className="brand-icon" />
        Laster
      </button>
      <span>© {new Date().getFullYear()} Laster</span>
    </footer>
  )
}

function App() {
  const [page, setPage] = useState<Page>('home')

  const navigate = (nextPage: Page) => {
    setPage(nextPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="site-shell">
      <Header page={page} onNavigate={navigate} />
      {page === 'home' ? (
        <HomePage />
      ) : page === 'download' ? (
        <DownloadPage />
      ) : (
        <DriversPage />
      )}
      <Footer onNavigate={navigate} />
    </div>
  )
}

export default App
