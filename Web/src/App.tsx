 
import { useState } from 'react'
import './App.css'
import DownloadPage from './pages/DownloadPage'
import DriversPage from './pages/DriversPage'
import ContactPage from './pages/ContactPage'

type Page = 'home' | 'download' | 'drivers' | 'contact'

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
  const [menuOpen, setMenuOpen] = useState(false)

  const handleNavigate = (nextPage: Page) => {
    onNavigate(nextPage)
    setMenuOpen(false)
  }

  return (
    <header className="site-header">
      <button
        className="brand"
        onClick={() => handleNavigate('home')}
        aria-label="Laster home"
      >
        <img src="/laster-icon.png" alt="" className="brand-icon" />
        <span>Laster</span>
      </button>

      <button
        className="menu-toggle"
        type="button"
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={menuOpen}
        aria-controls="main-navigation"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <span />
        <span />
        <span />
      </button>

      <nav
        id="main-navigation"
        className={menuOpen ? 'main-nav open' : 'main-nav'}
        aria-label="Main navigation"
      >
        <button
          className={page === 'home' ? 'nav-link active' : 'nav-link'}
          onClick={() => handleNavigate('home')}
        >
          Home
        </button>
        <button
          className={page === 'download' ? 'nav-link active' : 'nav-link'}
          onClick={() => handleNavigate('download')}
        >
          Download App
        </button>
        <button
          className={page === 'drivers' ? 'nav-link active' : 'nav-link'}
          onClick={() => handleNavigate('drivers')}
        >
          Online Drivers
        </button>
        <button
          className={page === 'contact' ? 'nav-link active' : 'nav-link'}
          onClick={() => handleNavigate('contact')}
        >
          Contact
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
            <h2>From pickup to your door.</h2>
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
              <span className="step-number">1</span>
              <h3>Request a trip</h3>
              <p>Provide the destination and item details.</p>
            </article>
            <article className="step-card">
              <span className="step-number">2</span>
              <h3>Meet your driver</h3>
              <p>Get a notification when the pickup truck arrives.</p>
            </article>
            <article className="step-card">
              <span className="step-number">3</span>
              <h3>Get it delivered</h3>
              <p>Your driver brings your items to their destination.</p>
            </article>
          </div>
        </section>
      </main>
    </>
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
      ) : page === 'drivers' ? (
        <DriversPage />
      ) : (
        <ContactPage />
      )}
      <Footer onNavigate={navigate} />
    </div>
  )
}

export default App
