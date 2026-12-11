import { useEffect, useMemo, useState } from 'react'
import { MONTHS, WEEKDAYS, friendlyTime, monthGrid, monthKey, toKey } from '../lib/date'
import { colorFor, eventDays, eventStart, isAllDay, type CalEvent } from '../lib/google'
import { loadMonth, saveMonth, type DayPage, type MonthPage } from '../lib/store'
import { MOODS } from '../lib/stickers'
import { Sticker } from './Sticker'

type Props = {
  month: Date
  weekStartsOn: 0 | 1
  events: CalEvent[]
  dayPages: Record<string, DayPage | undefined>
  habits: string[]
  connected: boolean
  onOpenDay: (key: string) => void
  onNewEvent: (key: string) => void
  onEditEvent: (e: CalEvent) => void
  onPickMonth: (m: Date) => void
  remoteTick: number
}

const TAB_COLORS = ['#c9b8e3', '#b9d6e6', '#bfe0cf', '#f3d99a', '#f6c2a8', '#efb3c0']

export function MonthView(p: Props) {
  const days = useMemo(() => monthGrid(p.month, p.weekStartsOn), [p.month, p.weekStartsOn])
  const today = toKey(new Date())
  const mKey = monthKey(p.month)
  const weekdays = p.weekStartsOn === 1 ? [...WEEKDAYS.slice(1), WEEKDAYS[0]] : WEEKDAYS

  // Events grouped by day, all-day ones first, then by start time.
  const byDay = useMemo(() => {
    const map: Record<string, CalEvent[]> = {}
    for (const e of p.events) for (const d of eventDays(e)) (map[d] ||= []).push(e)
    for (const list of Object.values(map)) {
      list.sort((a, b) => Number(isAllDay(b)) - Number(isAllDay(a)) || eventStart(a).getTime() - eventStart(b).getTime())
    }
    return map
  }, [p.events])

  // Trim the grid to 5 rows when the 6th week is entirely next month.
  const rows = days[35].getMonth() !== p.month.getMonth() ? 5 : 6
  const shown = days.slice(0, rows * 7)

  return (
    <div className="month-layout">
      <section className="paper month-paper">
        <header className="month-title">
          <div className="month-badge">
            <span className="tape tape-pink" />
            <span className="month-num">{String(p.month.getMonth() + 1).padStart(2, '0')}</span>
            <span className="month-name">{MONTHS[p.month.getMonth()]}</span>
            <span className="month-year">{p.month.getFullYear()}</span>
          </div>
          <p className="month-hint">
            {p.connected ? 'Tap a day to journal · tap + to add an event' : 'Tap a day to journal'}
          </p>
        </header>

        <div className="month-grid" style={{ gridTemplateRows: `auto repeat(${rows}, minmax(92px, 1fr))` }}>
          {weekdays.map((w) => <div key={w} className="weekday">{w.slice(0, 3)}</div>)}
          {shown.map((d) => {
            const key = toKey(d)
            const inMonth = d.getMonth() === p.month.getMonth()
            const list = byDay[key] || []
            const page = p.dayPages[key]
            const firstSticker = page?.stickers?.[0]?.sticker
            const mood = page?.mood ? MOODS.find((m) => m.value === page.mood) : null
            const wrote = !!(page?.text?.trim() || page?.strokes?.length)
            return (
              <div
                key={key}
                className={`cell ${inMonth ? '' : 'outside'} ${key === today ? 'today' : ''}`}
                onClick={() => p.onOpenDay(key)}
              >
                <div className="cell-top">
                  <span className="cell-num">{d.getDate()}</span>
                  {mood && <span className="mood-dot" style={{ background: mood.color }} title={`Mood: ${mood.label}`} />}
                  {wrote && <span className="wrote" title="Journal written">✎</span>}
                  {p.connected && (
                    <button
                      className="cell-add"
                      aria-label={`Add event on ${key}`}
                      onClick={(ev) => { ev.stopPropagation(); p.onNewEvent(key) }}
                    >+</button>
                  )}
                </div>
                <ul className="cell-events">
                  {list.slice(0, 4).map((e) => {
                    const c = colorFor(e)
                    return (
                      <li key={e.id + key}>
                        <button
                          className={`ev ${isAllDay(e) ? 'ev-allday' : ''}`}
                          style={{ color: c.ink, background: isAllDay(e) ? c.wash : undefined }}
                          onClick={(ev) => { ev.stopPropagation(); p.onEditEvent(e) }}
                          title={e.summary}
                        >
                          {!isAllDay(e) && eventDays(e)[0] === key && <span className="ev-time">{friendlyTime(eventStart(e))}</span>}
                          {e.summary || '(no title)'}
                        </button>
                      </li>
                    )
                  })}
                  {list.length > 4 && <li className="ev-more">+{list.length - 4} more</li>}
                </ul>
                {firstSticker && <Sticker id={firstSticker} size={30} className="cell-sticker" />}
              </div>
            )
          })}
        </div>
      </section>

      <aside className="month-side">
        <FocusCard monthKeyStr={mKey} remoteTick={p.remoteTick} />
        <HabitCard days={days.filter((d) => d.getMonth() === p.month.getMonth())} habits={p.habits} pages={p.dayPages} />
      </aside>

      <nav className="month-tabs" aria-label="Months">
        {MONTHS.map((m, i) => (
          <button
            key={m}
            className={`month-tab ${i === p.month.getMonth() ? 'active' : ''}`}
            style={{ background: TAB_COLORS[i % TAB_COLORS.length] }}
            onClick={() => p.onPickMonth(new Date(p.month.getFullYear(), i, 1))}
          >{m.slice(0, 3)}</button>
        ))}
      </nav>
    </div>
  )
}

