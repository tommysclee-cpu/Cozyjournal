// Demo mode (build with VITE_DEMO=1): a pretend Google Calendar filled with sample events,
// so the app can be tried without signing in. Nothing leaves the browser.

import { addDays, fromKey, toKey } from './date'
import { draftToBody, type CalEvent, type EventDraft } from './google'

export const DEMO = import.meta.env.VITE_DEMO === '1'

const KEY = 'cozy.demoEvents'
let events: CalEvent[] | null = null

function seed(): CalEvent[] {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  const at = (day: number, h: number, min = 0) => new Date(y, m, day, h, min).toISOString()
  const timed = (id: string, summary: string, day: number, h: number, len: number, colorId = '', location = '') => ({
    id, summary, colorId, location, start: { dateTime: at(day, h) }, end: { dateTime: at(day, h + len) },
  })
  const allDay = (id: string, summary: string, day: number, days: number, colorId = '') => ({
    id, summary, colorId,
    start: { date: toKey(new Date(y, m, day)) },
    end: { date: toKey(new Date(y, m, day + days)) },
  })
  const list: CalEvent[] = [
    allDay('d1', 'Laundry day', 1, 1, '8'),
    timed('d2', 'Grocery shopping', 3, 10, 1, '2'),
    timed('d3', 'Team meeting', 4, 9, 1, '9', 'Office'),
    timed('d4', 'Date night', 5, 19, 2, '4'),
    timed('d5', 'Go for a run', 7, 7, 1, '7'),
    timed('d6', 'Dentist', 9, 14, 1, '11'),
    timed('d7', 'Lunch with Sarah', 12, 12, 1, '5', 'Corner café'),
    allDay('d8', 'Weekend trip', 13, 2, '3'),
    timed('d9', 'Yoga class', 16, 18, 1, '2'),
    timed('d10', 'Movie night', 19, 20, 2, '6'),
    timed('d11', 'Brunch with Dad', 21, 11, 1, '5'),
    timed('d12', 'Report due', 24, 17, 1, '11'),
    timed('d13', 'Meal prep for the week', 27, 15, 2, '10'),
    allDay('d14', 'Monthly goals check-in', 28, 1, '1'),
  ]
  // A few weekly workouts.
  for (let d = 2; d <= 28; d += 7) list.push(timed(`w${d}`, 'Workout', d, 8, 1, '7'))
  return list
}

function store(): CalEvent[] {
  if (!events) {
    try { events = JSON.parse(localStorage.getItem(KEY) || 'null') } catch { events = null }
    if (!events) events = seed()
  }
  return events
}

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(events)) } catch { /* storage may be off in previews */ }
}

const wait = () => new Promise((r) => setTimeout(r, 250))

function fromBody(id: string, body: Record<string, unknown>): CalEvent {
  const b = body as { summary: string; description: string; location: string; colorId: string | null; start: { date?: string | null; dateTime?: string | null }; end: { date?: string | null; dateTime?: string | null } }
  const time = (t: { date?: string | null; dateTime?: string | null }) =>
    t.date ? { date: t.date } : { dateTime: new Date(t.dateTime as string).toISOString() }
  return { id, summary: b.summary, description: b.description, location: b.location, colorId: b.colorId || '', start: time(b.start), end: time(b.end) }
}

export async function demoList(from: Date, to: Date): Promise<CalEvent[]> {
  await wait()
  const f = toKey(from)
  const t = toKey(to)
  return store().filter((e) => {
    const s = e.start.date || toKey(new Date(e.start.dateTime!))
    const en = e.end.date ? toKey(addDays(fromKey(e.end.date), -1)) : toKey(new Date(e.end.dateTime!))
    return en >= f && s < t
  })
}

export async function demoCreate(d: EventDraft): Promise<CalEvent> {
  await wait()
  const e = fromBody(`demo-${Date.now()}`, draftToBody(d))
  store().push(e)
  persist()
  return e
}

export async function demoUpdate(id: string, d: EventDraft): Promise<CalEvent> {
  await wait()
  const e = fromBody(id, draftToBody(d))
  events = store().map((x) => (x.id === id ? e : x))
  persist()
  return e
}

export async function demoDelete(id: string): Promise<void> {
  await wait()
  events = store().filter((x) => x.id !== id)
  persist()
}
