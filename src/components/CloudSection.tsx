import { useEffect, useState } from 'react'
import {
  loadCloudConfig, saveCloudConfig, signIn, signOut, signUp, subscribeCloud, syncNow, type CloudStatus,
} from '../lib/cloud'

/** Settings block for journal sync across devices (Supabase). */
export function CloudSection() {
  const [cfg, setCfg] = useState(loadCloudConfig)
  const [st, setSt] = useState<CloudStatus | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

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
      <h3>journal sync across devices</h3>
      {signedIn ? (
        <>
          <p className="tiny">
            Signed in as <strong>{st!.email}</strong>.{' '}
            {st!.state === 'syncing' ? 'Syncing…' : st!.state === 'error' ? `Sync problem: ${st!.message}` : st!.state === 'offline' ? st!.message
              : st!.lastSynced ? `Last synced ${st!.lastSynced.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : ''}
          </p>
          <div className="row inline">
            <button className="btn ghost" disabled={busy} onClick={() => run(syncNow)}>sync now</button>
            <button className="btn ghost" disabled={busy} onClick={() => run(signOut)}>sign out</button>
          </div>
        </>
      ) : (
        <>
          <p className="tiny">Sign in on each device to keep your journal pages, habits and notes the same everywhere. The first time, tap create account. After that, use sign in.</p>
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
