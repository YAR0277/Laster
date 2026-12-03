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

export default DownloadPage
