import { useEffect, useMemo, useRef, useState } from 'react'
import { MONTHS, WEEKDAYS, addDays, friendlyTime, toKey } from '../lib/date'
import { colorFor, eventDays, eventEnd, eventStart, isAllDay, type CalEvent, type EventDraft } from '../lib/google'
import { quickDraft } from '../lib/quickadd'
import { emptyDay, loadDays, loadWeek, saveDay, saveWeek, type DayPage, type WeekPage } from '../lib/store'
import { MOODS } from '../lib/stickers'
import { Sticker } from './Sticker'

type Props = {
  weekStart: Date
  events: CalEvent[]
  habits: string[]
  connected: boolean
  remoteTick: number
  onOpenDay: (key: string) => void
  onNewEvent: (key: string) => void
  onEditEvent: (e: CalEvent) => void
  onCreate: (d: EventDraft) => Promise<unknown>
  onSaved: (key: string, page: DayPage) => void
}

const HABIT_COLORS = ['#f2a7a7', '#f3c47a', '#a9d0a0', '#9cc7d8', '#c7b2e0', '#f0b6d0', '#b5d5c5']
const TAPES = ['tape-pink', 'tape-sage', 'tape-yellow']

export function WeekView(p: Props) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(p.weekStart, i)), [p.weekStart])
  const keys = useMemo(() => days.map(toKey), [days])
  const today = toKey(new Date())
  const [pages, setPages] = useState<Record<string, DayPage>>({})
  const timers = useRef<Record<string, number>>({})
  const pendingRef = useRef<Record<string, DayPage>>({})

  useEffect(() => {
    let live = true
    loadDays(keys).then((got) => {
      if (!live) return
      const next: Record<string, DayPage> = {}
      // Keep anything still being typed; take the rest from storage.
      for (const k of keys) next[k] = pendingRef.current[k] || { ...emptyDay(), ...(got[k] || {}) }
      setPages(next)
    })
    return () => { live = false }
  }, [keys, p.remoteTick])

  // Save any unsaved notes when the week changes or the view closes.
  useEffect(() => () => {
    for (const [k, page] of Object.entries(pendingRef.current)) {
      window.clearTimeout(timers.current[k])
      saveDay(k, page)
      p.onSaved(k, page)
    }
    pendingRef.current = {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys])

  const change = (key: string, page: DayPage) => {
    setPages((all) => ({ ...all, [key]: page }))
    pendingRef.current[key] = page
    window.clearTimeout(timers.current[key])
    timers.current[key] = window.setTimeout(() => {
      delete pendingRef.current[key]
      saveDay(key, page)
      p.onSaved(key, page)
    }, 500)
  }

  const byDay = useMemo(() => {
    const map: Record<string, CalEvent[]> = {}
    for (const e of p.events) for (const d of eventDays(e)) (map[d] ||= []).push(e)
    for (const list of Object.values(map)) {
      list.sort((a, b) => Number(isAllDay(b)) - Number(isAllDay(a)) || eventStart(a).getTime() - eventStart(b).getTime())
    }
    return map
  }, [p.events])

  const last = days[6]
  const title = days[0].getMonth() === last.getMonth()
    ? `${MONTHS[days[0].getMonth()]} ${days[0].getDate()} – ${last.getDate()}`
    : `${MONTHS[days[0].getMonth()].slice(0, 3)} ${days[0].getDate()} – ${MONTHS[last.getMonth()].slice(0, 3)} ${last.getDate()}`

  return (
    <div className="week-layout">
      <header className="week-title">
        <span className="tape tape-yellow" />
        <span className="week-label">this week</span>
        <span className="week-range">{title}, {last.getFullYear()}</span>
      </header>

      <div className="week-spread">
        {days.map((d, i) => {
          const key = keys[i]
          const list = byDay[key] || []
          const page = pages[key]
          const mood = page?.mood ? MOODS.find((m) => m.value === page.mood) : null
          const sticker = page?.stickers?.[0]?.sticker
          return (
            <section key={key} className={`card week-day ${key === today ? 'today' : ''}`}>
              {i % 3 === 0 && <span className={`tape ${TAPES[(i / 3) % TAPES.length]}`} />}
              <button className="week-day-head" onClick={() => p.onOpenDay(key)} title="Open this day's journal page">
                <span className="week-dow">{WEEKDAYS[d.getDay()]}</span>
                <span className="week-num">{d.getDate()}</span>
                {mood && <span className="mood-dot" style={{ background: mood.color }} title={`Mood: ${mood.label}`} />}
                {sticker && <Sticker id={sticker} size={30} className="week-sticker" />}
              </button>

              <ul className="week-events">
                {list.map((e) => {
                  const c = colorFor(e)
                  const first = eventDays(e)[0] === key
                  return (
                    <li key={e.id}>
                      <button className="plan" onClick={() => p.onEditEvent(e)} style={{ borderLeftColor: c.ink, background: c.wash }}>
                        <span className="plan-time">
                          {isAllDay(e) ? 'all day' : first ? `${friendlyTime(eventStart(e))} – ${friendlyTime(eventEnd(e))}` : `until ${friendlyTime(eventEnd(e))}`}
                        </span>
                        <span className="plan-title">{e.summary || '(no title)'}</span>
                      </button>
                    </li>
                  )
                })}
                {!list.length && p.connected && <li className="week-free">free day ✿</li>}
              </ul>
              {p.connected && <QuickAdd dateKey={key} onCreate={p.onCreate} onMore={() => p.onNewEvent(key)} />}

              <textarea
                className="lined week-note"
                rows={3}
                placeholder="notes…"
                value={page?.text ?? ''}
                disabled={!page}
                onChange={(e) => page && change(key, { ...page, text: e.target.value })}
              />
            </section>
          )
        })}

        <WeekNotes weekKey={keys[0]} remoteTick={p.remoteTick} />
      </div>

      {p.habits.length > 0 && (
        <section className="card week-habits">
          <span className="tape tape-pink" />
          <h3>habits this week</h3>
          <div className="wh-grid" style={{ gridTemplateColumns: `minmax(5em, 1.4fr) repeat(7, minmax(0, 1fr))` }}>
            <span />
            {days.map((d) => <span key={d.getDate()} className="wh-day">{WEEKDAYS[d.getDay()][0]}</span>)}
            {p.habits.map((h, hi) => (
              <div key={h} style={{ display: 'contents' }}>
                <span className="habit-name">{h}</span>
                {keys.map((k) => {
                  const page = pages[k]
                  const done = !!page?.habits?.[h]
                  return (
                    <button
                      key={k}
                      className={`wh-dot ${done ? 'on' : ''}`}
                      style={done ? { background: HABIT_COLORS[hi % HABIT_COLORS.length] } : undefined}
                      aria-label={`${h} on ${k}: ${done ? 'done' : 'not done'}`}
                      aria-pressed={done}
                      disabled={!page}
                      onClick={() => page && change(k, { ...page, habits: { ...page.habits, [h]: !done } })}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function WeekNotes({ weekKey, remoteTick }: { weekKey: string; remoteTick: number }) {
  const [page, setPage] = useState<WeekPage | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const pending = useRef<WeekPage | null>(null)

  useEffect(() => {
    let live = true
    if (!pending.current) loadWeek(weekKey).then((w) => live && setPage(w))
    return () => { live = false }
  }, [weekKey, remoteTick])

  useEffect(() => () => {
    window.clearTimeout(timer.current)
    if (pending.current) saveWeek(weekKey, pending.current)
    pending.current = null
  }, [weekKey])

  const change = (next: WeekPage) => {
    setPage(next)
    pending.current = next
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      pending.current = null
      saveWeek(weekKey, next)
    }, 500)
  }

  return (
    <section className="card week-day week-notes">
      <h3>top priorities</h3>
      <ol>
        {(page?.priorities ?? ['', '', '']).map((t, i) => (
          <li key={i}>
            <input
              value={t}
              disabled={!page}
              placeholder={['the big one', 'something kind', 'just for me'][i]}
              onChange={(e) => {
                if (!page) return
                const priorities = [...page.priorities]
                priorities[i] = e.target.value
                change({ ...page, priorities })
              }}
            />
          </li>
        ))}
      </ol>
      <h3>note to self</h3>
      <textarea
        className="lined"
        rows={4}
        disabled={!page}
        value={page?.note ?? ''}
        placeholder="slow progress is still progress"
        onChange={(e) => page && change({ ...page, note: e.target.value })}
      />
    </section>
  )
}

/** "3pm coffee" + return adds an event to that day. The ⋯ button opens the full event form. */
function QuickAdd({ dateKey, onCreate, onMore }: { dateKey: string; onCreate: (d: EventDraft) => Promise<unknown>; onMore: () => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    const d = quickDraft(dateKey, text)
    if (!d || busy) return
    setBusy(true)
    try { await onCreate(d); setText('') } catch { /* error shows in the app; keep the text */ } finally { setBusy(false) }
  }
  return (
    <div className="week-quick">
      <input
        value={text}
        disabled={busy}
        placeholder={busy ? 'adding…' : '+ add, e.g. 3pm coffee'}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void send() } }}
      />
      {text.trim()
        ? <button className="week-add" onClick={() => void send()} disabled={busy}>add</button>
        : <button className="week-add" onClick={onMore} aria-label="Add an event with more details">⋯</button>}
    </div>
  )
}
