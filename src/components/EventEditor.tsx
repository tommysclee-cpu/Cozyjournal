import { useState } from 'react'
import { addDays, toKey, toTime } from '../lib/date'
import { EVENT_COLORS, eventEnd, eventStart, isAllDay, type CalEvent, type EventDraft } from '../lib/google'

type Props = {
  event: CalEvent | null // null = new event
  dateKey: string
  onSave: (d: EventDraft) => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

function draftFrom(event: CalEvent | null, dateKey: string): EventDraft {
  if (!event) {
    return { summary: '', description: '', location: '', colorId: '', allDay: false, startDate: dateKey, endDate: dateKey, startTime: '09:00', endTime: '10:00' }
  }
  const s = eventStart(event)
  const e = eventEnd(event)
  const allDay = isAllDay(event)
  return {
    summary: event.summary || '',
    description: event.description || '',
    location: event.location || '',
    colorId: event.colorId || '',
    allDay,
    startDate: toKey(s),
    endDate: toKey(allDay ? addDays(e, -1) : e),
    startTime: allDay ? '09:00' : toTime(s),
    endTime: allDay ? '10:00' : toTime(e),
  }
}

export function EventEditor({ event, dateKey, onSave, onDelete, onClose }: Props) {
  const [d, setD] = useState<EventDraft>(() => draftFrom(event, dateKey))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const set = (patch: Partial<EventDraft>) => setD((x) => ({ ...x, ...patch }))

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setErr('')
    try {
      await fn()
      onClose()
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form
        className="modal paper"
        onSubmit={(e) => { e.preventDefault(); run(() => onSave(d)) }}
      >
        <span className="tape tape-pink" />
        <h2>{event ? 'edit event' : 'new event'}</h2>

        <input className="title-input" autoFocus={!event} placeholder="What's happening?" value={d.summary} onChange={(e) => set({ summary: e.target.value })} />

        <label className="row check">
          <input type="checkbox" checked={d.allDay} onChange={(e) => set({ allDay: e.target.checked })} /> all day
        </label>

        <div className="row two">
          <label>starts
            <input type="date" value={d.startDate} onChange={(e) => set({ startDate: e.target.value, endDate: e.target.value > d.endDate ? e.target.value : d.endDate })} required />
          </label>
          {!d.allDay && <label>at<input type="time" value={d.startTime} onChange={(e) => set({ startTime: e.target.value })} required /></label>}
        </div>
        <div className="row two">
          <label>ends
            <input type="date" value={d.endDate} min={d.startDate} onChange={(e) => set({ endDate: e.target.value })} required />
          </label>
          {!d.allDay && <label>at<input type="time" value={d.endTime} onChange={(e) => set({ endTime: e.target.value })} required /></label>}
        </div>

        <label className="row">where<input value={d.location} placeholder="optional" onChange={(e) => set({ location: e.target.value })} /></label>
        <label className="row">notes<textarea rows={3} value={d.description} placeholder="optional" onChange={(e) => set({ description: e.target.value })} /></label>

        <div className="row colors">
          {Object.entries(EVENT_COLORS).map(([id, c]) => (
            <button
              type="button"
              key={id}
              className={`swatch ${d.colorId === id ? 'on' : ''}`}
              style={{ background: c.ink }}
              title={c.name}
              aria-label={c.name}
              onClick={() => set({ colorId: id })}
            />
          ))}
        </div>

        {event?.recurringEventId && <p className="tiny">This is a repeating event. Changes here apply to this day only.</p>}
        {err && <p className="error">{err}</p>}

        <div className="modal-actions">
          {event && !confirmDelete && <button type="button" className="btn danger-ghost" disabled={busy} onClick={() => setConfirmDelete(true)}>delete</button>}
          {event && confirmDelete && <button type="button" className="btn danger" disabled={busy} onClick={() => run(onDelete)}>yes, delete it</button>}
          <span className="grow" />
          {event?.htmlLink && <a className="tiny" href={event.htmlLink} target="_blank" rel="noreferrer">open in Google</a>}
          <button type="button" className="btn ghost" disabled={busy} onClick={onClose}>cancel</button>
          <button type="submit" className="btn" disabled={busy}>{busy ? 'saving…' : 'save'}</button>
        </div>
      </form>
    </div>
  )
}
