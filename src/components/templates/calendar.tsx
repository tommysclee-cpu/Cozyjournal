// Calendar pieces for templates. Events come from Google Calendar, and what you write here goes back to it.

import { useState } from 'react'
import { friendlyTime } from '../../lib/date'
import { colorFor, eventEnd, eventStart, isAllDay, type CalEvent, type EventDraft } from '../../lib/google'
import { draftAt, quickDraft } from '../../lib/quickadd'
import type { FieldsApi } from './parts'

export type CalProps = {
  dateKey: string
  events: CalEvent[] // this day's events
  connected: boolean
  onEditEvent: (e: CalEvent) => void
  onCreate: (d: EventDraft) => Promise<unknown>
}

function EventChip({ e, onEdit, compact = false }: { e: CalEvent; onEdit: (e: CalEvent) => void; compact?: boolean }) {
  const c = colorFor(e)
  return (
    <button type="button" className={`tevent ${compact ? 'compact' : ''}`} style={{ borderLeftColor: c.ink, background: c.wash }} onClick={() => onEdit(e)}>
      {!compact && <span className="plan-time">{isAllDay(e) ? 'all day' : `${friendlyTime(eventStart(e))} – ${friendlyTime(eventEnd(e))}`}</span>}
      <span className="tevent-title">{e.summary || '(no title)'}</span>
    </button>
  )
}

/** A text box that becomes a Google Calendar event when you press return or tap away. */
function AddLine({ placeholder, make, onCreate, disabled }: { placeholder: string; make: (text: string) => EventDraft | null; onCreate: (d: EventDraft) => Promise<unknown>; disabled?: boolean }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    const d = make(text)
    if (!d || busy) return
    setBusy(true)
    try {
      await onCreate(d)
      setText('')
    } catch { /* the app shows the error; keep the text so nothing is lost */ }
    finally { setBusy(false) }
  }
  return (
    <input
      className="tadd"
      value={text}
      disabled={disabled || busy}
      placeholder={busy ? 'adding to Google Calendar…' : placeholder}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void send() } }}
      onBlur={() => void send()}
    />
  )
}

/** Today's plans with a line for adding one ("3pm coffee with Sam"). */
export function PlansList(p: CalProps) {
  const sorted = [...p.events].sort((a, b) => Number(isAllDay(b)) - Number(isAllDay(a)) || eventStart(a).getTime() - eventStart(b).getTime())
  return (
    <div className="tplans">
      {!p.connected && <p className="tiny">Connect Google Calendar to see your plans here.</p>}
      {sorted.map((e) => <EventChip key={e.id} e={e} onEdit={p.onEditEvent} />)}
      {p.connected && <AddLine placeholder="+ add a plan, e.g. 3pm coffee with Sam" make={(t) => quickDraft(p.dateKey, t)} onCreate={p.onCreate} />}
    </div>
  )
}

const label = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'am' : 'pm'}`

/**
 * Hour-by-hour schedule. Google events sit in their hours. Writing in an empty hour adds an
 * hour-long event to Google Calendar. Without Google, what you write stays on the page.
 */
export function Schedule(p: CalProps & { f: FieldsApi; from?: number; to?: number }) {
  const from = p.from ?? 7
  const to = p.to ?? 19
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const timed = p.events.filter((e) => !isAllDay(e))
  const allDay = p.events.filter(isAllDay)
  const notes = p.f.get<Record<string, string>>('slots', {})
  const dayStart = new Date(`${p.dateKey}T00:00:00`)
  const hourOf = (d: Date) => (d < dayStart ? -1 : d.getHours() + d.getMinutes() / 60)
  const startsIn = (h: number) => timed.filter((e) => { const s = hourOf(eventStart(e)); return s >= h && s < h + 1 })
  const covers = (h: number) => timed.some((e) => { const s = hourOf(eventStart(e)); const end = eventEnd(e); const en = end.getDate() !== dayStart.getDate() ? 24 : hourOf(end); return s < h && en > h })
  const earlier = timed.filter((e) => hourOf(eventStart(e)) < from)
  const later = timed.filter((e) => hourOf(eventStart(e)) >= to + 1)

  return (
    <div className="tschedule">
      {(allDay.length > 0 || earlier.length > 0) && (
        <div className="tslot extra">
          <span className="thour">{allDay.length ? 'all day' : 'earlier'}</span>
          <div className="tslot-body">{[...allDay, ...earlier].map((e) => <EventChip key={e.id} e={e} onEdit={p.onEditEvent} compact />)}</div>
        </div>
      )}
      {hours.map((h) => {
        const list = startsIn(h)
        const busy = covers(h)
        return (
          <div key={h} className={`tslot ${busy && !list.length ? 'busy' : ''}`}>
            <span className="thour">{label(h)}</span>
            <div className="tslot-body">
              {list.map((e) => <EventChip key={e.id} e={e} onEdit={p.onEditEvent} compact />)}
              {!list.length && !busy && (p.connected ? (
                <AddLine placeholder="" make={(t) => (t.trim() ? draftAt(p.dateKey, t.trim(), h) : null)} onCreate={p.onCreate} />
              ) : (
                <input className="tadd" value={notes[h] || ''} onChange={(e) => p.f.put('slots', { ...notes, [h]: e.target.value })} />
              ))}
            </div>
          </div>
        )
      })}
      {later.length > 0 && (
        <div className="tslot extra">
          <span className="thour">later</span>
          <div className="tslot-body">{later.map((e) => <EventChip key={e.id} e={e} onEdit={p.onEditEvent} compact />)}</div>
        </div>
      )}
      <p className="tiny tschedule-hint">{p.connected ? 'Write in an empty hour to add it to Google Calendar.' : 'Connect Google Calendar and what you write here becomes events.'}</p>
    </div>
  )
}
