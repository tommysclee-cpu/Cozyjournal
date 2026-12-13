import { useState } from 'react'
import { resolveSwitch } from '../lib/cloud'

/** Shown when a different account signs in on a device that holds someone else's pages. */
export function SwitchAccount({ from, email }: { from: string; email: string | null }) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const pick = async (c: 'merge' | 'fresh') => {
    setBusy(true)
    setMsg('')
    try { await resolveSwitch(c) } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="modal-back">
      <div className="modal paper">
        <span className="tape tape-sage" />
        <h2>whose pages are these?</h2>
        <p>This device has journal pages from <strong>{from}</strong>. You're now signed in as <strong>{email}</strong>.</p>
        <div className="welcome-actions">
          <button className="btn" disabled={busy} onClick={() => pick('fresh')}>start with my own journal</button>
          <p className="tiny">Removes those pages from this device only. They stay safe in {from}'s account.</p>
          <button className="btn ghost" disabled={busy} onClick={() => pick('merge')}>copy these pages into my account</button>
          <p className="tiny">Pick this if both accounts are yours.</p>
        </div>
        {msg && <p className="error">{msg}</p>}
      </div>
    </div>
  )
}
