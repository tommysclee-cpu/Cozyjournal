import { useCallback, useEffect, useMemo, useState } from 'react'
import { DayView } from './components/DayView'
import { EventEditor } from './components/EventEditor'
import { MonthView } from './components/MonthView'
import { WeekView } from './components/WeekView'
import { TemplateGallery } from './components/TemplateGallery'
import { Welcome } from './components/Welcome'
import { SwitchAccount } from './components/SwitchAccount'
import { SettingsPanel } from './components/SettingsPanel'
import { MONTHS, addDays, addMonths, fromKey, monthGrid, startOfMonth, startOfWeek, toKey } from './lib/date'
import { forgetToken, loadGis, loadToken, requestToken, type CalEvent, type EventDraft, type StoredToken } from './lib/google'
import { askPersistentStorage, loadDay, loadDays, loadSettings, saveDay, saveSettings, type DayPage, type Settings, type TemplateId } from './lib/store'
import { useCalendar } from './lib/useCalendar'
import { DEMO } from './lib/demo'
import { startCloud, subscribeCloud, type CloudStatus } from './lib/cloud'

type Editor = { event: CalEvent | null; dateKey: string } | null
type View = 'month' | 'week' | 'pages'

function savedView(): View {
  try {
    const v = localStorage.getItem('cozy.view')
    return v === 'week' || v === 'pages' ? v : 'month'
  } catch { return 'month' }
}

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [token, setToken] = useState<StoredToken | null>(() => loadToken())
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [dayKey, setDayKey] = useState<string | null>(null)
  const [view, setViewState] = useState<View>(savedView)
  const [weekKey, setWeekKey] = useState<string | null>(null) // first day of the shown week
  const setView = (v: View) => {
    setViewState(v)
    try { localStorage.setItem('cozy.view', v) } catch { /* ignore */ }
  }
  const [editor, setEditor] = useState<Editor>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [dayPages, setDayPages] = useState<Record<string, DayPage | undefined>>({})
  const [toast, setToast] = useState('')

  const [cloud, setCloud] = useState<CloudStatus | null>(null)
  const [welcomed, setWelcomed] = useState(() => { try { return !!localStorage.getItem('cozy.welcomed') } catch { return true } })
  const finishWelcome = () => {
    setWelcomed(true)
    try { localStorage.setItem('cozy.welcomed', '1') } catch { /* ignore */ }
  }

  useEffect(() => {
    loadSettings().then(setSettings)
    askPersistentStorage()
    if (!DEMO) startCloud()
    const off = subscribeCloud(setCloud)
    // Pages edited on another device: refresh what is on screen.
    const onRemote = (e: Event) => {
      const keys = (e as CustomEvent<string[]>).detail
      if (keys.includes('settings')) loadSettings().then(setSettings)
      setRemoteTick((n) => n + 1)
    }
    window.addEventListener('cozy:remote-change', onRemote)
    return () => { off(); window.removeEventListener('cozy:remote-change', onRemote) }
  }, [])
  const [remoteTick, setRemoteTick] = useState(0)

  // Load Google's script early so the Connect tap can open its window straight away.
  useEffect(() => {
    loadGis().catch(() => { /* retried when connecting */ })
  }, [])

  // Drop the token when it runs out, so the Reconnect button shows.
  useEffect(() => {
    if (!token) return
    const id = window.setTimeout(() => setToken(null), Math.max(0, token.expiresAt - Date.now()))
    return () => window.clearTimeout(id)
  }, [token])

  const weekStartsOn = settings?.weekStartsOn ?? 0
  const grid = useMemo(() => monthGrid(month, weekStartsOn), [month, weekStartsOn])
  // The week shown: the one picked, else this week (or the shown month's first week, if another month is open).
  const weekStart = useMemo(() => {
    if (weekKey) return startOfWeek(fromKey(weekKey), weekStartsOn)
    const now = new Date()
    const inMonth = now.getMonth() === month.getMonth() && now.getFullYear() === month.getFullYear()
    return startOfWeek(inMonth ? now : month, weekStartsOn)
  }, [weekKey, month, weekStartsOn])
  const showWeek = view === 'week' && !dayKey
  const showPages = view === 'pages' && !dayKey
  const from = showWeek ? weekStart : grid[0]
  const to = showWeek ? addDays(weekStart, 7) : addDays(grid[grid.length - 1], 1)

  const stepWeek = (n: number) => {
    const next = addDays(weekStart, 7 * n)
    setWeekKey(toKey(next))
    setMonth(startOfMonth(addDays(next, 3)))
  }
  const backFromDay = () => {
    if (dayKey && view === 'week') setWeekKey(toKey(startOfWeek(fromKey(dayKey), weekStartsOn)))
    setDayKey(null)
  }
  const goToday = () => {
    setMonth(startOfMonth(new Date()))
    setWeekKey(toKey(startOfWeek(new Date(), weekStartsOn)))
    if (dayKey) setDayKey(toKey(new Date()))
  }

  const onAuthLost = useCallback(() => setToken(null), [])
  const cal = useCalendar(token?.accessToken ?? null, from, to, onAuthLost)

  // Journal summaries for the month grid (mood, stickers, habits).
  useEffect(() => {
    let live = true
    loadDays(grid.map(toKey)).then((pages) => live && setDayPages(pages))
    return () => { live = false }
  }, [grid, remoteTick])

  const onSaved = useCallback((key: string, page: DayPage) => setDayPages((p) => ({ ...p, [key]: page })), [])

  const updateSettings = (s: Settings) => {
    setSettings(s)
    saveSettings(s)
  }

  const connect = async (clientIdOverride?: string) => {
    const clientId = clientIdOverride ?? settings?.clientId
    if (!settings || !clientId) {
      setShowSettings(true)
      return
    }
    try {
      // Safari only allows the Google window during the tap itself, so don't wait if the script is ready.
      if (!window.google?.accounts?.oauth2) await loadGis()
      const t = await requestToken(clientId, !settings.googleConnectedOnce, cloud?.provider === 'google' ? cloud.email ?? undefined : undefined)
      setToken(t)
      updateSettings({ ...settings, clientId, googleConnectedOnce: true })
    } catch (e) {
      setToast((e as Error).message)
    }
  }

  const disconnect = () => {
    forgetToken(true)
    setToken(null)
    if (settings) updateSettings({ ...settings, googleConnectedOnce: false })
  }

  // Events written on a template or a quick-add line. Errors show in the toast via cal.error.
  const addEvent = useCallback(async (d: EventDraft) => {
    await cal.create(d)
    setToast(`Added "${d.summary}" to Google Calendar.`)
  }, [cal])

  /** Open today's page in a template. */
  const openTodayAs = async (id: TemplateId) => {
    const key = toKey(new Date())
    const page = await loadDay(key)
    if (page.template !== id) {
      const next = { ...page, template: id }
      await saveDay(key, next)
      onSaved(key, next)
    }
    goDay(key)
  }

  const goDay = (key: string) => {
    setDayKey(key)
    const d = fromKey(key)
    if (d.getMonth() !== month.getMonth() || d.getFullYear() !== month.getFullYear()) setMonth(startOfMonth(d))
  }

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 6000)
    return () => window.clearTimeout(id)
  }, [toast])

  useEffect(() => {
    if (cal.error && cal.state !== 'off') setToast(cal.error)
  }, [cal.error, cal.state])

  if (!settings) return <div className="loading">opening your planner…</div>

  const connected = !!token
  const needsReconnect = !connected && settings.googleConnectedOnce

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand" onClick={backFromDay}>
          <span className="brand-mark">✿</span> <span className="brand-text">Cozy Journal</span>
        </div>
        {!dayKey && (
          <div className="seg view-switch" role="tablist" aria-label="Calendar view">
            <button role="tab" aria-selected={view === 'month'} className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>month</button>
            <button role="tab" aria-selected={view === 'week'} className={view === 'week' ? 'on' : ''} onClick={() => { setView('week'); setWeekKey(toKey(weekStart)) }}>week</button>
            <button role="tab" aria-selected={view === 'pages'} className={view === 'pages' ? 'on' : ''} onClick={() => setView('pages')}>pages</button>
          </div>
        )}
        {!dayKey && view === 'month' && (
          <div className="month-nav">
            <button className="icon" onClick={() => { setMonth((m) => addMonths(m, -1)); setWeekKey(null) }} aria-label="Previous month">‹</button>
            <span className="month-nav-label">{MONTHS[month.getMonth()]} {month.getFullYear()}</span>
            <button className="icon" onClick={() => { setMonth((m) => addMonths(m, 1)); setWeekKey(null) }} aria-label="Next month">›</button>
          </div>
        )}
        {showWeek && (
          <div className="month-nav">
            <button className="icon" onClick={() => stepWeek(-1)} aria-label="Previous week">‹</button>
            <span className="month-nav-label">{weekLabel(weekStart)}</span>
            <button className="icon" onClick={() => stepWeek(1)} aria-label="Next week">›</button>
          </div>
        )}
        <span className="grow" />
        <button className="btn ghost small today-btn" onClick={goToday}>today</button>
        {connected ? (
          <button className={`sync-pill ${cal.state}`} onClick={() => cal.refresh()} title={cal.lastSynced ? `Last synced ${cal.lastSynced.toLocaleTimeString()}` : ''}>
            <span className="sync-icon">{cal.state === 'syncing' ? '↻' : cal.state === 'synced' ? '●' : '!'}</span>
            <span className="sync-text">{cal.state === 'syncing' ? 'syncing…' : cal.state === 'synced' ? 'synced' : cal.state === 'offline' ? 'offline' : 'retry sync'}</span>
          </button>
        ) : (
          <button className="btn small" onClick={() => connect()}>{needsReconnect ? 'reconnect Google' : 'connect Google Calendar'}</button>
        )}
        <button className="icon gear" onClick={() => setShowSettings(true)} aria-label="Settings">
          ⚙{cloud?.email && <span className={`cloud-dot ${cloud.state}`} title={`Journal sync: ${cloud.state}`} />}
        </button>
      </header>

      {DEMO && <div className="demo-note">Preview with a sample calendar. Your real Google Calendar connects once the app is set up.</div>}
      <main>
        {dayKey ? (
          <DayView
            dateKey={dayKey}
            events={cal.events}
            habits={settings.habits}
            connected={connected}
            onGo={goDay}
            onBack={backFromDay}
            backLabel={view === 'week' ? 'week' : view === 'pages' ? 'pages' : MONTHS[fromKey(dayKey).getMonth()]}
            onNewEvent={(k) => setEditor({ event: null, dateKey: k })}
            onEditEvent={(e) => setEditor({ event: e, dateKey: dayKey })}
            onCreate={addEvent}
            defaultTemplate={settings.defaultTemplate ?? 'journal'}
            onSaved={onSaved}
            remoteTick={remoteTick}
          />
        ) : showPages ? (
          <TemplateGallery
            defaultTemplate={settings.defaultTemplate ?? 'journal'}
            onSetDefault={(id) => updateSettings({ ...settings, defaultTemplate: id })}
            onPick={(t) => {
              if (t.id === 'weekly') { setView('week'); setWeekKey(toKey(startOfWeek(new Date(), weekStartsOn))); return }
              if (t.id === 'monthly') { setView('month'); setMonth(startOfMonth(new Date())); return }
              void openTodayAs(t.id)
            }}
          />
        ) : showWeek ? (
          <WeekView
            weekStart={weekStart}
            events={cal.events}
            habits={settings.habits}
            connected={connected}
            remoteTick={remoteTick}
            onOpenDay={goDay}
            onNewEvent={(k) => setEditor({ event: null, dateKey: k })}
            onEditEvent={(e) => setEditor({ event: e, dateKey: toKey(new Date()) })}
            onCreate={addEvent}
            onSaved={onSaved}
          />
        ) : (
          <MonthView
            month={month}
            weekStartsOn={weekStartsOn}
            events={cal.events}
            dayPages={dayPages}
            habits={settings.habits}
            connected={connected}
            onOpenDay={goDay}
            onNewEvent={(k) => setEditor({ event: null, dateKey: k })}
            onEditEvent={(e) => setEditor({ event: e, dateKey: toKey(new Date()) })}
            onPickMonth={(m) => { setMonth(m); setWeekKey(null) }}
            remoteTick={remoteTick}
          />
        )}
      </main>

      {editor && (
        <EventEditor
          event={editor.event}
          dateKey={editor.dateKey}
          onClose={() => setEditor(null)}
          onSave={(d) => (editor.event ? cal.update(editor.event.id, d) : cal.create(d))}
          onDelete={() => cal.remove(editor.event!.id)}
        />
      )}

      {showSettings && (
        <SettingsPanel
          settings={settings}
          connected={connected}
          onChange={updateSettings}
          onConnect={connect}
          onDisconnect={disconnect}
          onClose={() => setShowSettings(false)}
        />
      )}

 {!DEMO && cloud?.authReady && cloud.configured && !cloud.email && !welcomed && (
        <Welcome onSkip={finishWelcome} onEmail={() => { finishWelcome(); setShowSettings(true) }} />
      )}

      {cloud?.switchFrom && <SwitchAccount from={cloud.switchFrom} email={cloud.email} />}

      {toast && <div className="toast" onClick={() => setToast('')}>{toast}</div>}
    </div>
  )
}

function weekLabel(start: Date): string {
  const end = addDays(start, 6)
  const a = `${MONTHS[start.getMonth()].slice(0, 3)} ${start.getDate()}`
  const b = start.getMonth() === end.getMonth() ? `${end.getDate()}` : `${MONTHS[end.getMonth()].slice(0, 3)} ${end.getDate()}`
  return `${a} – ${b}`
}