function FocusCard({ monthKeyStr, remoteTick }: { monthKeyStr: string; remoteTick: number }) {
  const [page, setPage] = useState<MonthPage | null>(null)
  useEffect(() => {
    let live = true
    loadMonth(monthKeyStr).then((m) => live && setPage(m))
    return () => { live = false }
  }, [monthKeyStr, remoteTick])

  const change = (next: MonthPage) => {
    setPage(next)
    saveMonth(monthKeyStr, next)
  }
  if (!page) return <div className="card focus-card" />

  return (
    <div className="card focus-card">
      <span className="tape tape-sage" />
      <h3>focus this month</h3>
      <ol>
        {page.focus.map((f, i) => (
          <li key={i}>
            <input
              value={f}
              placeholder={['health', 'calm mornings', 'read more', 'call family', 'save a little'][i]}
              onChange={(e) => {
                const focus = [...page.focus]
                focus[i] = e.target.value
                change({ ...page, focus })
              }}
            />
          </li>
        ))}
      </ol>
      <h3>notes</h3>
      <textarea
        className="lined"
        rows={5}
        value={page.note}
        placeholder="little reminders for this month…"
        onChange={(e) => change({ ...page, note: e.target.value })}
      />
    </div>
  )
}

const HABIT_COLORS = ['#f2a7a7', '#f3c47a', '#a9d0a0', '#9cc7d8', '#c7b2e0', '#f0b6d0', '#b5d5c5']

function HabitCard({ days, habits, pages }: { days: Date[]; habits: string[]; pages: Record<string, DayPage | undefined> }) {
  if (!habits.length) return null
  return (
    <div className="card habit-card">
      <span className="tape tape-pink" />
      <h3>habit tracker</h3>
      <div className="habit-grid" style={{ gridTemplateColumns: `5.5em repeat(${days.length}, 1fr)` }}>
        {habits.map((h, hi) => (
          <div key={h} className="habit-row" style={{ display: 'contents' }}>
            <span className="habit-name">{h}</span>
            {days.map((d) => {
              const done = pages[toKey(d)]?.habits?.[h]
              return <span key={d.getDate()} className="habit-dot" style={done ? { background: HABIT_COLORS[hi % HABIT_COLORS.length] } : undefined} />
            })}
          </div>
        ))}
      </div>
      <p className="tiny">Tick habits on each day's page.</p>
    </div>
  )
}
