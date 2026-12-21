import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { getDrivers } from './lib/data'
import { Loading } from './ui'
import Overview from './pages/Overview'
import Hauls from './pages/Hauls'
import HaulDetail from './pages/HaulDetail'
import Drivers from './pages/Drivers'
import DriverDetail from './pages/DriverDetail'
import Payouts from './pages/Payouts'
import Logs from './pages/Logs'
import Settings from './pages/Settings'

type AdminCheck = { userId: string; allowed: boolean; error?: string }

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [check, setCheck] = useState<AdminCheck | null>(null)
  const [pending, setPending] = useState(0)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  // Admin membership is verified on the server.
  useEffect(() => {
    if (!session) return
    let live = true
    const userId = session.user.id
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (!live) return
      setCheck({ userId, allowed: data === true, error: error?.message })
    })
    return () => { live = false }
  }, [session])

  const allowed = !!session && check?.userId === session.user.id && check.allowed

  // Badge on the Drivers link: drivers not yet approved.
  useEffect(() => {
    if (!allowed) return
    const load = () => getDrivers().then((d) => setPending(d.filter((x) => !x.account_status).length), () => {})
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [allowed])

  if (session === undefined) return <Loading />
  if (!session) return <Login />
  if (check?.userId !== session.user.id) return <Loading text="Verifying administrator access…" />
  if (!check.allowed) {
    return (
      <div className="login card">
        <h1>Not an admin</h1>
        <p className="muted">
          {check.error ? `Administrator check failed: ${check.error}` : `${session.user.email} doesn't have admin access.`}
        </p>
        <button className="secondary" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    )
  }

  return (
    <div className="shell">
      <nav className="side">
        <div className="logo"><img src="/laster-icon.png" alt="" />Laster <span>Admin</span></div>
        <NavLink to="/" end>Overview</NavLink>
        <NavLink to="/hauls">Hauls</NavLink>
        <NavLink to="/drivers">Drivers {pending ? <span className="count">{pending}</span> : null}</NavLink>
        <NavLink to="/payouts">Payouts</NavLink>
        <NavLink to="/logs">Logs</NavLink>
        <NavLink to="/settings">Settings</NavLink>
        <div className="grow" />
        <span className="small" style={{ padding: '0 12px', color: '#9ca3af' }}>{session.user.email}</span>
        <a href="#" onClick={(e) => { e.preventDefault(); void supabase.auth.signOut() }}>Sign out</a>
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/hauls" element={<Hauls />} />
          <Route path="/hauls/:id" element={<HaulDetail />} />
          <Route path="/drivers" element={<Drivers />} />
          <Route path="/drivers/:id" element={<DriverDetail />} />
          <Route path="/payouts" element={<Payouts />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setError(error.message)
    setBusy(false)
  }

  return (
    <form className="login card" onSubmit={submit}>
      <div className="brandline"><img src="/laster-icon.png" alt="" />Laster <span>Admin</span></div>
      <p className="muted" style={{ margin: 0 }}>Sign in to the administration portal.</p>
      <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="username" autoFocus required /></label>
      <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" required /></label>
      {error ? <div className="notice bad">{error}</div> : null}
      <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <p className="small muted" style={{ margin: 0 }}>Authorized administrators only.</p>
    </form>
  )
}
