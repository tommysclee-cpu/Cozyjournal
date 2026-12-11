// Keeps the visible range of Google Calendar events in sync, both ways.

import { useCallback, useEffect, useRef, useState } from 'react'
import { addDays, fromKey, toKey } from './date'
import {
  AuthError, createEvent, deleteEvent, listEvents, updateEvent,
  type CalEvent, type EventDraft,
} from './google'

export type SyncState = 'off' | 'syncing' | 'synced' | 'error' | 'offline'

const CACHE_KEY = 'cozy.eventCache'
const REFRESH_MS = 60_000

function readCache(rangeKey: string): CalEvent[] {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}')
    return c.rangeKey === rangeKey ? c.events : []
  } catch {
    return []
  }
}

function writeCache(rangeKey: string, events: CalEvent[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ rangeKey, events }))
  } catch { /* storage full: the cache is optional */ }
}

export function useCalendar(token: string | null, from: Date, to: Date, onAuthLost: () => void) {
  const rangeKey = `${from.toISOString()}|${to.toISOString()}`
  const [events, setEvents] = useState<CalEvent[]>(() => readCache(rangeKey))
  const [state, setState] = useState<SyncState>(token ? 'syncing' : 'off')
  const [error, setError] = useState('')
  const [lastSynced, setLastSynced] = useState<Date | null>(null)
  const busy = useRef(0) // mutations in flight; skip background refreshes meanwhile
  const latestRange = useRef(rangeKey)
  latestRange.current = rangeKey

  const fail = useCallback((e: unknown) => {
    if (e instanceof AuthError) {
      onAuthLost()
      setState('off')
      setError(e.message)
      return
    }
    setState(navigator.onLine ? 'error' : 'offline')
    setError(navigator.onLine ? (e as Error).message : 'You are offline. Changes to Google events need a connection.')
  }, [onAuthLost])

  const refresh = useCallback(async () => {
    if (!token || busy.current > 0) return
    const key = rangeKey
    setState('syncing')
    try {
      const list = await listEvents(token, from, to)
      if (latestRange.current !== key || busy.current > 0) return
      setEvents(list)
      writeCache(key, list)
      setState('synced')
      setError('')
      setLastSynced(new Date())
    } catch (e) {
      fail(e)
    }
    // from/to are captured through rangeKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, rangeKey, fail])

  // Load when the month or the sign-in changes.
  useEffect(() => {
    setEvents(readCache(rangeKey))
    if (token) refresh()
    else setState('off')
  }, [rangeKey, token, refresh])

  // Pull changes made elsewhere (phone, Google Calendar on the web): every minute and when the app comes back.
  useEffect(() => {
    if (!token) return
    const tick = () => { if (document.visibilityState === 'visible') refresh() }
    const id = window.setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('online', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('online', tick)
    }
  }, [token, refresh])

  /** Run a change against Google, showing it right away and undoing it if Google says no. */
  const mutate = useCallback(async (optimistic: (list: CalEvent[]) => CalEvent[], run: () => Promise<(list: CalEvent[]) => CalEvent[]>) => {
    if (!token) throw new Error('Connect Google Calendar first.')
    const before = events
    setEvents(optimistic)
    busy.current++
    setState('syncing')
    try {
      const apply = await run()
      setEvents((l) => {
        const next = apply(l)
        writeCache(latestRange.current, next)
        return next
      })
      setState('synced')
      setError('')
      setLastSynced(new Date())
    } catch (e) {
      setEvents(before)
      fail(e)
      throw e
    } finally {
      busy.current--
    }
  }, [token, events, fail])

  const create = useCallback((d: EventDraft) => {
    const tempId = `temp-${Date.now()}`
    const temp: CalEvent = {
      id: tempId, summary: d.summary, colorId: d.colorId, description: d.description, location: d.location,
      start: d.allDay ? { date: d.startDate } : { dateTime: new Date(`${d.startDate}T${d.startTime}`).toISOString() },
      end: d.allDay ? { date: toKey(addDays(fromKey(d.endDate), 1)) } : { dateTime: new Date(`${d.endDate}T${d.endTime}`).toISOString() },
    }
    return mutate((l) => [...l, temp], async () => {
      const made = await createEvent(token!, d)
      return (l) => l.map((e) => (e.id === tempId ? made : e))
    })
  }, [mutate, token])

  const update = useCallback((id: string, d: EventDraft) => mutate(
    (l) => l.map((e) => (e.id === id ? { ...e, summary: d.summary, colorId: d.colorId } : e)),
    async () => {
      const saved = await updateEvent(token!, id, d)
      return (l) => l.map((e) => (e.id === id ? saved : e))
    },
  ), [mutate, token])

  const remove = useCallback((id: string) => mutate(
    (l) => l.filter((e) => e.id !== id),
    async () => {
      await deleteEvent(token!, id)
      return (l) => l.filter((e) => e.id !== id)
    },
  ), [mutate, token])

  return { events, state, error, lastSynced, refresh, create, update, remove }
}
