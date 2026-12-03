import { useState, type FormEvent } from 'react'

const SUPPORT_EMAIL = 'support@laster.example'
const SUPPORT_PHONE = '(202) 555-0147'

function ContactPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [topic, setTopic] = useState('Customer support')
  const [message, setMessage] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const subject = `Laster website inquiry: ${topic}`
    const body = [
      `Name: ${name}`,
      `Reply email: ${email}`,
      `Topic: ${topic}`,
      '',
      message,
    ].join('\n')

    window.location.href =
      `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }

  return (
    <main className="contact-page">
      <section className="contact-heading">
        <span className="eyebrow">WE'RE HERE TO HELP</span>
        <h1>Contact Laster</h1>
        <p>
          Have a question about a delivery, driving with Laster, or working
          with us? Send us a message and we'll be glad to hear from you.
        </p>
      </section>

      <section className="contact-layout">
        <aside className="contact-info">
          <h2>Get in touch</h2>
          <p>
            Choose the contact method that works best for you. Our contact
            details are placeholders while we set up Laster support.
          </p>

          <p className="response-expectation">
            We typically respond within one business day.
          </p>

          <div className="contact-detail">
            <span className="contact-detail-label">Email</span>
            <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
          </div>

          <div className="contact-detail">
            <span className="contact-detail-label">Telephone</span>
            <a href="tel:+12025550147">{SUPPORT_PHONE}</a>
          </div>
        </aside>

        <form className="contact-form" onSubmit={handleSubmit}>
          <h2>Send us a message</h2>

          <label htmlFor="contact-name">Your name</label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Enter your name"
            required
          />

          <label htmlFor="contact-email">Email address</label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />

          <label htmlFor="contact-topic">How can we help?</label>
          <select
            id="contact-topic"
            name="topic"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
          >
            <option>Customer support</option>
            <option>Driver support</option>
            <option>Business inquiries</option>
            <option>General questions</option>
          </select>

          <label htmlFor="contact-message">Message</label>
          <textarea
            id="contact-message"
            name="message"
            rows={6}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Tell us how we can help..."
            required
          />

          <button className="primary-button contact-submit" type="submit">
            Open email to send
          </button>
          <p className="contact-form-note">
            Your email application will open with your message ready to send.
          </p>
        </form>
      </section>
    </main>
  )
}

export default ContactPage
