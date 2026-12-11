import { useRef, useState } from 'react'
import { exportAll, importAll, type Settings } from '../lib/store'
import { CloudSection } from './CloudSection'

type Props = {
  settings: Settings
  connected: boolean
  onChange: (s: Settings) => void
  onConnect: (clientId: string) => void
  onDisconnect: () => void
  onClose: () => void
}

export function SettingsPanel({ settings, connected, onChange, onConnect, onDisconnect, onClose }: Props) {
  const [clientId, setClientId] = useState(settings.clientId)
  const [habitText, setHabitText] = useState(settings.habits.join('\n'))
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const origin = window.location.origin

  const saveClient = () => onChange({ ...settings, clientId: clientId.trim() })

  const download = async () => {
    const json = await exportAll()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    a.download = `cozy-journal-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }

  const restore = async (f: File) => {
    try {
      const n = await importAll(await f.text())
      setMsg(`Restored ${n} saved items. Reloading…`)
      setTimeout(() => window.location.reload(), 900)
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal paper settings">
        <span className="tape tape-sage" />
        <h2>settings</h2>

        <section>
          <h3>Google Calendar</h3>
          <p className="tiny">
            Paste the OAuth client ID from Google Cloud (see the setup guide in the README).
            This page's address, <code>{origin}</code>, must be listed under "Authorized JavaScript origins".
          </p>
          <div className="row inline">
            <input value={clientId} placeholder="1234…apps.googleusercontent.com" onChange={(e) => setClientId(e.target.value)} onBlur={saveClient} />
          </div>
          <div className="row inline">
            {connected ? (
              <button className="btn ghost" onClick={onDisconnect}>disconnect Google</button>
            ) : (
              <button className="btn" disabled={!clientId.trim()} onClick={() => onConnect(clientId.trim())}>connect Google Calendar</button>
            )}
          </div>
        </section>

        <section>
          <h3>calendar</h3>
          <label className="row check">
            <input type="checkbox" checked={settings.weekStartsOn === 1} onChange={(e) => onChange({ ...settings, weekStartsOn: e.target.checked ? 1 : 0 })} />
            week starts on Monday
          </label>
        </section>

        <section>
          <h3>habits (one per line)</h3>
          <textarea
            rows={5}
            value={habitText}
            onChange={(e) => setHabitText(e.target.value)}
            onBlur={() => onChange({ ...settings, habits: habitText.split('\n').map((h) => h.trim()).filter(Boolean).slice(0, 8) })}
          />
        </section>

        <CloudSection />

        <section>
          <h3>backup</h3>
          <p className="tiny">Journal pages live on this device. Save a backup now and then, and add the app to your Home Screen so Safari keeps your pages.</p>
          <div className="row inline">
            <button className="btn ghost" onClick={download}>download backup</button>
            <button className="btn ghost" onClick={() => fileRef.current?.click()}>restore backup</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
          </div>
          {msg && <p className="tiny">{msg}</p>}
        </section>

        <div className="modal-actions">
          <span className="grow" />
          <button className="btn" onClick={() => { saveClient(); onClose() }}>done</button>
        </div>
      </div>
    </div>
  )
}
