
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
          {/* The APK links always open the newest GitHub Release, so every
              release must carry both Laster-Customer.apk and Laster-Driver.apk. */}
          <div className="download-options">
            <span className="download-link coming-soon">
              Google Play — Coming Soon
            </span>
            <a
              className="download-link"
              href="https://github.com/YAR0277/Laster/releases/latest/download/Laster-Customer.apk"
              style={{ textDecoration: 'none' }}
            >
              Download APK
            </a>
            <span className="download-link coming-soon">
              App Store — Coming Soon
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
            Have a pickup truck or van? Join the Laster driver network
            and accept delivery requests.
          </p>
          <div className="download-options">
            <span className="download-link coming-soon">
              Google Play — Coming Soon
            </span>
            <a
              className="download-link"
              href="https://github.com/YAR0277/Laster/releases/latest/download/Laster-Driver.apk"
              style={{ textDecoration: 'none' }}
            >
              Download APK
            </a>
            <span className="download-link coming-soon">
              App Store — Coming Soon
            </span>
          </div>
        </article>
      </section>
    </main>
  )
}

export default DownloadPage
