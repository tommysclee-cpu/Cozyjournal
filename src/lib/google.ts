// Google sign-in (Google Identity Services token model) and Calendar API v3.
// Everything runs in the browser: no server and no client secret.

import { addDays, fromKey, localTimeZone, toKey } from './date'
import { DEMO, demoCreate, demoDelete, demoList, demoUpdate } from './demo'

const SCOPE = 'https://www.googleapis.com/auth/calendar.events'
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
const TOKEN_KEY = 'cozy.googleToken'

export type EventTime = { date?: string | null; dateTime?: string | null; timeZone?: string | null }

export type CalEvent = {
  id: string
  summary?: string
  description?: string
  location?: string
  colorId?: string
  start: EventTime
  end: EventTime
  htmlLink?: string
  status?: string
  recurringEventId?: string
  updated?: string
}

export type StoredToken = { accessToken: string; expiresAt: number }

export class AuthError extends Error {}

// ---------- token handling ----------

type TokenResponse = { access_token?: string; expires_in?: number; error?: string; error_description?: string }
type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void; callback: (r: TokenResponse) => void }
type Gis = {
  accounts: {
    oauth2: {
      initTokenClient: (cfg: {
        client_id: string
        scope: string
        login_hint?: string
        callback: (r: TokenResponse) => void
        error_callback?: (e: { type: string; message?: string }) => void
      }) => TokenClient
      revoke: (token: string, done?: () => void) => void
    }
  }
}
declare global {
  interface Window { google?: Gis }
}

let gisPromise: Promise<void> | null = null

/** Load Google's sign-in script once. Call it early so a later tap can open the popup right away. */
export function loadGis(): Promise<void> {
  if (DEMO) return Promise.resolve()
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://accounts.google.com/gsi/client'
      s.async = true
      s.onload = () => resolve()
      s.onerror = () => { gisPromise = null; reject(new Error('Could not load Google sign-in. Check your connection.')) }
      document.head.appendChild(s)
    })
  }
  return gisPromise
}

let client: TokenClient | null = null
let clientFor = ''
let pending: { resolve: (t: StoredToken) => void; reject: (e: Error) => void } | null = null

/**
 * Ask Google for an access token. Must be called straight from a tap (Safari blocks popups otherwise),
 * after loadGis() has finished.
 */
export function requestToken(clientId: string, firstTime: boolean, loginHint?: string): Promise<StoredToken> {
  const gis = window.google
  if (!gis?.accounts?.oauth2) return Promise.reject(new Error('Google sign-in is still loading. Try again in a moment.'))
  if (!client || clientFor !== `${clientId}|${loginHint || ''}`) {
    client = gis.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      // Suggest the Google account the person signed in to Cozy Journal with.
      login_hint: loginHint || undefined,
      callback: (r) => {
        const p = pending
        pending = null
        if (!p) return
        if (r.error || !r.access_token) {
          p.reject(new Error(r.error_description || r.error || 'Google sign-in was cancelled.'))
          return
        }
        const token = { accessToken: r.access_token, expiresAt: Date.now() + ((r.expires_in ?? 3600) - 60) * 1000 }
        saveToken(token)
        p.resolve(token)
      },
      error_callback: (e) => {
        const p = pending
        pending = null
        p?.reject(new Error(e.type === 'popup_closed' ? 'The Google window was closed.' : e.message || 'Google sign-in failed.'))
      },
    })
    clientFor = `${clientId}|${loginHint || ''}`
  }
  return new Promise((resolve, reject) => {
    pending = { resolve, reject }
    client!.requestAccessToken({ prompt: firstTime ? 'consent' : '' })
  })
}

export function loadToken(): StoredToken | null {
  if (DEMO) return { accessToken: 'demo', expiresAt: Date.now() + 365 * 864e5 }
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null') as StoredToken | null
    return t && t.expiresAt > Date.now() ? t : null
  } catch {
    return null
  }
}

function saveToken(t: StoredToken) {
  localStorage.setItem(TOKEN_KEY, JSON.stringify(t))
}

export function forgetToken(revoke = false) {
  const t = loadToken()
  localStorage.removeItem(TOKEN_KEY)
  if (revoke && t) window.google?.accounts.oauth2.revoke(t.accessToken)
}

// ---------- Calendar API ----------

