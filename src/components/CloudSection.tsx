import { useEffect, useState } from 'react'
import {
  loadCloudConfig, saveCloudConfig, signIn, signInWithGoogle, signOut, signUp, subscribeCloud, syncNow, type CloudStatus,
} from '../lib/cloud'

/** Settings block for journal sync across devices (Supabase). */
export function CloudSection() {
  const [cfg, setCfg] = useState(loadCloudConfig)
  const [st, setSt] = useState<CloudStatus | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [clearDevice, setClearDevice] = useState(false)

  useEffect(() => subscribeCloud(setSt), [])

  const saveCfg = () => {
    const cur = loadCloudConfig()
    if (cur.url !== cfg.url.trim() || cur.anonKey !== cfg.anonKey.trim()) saveCloudConfig({ url: cfg.url.trim(), anonKey: cfg.anonKey.trim() })
  }

  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true)
    setMsg('')
    try {
      saveCfg()
      const m = await fn()
      if (m) setMsg(m)
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const signedIn = !!st?.email

  return (
    <section>
      <h3>your account</h3>
      {signedIn ? (
        <>
          <p className="tiny">
            Signed in {st!.provider === 'google' ? 'with Google ' : ''}as <strong>{st!.email}</strong>. Your journal is private to this account.{' '}
            {st!.state === 'syncing' ? 'Syncing…' : st!.state === 'error' ? `Sync problem: ${st!.message}` : st!.state === 'offline' ? st!.message
              : st!.lastSynced ? `Last synced ${st!.lastSynced.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : ''}
          </p>
          <div className="row inline">
            <button className="btn ghost" disabled={busy} onClick={() => run(syncNow)}>sync now</button>
            <button className="btn ghost" disabled={busy} onClick={() => run(() => signOut(clearDevice))}>sign out</button>
          </div>
          <label className="row check tiny-check">
            <input type="checkbox" checked={clearDevice} onChange={(e) => setClearDevice(e.target.checked)} />
            also remove my pages from this device (for a shared iPad; they stay safe in your account)
          </label>
        </>
      ) : (
        <>
          <p className="tiny">Sign in to keep your journal private to you and the same on every device.</p>
          <div className="row inline">
            <button className="btn google-btn" disabled={busy || !cfg.url || !cfg.anonKey} onClick={() => run(signInWithGoogle)}>
              <GoogleG /> continue with Google
            </button>
          </div>
          <p className="tiny or-line">or use an email and password</p>
          <details className="tiny">
            <summary>Supabase connection (already set up)</summary>
            <div className="row">
              project URL
              <input value={cfg.url} placeholder="https://xxxx.supabase.co" onChange={(e) => setCfg({ ...cfg, url: e.target.value })} onBlur={saveCfg} />
            </div>
            <div className="row">
              publishable (anon) key
              <input value={cfg.anonKey} placeholder="sb_publishable_… or eyJ…" onChange={(e) => setCfg({ ...cfg, anonKey: e.target.value })} onBlur={saveCfg} />
            </div>
          </details>
          <form
            onSubmit={(e) => { e.preventDefault(); run(() => signIn(email, password)) }}
          >
            <div className="row two">
              <label>email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
              <label>password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} /></label>
            </div>
            <div className="row inline">
              <button className="btn" type="submit" disabled={busy || !cfg.url || !cfg.anonKey}>sign in</button>
              <button className="btn ghost" type="button" disabled={busy || !cfg.url || !cfg.anonKey || !email || password.length < 6} onClick={() => run(() => signUp(email, password))}>create account</button>
            </div>
          </form>
        </>
      )}
      {msg && <p className="tiny">{msg}</p>}
    </section>
  )
}

/** Google's "G" mark, as Google asks sign-in buttons to show it. */
export function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden className="google-g">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}
