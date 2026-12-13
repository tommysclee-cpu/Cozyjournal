import { useEffect, useMemo, useRef, useState } from 'react'
import { MONTHS, WEEKDAYS, addDays, fromKey, friendlyTime, toKey } from '../lib/date'
import { colorFor, eventDays, eventEnd, eventStart, isAllDay, type CalEvent, type EventDraft } from '../lib/google'
import { emptyDay, loadDay, saveDay, type DayPage, type Paper, type TemplateId } from '../lib/store'
import { MOODS } from '../lib/stickers'
import { JournalPage } from './JournalPage'
import { DAY_TEMPLATES, TemplateBody } from './templates/Templates'

type Props = {
  dateKey: string
  events: CalEvent[]
  habits: string[]
  connected: boolean
  onGo: (key: string) => void
  onBack: () => void
  backLabel: string
  onNewEvent: (key: string) => void
  onEditEvent: (e: CalEvent) => void
  onCreate: (d: EventDraft) => Promise<unknown>
  defaultTemplate: TemplateId
  onSaved: (key: string, page: DayPage) => void
  remoteTick: number
}

export function DayView(p: Props) {
  const [page, setPage] = useState<DayPage | null>(null)
  const date = fromKey(p.dateKey)
  const saveTimer = useRef<number | undefined>(undefined)
  const pending = useRef<{ key: string; page: DayPage } | null>(null)

  const flush = () => {
    window.clearTimeout(saveTimer.current)
    const x = pending.current
    pending.current = null
    if (x) {
      saveDay(x.key, x.page)
      p.onSaved(x.key, x.page)
    }
  }

  useEffect(() => {
    let live = true
    setPage(null)
    loadDay(p.dateKey).then((d) => live && setPage(d))
    return () => {
      live = false
      flush()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.dateKey])

  // Another device changed this page: show its copy unless we're mid-edit.
  const [pageVersion, setPageVersion] = useState(0)
  useEffect(() => {
    if (!p.remoteTick || pending.current) return
    let live = true
    loadDay(p.dateKey).then((d) => {
      if (!live || pending.current) return
      setPage((cur) => (cur && JSON.stringify(cur) === JSON.stringify(d) ? cur : (setPageVersion((v) => v + 1), d)))
    })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.remoteTick])

  // Save when leaving the app too.
  useEffect(() => {
    const h = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', h)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', h)
      window.removeEventListener('pagehide', flush)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const change = (next: DayPage) => {
    setPage(next)
    pending.current = { key: p.dateKey, page: next }
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(flush, 500)
  }

  const todays = useMemo(() => p.events
    .filter((e) => eventDays(e).includes(p.dateKey))
    .sort((a, b) => Number(isAllDay(b)) - Number(isAllDay(a)) || eventStart(a).getTime() - eventStart(b).getTime()), [p.events, p.dateKey])

  const cur = page || emptyDay()
  const style: TemplateId = cur.template ?? p.defaultTemplate

  return (
    <div className="day-layout">
      <header className="day-head">
        <button className="plain" onClick={p.onBack}>‹ {p.backLabel}</button>
        <div className="day-title">
          <span className="tape tape-yellow" />
          <span className="day-dow">{WEEKDAYS[date.getDay()]}</span>
          <span className="day-date">{MONTHS[date.getMonth()]} {date.getDate()}, {date.getFullYear()}</span>
        </div>
        <div className="day-nav">
          <button className="icon" onClick={() => p.onGo(toKey(addDays(date, -1)))} aria-label="Previous day">‹</button>
          <button className="icon" onClick={() => p.onGo(toKey(addDays(date, 1)))} aria-label="Next day">›</button>
        </div>
      </header>

      <aside className="day-side">
        <div className="card plans-card">
          <span className="tape tape-sage" />
          <h3>today's plans</h3>
          {!p.connected && <p className="tiny">Connect Google Calendar in Settings to see your events here.</p>}
          {p.connected && !todays.length && <p className="tiny">Nothing scheduled. A free day!</p>}
          <ul className="plans">
            {todays.map((e) => {
              const c = colorFor(e)
              return (
                <li key={e.id}>
                  <button className="plan" onClick={() => p.onEditEvent(e)} style={{ borderLeftColor: c.ink, background: c.wash }}>
                    <span className="plan-time">
                      {isAllDay(e) ? 'all day' : `${friendlyTime(eventStart(e))} – ${friendlyTime(eventEnd(e))}`}
                    </span>
                    <span className="plan-title">{e.summary || '(no title)'}</span>
                    {e.location && <span className="plan-loc">⌖ {e.location}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
          {p.connected && <button className="btn small" onClick={() => p.onNewEvent(p.dateKey)}>+ add event</button>}
        </div>

        <div className="card">
          <h3>page style</h3>
          <div className="styles">
            {DAY_TEMPLATES.map((t) => (
              <button key={t.id} className={`style-chip tone-${t.tone} ${style === t.id ? 'on' : ''}`} onClick={() => page && change({ ...page, template: t.id })}>{t.name}</button>
            ))}
          </div>
        </div>

        <div className="card">
          <h3>mood</h3>
          <div className="moods">
            {MOODS.map((m) => (
              <button
                key={m.value}
                className={`mood ${cur.mood === m.value ? 'on' : ''}`}
                onClick={() => page && change({ ...page, mood: page.mood === m.value ? null : m.value })}
                aria-label={m.label}
                title={m.label}
              >
                <svg viewBox="0 0 100 100" width="40" height="40">
                  <circle cx="50" cy="50" r="40" fill={m.color} stroke="#4a3f35" strokeWidth="4" />
                  <circle cx="38" cy="44" r="4" fill="#4a3f35" />
                  <circle cx="62" cy="44" r="4" fill="#4a3f35" />
                  <path d={m.face} fill={m.value === 5 ? '#fff' : 'none'} stroke="#4a3f35" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </button>
            ))}
          </div>
        </div>

        {p.habits.length > 0 && (
          <div className="card">
            <h3>habits</h3>
            <ul className="habit-checks">
              {p.habits.map((h) => (
                <li key={h}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!cur.habits[h]}
                      onChange={(e) => page && change({ ...page, habits: { ...page.habits, [h]: e.target.checked } })}
                    />
                    <span>{h}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        {style === 'journal' && <div className="card">
          <h3>paper</h3>
          <div className="papers">
            {(['lines', 'dots', 'grid', 'plain'] as Paper[]).map((pp) => (
              <button key={pp} className={`paper-chip paper-${pp} ${cur.paper === pp ? 'on' : ''}`} onClick={() => page && change({ ...page, paper: pp })}>{pp}</button>
            ))}
          </div>
        </div>}
      </aside>

      <section className="day-main">
        {page ? (
          <JournalPage key={`${p.dateKey}-${pageVersion}`} page={page} onChange={change}>
            {style !== 'journal' && (
              <TemplateBody
                id={style}
                page={page}
                set={(patch) => change({ ...page, ...patch })}
                habits={p.habits}
                dateKey={p.dateKey}
                events={todays}
                connected={p.connected}
                onEditEvent={p.onEditEvent}
                onCreate={p.onCreate}
              />
            )}
          </JournalPage>
        ) : <div className="loading">opening your page…</div>}
      </section>
    </div>
  )
}