async function call<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  })
  if (res.status === 401) {
    forgetToken()
    throw new AuthError('Your Google session expired. Tap "Reconnect" to keep syncing.')
  }
  if (res.status === 204 || res.status === 410) return undefined as T
  if (!res.ok) {
    let msg = `Google Calendar error ${res.status}`
    try {
      const body = await res.json()
      msg = body?.error?.message || msg
    } catch { /* ignore */ }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

/** All events (recurring ones expanded) between two local days, end exclusive. */
export async function listEvents(token: string, fromDay: Date, toDayExclusive: Date): Promise<CalEvent[]> {
  if (DEMO) return demoList(fromDay, toDayExclusive)
  const out: CalEvent[] = []
  let pageToken = ''
  do {
    const q = new URLSearchParams({
      timeMin: fromDay.toISOString(),
      timeMax: toDayExclusive.toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '2500',
    })
    if (pageToken) q.set('pageToken', pageToken)
    const page = await call<{ items: CalEvent[]; nextPageToken?: string }>(token, `${API}?${q}`)
    out.push(...(page.items || []).filter((e) => e.status !== 'cancelled'))
    pageToken = page.nextPageToken || ''
  } while (pageToken)
  return out
}

export type EventDraft = {
  summary: string
  description: string
  location: string
  colorId: string
  allDay: boolean
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD, inclusive for all-day events
  startTime: string // HH:MM
  endTime: string // HH:MM
}

/** Turn the editor's fields into the body Google expects. */
export function draftToBody(d: EventDraft) {
  const tz = localTimeZone()
  const body: Record<string, unknown> = {
    summary: d.summary.trim() || '(no title)',
    description: d.description,
    location: d.location,
    colorId: d.colorId || null,
  }
  if (d.allDay) {
    const endExclusive = toKey(addDays(fromKey(d.endDate < d.startDate ? d.startDate : d.endDate), 1))
    body.start = { date: d.startDate, dateTime: null, timeZone: null }
    body.end = { date: endExclusive, dateTime: null, timeZone: null }
  } else {
    let endDate = d.endDate < d.startDate ? d.startDate : d.endDate
    let endTime = d.endTime
    if (endDate === d.startDate && endTime <= d.startTime) {
      // Keep the event at least an hour long when the end is before the start.
      const [h, m] = d.startTime.split(':').map(Number)
      const e = new Date(2000, 0, 1, h + 1, m)
      endTime = `${String(e.getHours()).padStart(2, '0')}:${String(e.getMinutes()).padStart(2, '0')}`
      if (h + 1 >= 24) endDate = toKey(addDays(fromKey(d.startDate), 1))
    }
    body.start = { dateTime: `${d.startDate}T${d.startTime}:00`, timeZone: tz, date: null }
    body.end = { dateTime: `${endDate}T${endTime}:00`, timeZone: tz, date: null }
  }
  return body
}

export function createEvent(token: string, d: EventDraft): Promise<CalEvent> {
  if (DEMO) return demoCreate(d)
  return call<CalEvent>(token, API, { method: 'POST', body: JSON.stringify(draftToBody(d)) })
}

export function updateEvent(token: string, id: string, d: EventDraft): Promise<CalEvent> {
  if (DEMO) return demoUpdate(id, d)
  return call<CalEvent>(token, `${API}/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(draftToBody(d)) })
}

export function deleteEvent(token: string, id: string): Promise<void> {
  if (DEMO) return demoDelete(id)
  return call<void>(token, `${API}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

// ---------- event helpers ----------

export function isAllDay(e: CalEvent): boolean {
  return !!e.start.date
}

export function eventStart(e: CalEvent): Date {
  return e.start.date ? fromKey(e.start.date) : new Date(e.start.dateTime!)
}

export function eventEnd(e: CalEvent): Date {
  return e.end.date ? fromKey(e.end.date) : new Date(e.end.dateTime!)
}

/** Local day keys this event covers. */
export function eventDays(e: CalEvent): string[] {
  const start = eventStart(e)
  let end = eventEnd(e)
  if (isAllDay(e)) end = addDays(end, -1)
  else if (end.getHours() === 0 && end.getMinutes() === 0 && end > start) end = new Date(end.getTime() - 1)
  const days: string[] = []
  let d = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  while (d <= end && days.length < 62) {
    days.push(toKey(d))
    d = addDays(d, 1)
  }
  return days.length ? days : [toKey(start)]
}

// Google's event colours, softened to suit the paper look.
export const EVENT_COLORS: Record<string, { name: string; ink: string; wash: string }> = {
  '': { name: 'Default', ink: '#5b4a8b', wash: '#ece6f7' },
  '1': { name: 'Lavender', ink: '#5c6bb0', wash: '#e3e7f8' },
  '2': { name: 'Sage', ink: '#2f8a5d', wash: '#dcf1e6' },
  '3': { name: 'Grape', ink: '#7d3f98', wash: '#efdff5' },
  '4': { name: 'Flamingo', ink: '#c0605a', wash: '#fbe3e1' },
  '5': { name: 'Banana', ink: '#a77d0a', wash: '#fcf1cd' },
  '6': { name: 'Tangerine', ink: '#c4561f', wash: '#fde4d6' },
  '7': { name: 'Peacock', ink: '#1a7fae', wash: '#d9eef8' },
  '8': { name: 'Graphite', ink: '#5a5a5a', wash: '#ebebeb' },
  '9': { name: 'Blueberry', ink: '#3f51a5', wash: '#dfe3f5' },
  '10': { name: 'Basil', ink: '#2c6e3f', wash: '#d9ecdf' },
  '11': { name: 'Tomato', ink: '#b43a3a', wash: '#f8dcdc' },
}

export function colorFor(e: CalEvent) {
  return EVENT_COLORS[e.colorId || ''] || EVENT_COLORS['']
}
