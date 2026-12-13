import { useState } from 'react'
import { signInWithGoogle } from '../lib/cloud'
import { GoogleG } from './CloudSection'

/** First screen for someone who isn't signed in: sign in with Google, use email, or just try it. */
export function Welcome({ onEmail, onSkip }: { onEmail: () => void; onSkip: () => void }) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const google = async () => {
    setBusy(true)
    setMsg('')
    try { await signInWithGoogle() } catch (e) { setMsg((e as Error).message); setBusy(false) }
  }
  return (
    <div className="modal-back">
      <div className="modal paper welcome">
        <span className="tape tape-pink" />
        <div className="welcome-mark">✿</div>
        <h2>welcome to Cozy Journal</h2>
        <p>A paper-style planner with daily pages, templates, stickers and your Google Calendar.</p>
        <p className="tiny">Sign in so your journal is private to you and the same on your iPad and phone.</p>
        <div className="welcome-actions">
          <button className="btn google-btn" disabled={busy} onClick={google}><GoogleG /> {busy ? 'opening Google…' : 'continue with Google'}</button>
          <button className="btn ghost" onClick={onEmail}>use email instead</button>
          <button className="plain" onClick={onSkip}>just try it on this device</button>
        </div>
        {msg && <p className="error">{msg}</p>}
      </div>
    </div>
  )
}
