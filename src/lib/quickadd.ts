// Turn a quick note like "3pm coffee with Sam" or "9:30 standup" into an event draft.

import type { EventDraft } from './google'

const pad = (n: number) => String(n).padStart(2, '0')

/** Reads a time at the start of the text. Returns the hour (0-23), minute and the rest of the text. */
export function parseLeadingTime(text: string): { hour: number; minute: number; rest: string } | null {
  const m = text.trim().match(/^(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a|p)?\b\.?\s*[-–:]?\s*(.*)$/i)
  if (!m) return null
  let hour = Number(m[1])
  const minute = m[2] ? Number(m[2]) : 0
  const ampm = m[3]?.toLowerCase()
  // A bare number like "3 books" is not a time. Need am/pm or minutes.
  if (!ampm && !m[2]) return null
  if (minute > 59 || hour > 23 || (ampm && (hour < 1 || hour > 12))) return null
  if (ampm?.startsWith('p') && hour < 12) hour += 12
  if (ampm?.startsWith('a') && hour === 12) hour = 0
  return { hour, minute, rest: m[4].trim() }
}

/** An hour-long event at hour:minute on the day, or an all-day event when no time is given. */
export function draftAt(dateKey: string, title: string, hour: number | null, minute = 0, lengthMin = 60): EventDraft {
  const base = { summary: title, description: '', location: '', colorId: '', startDate: dateKey, endDate: dateKey }
  if (hour === null) return { ...base, allDay: true, startTime: '09:00', endTime: '10:00' }
  const end = Math.min(hour * 60 + minute + lengthMin, 23 * 60 + 59)
  return { ...base, allDay: false, startTime: `${pad(hour)}:${pad(minute)}`, endTime: `${pad(Math.floor(end / 60))}:${pad(end % 60)}` }
}

/** "3pm coffee" -> a 3pm event called "coffee". Text without a time becomes an all-day event. */
export function quickDraft(dateKey: string, text: string): EventDraft | null {
  const t = text.trim()
  if (!t) return null
  const time = parseLeadingTime(t)
  if (time) return draftAt(dateKey, time.rest || '(no title)', time.hour, time.minute)
  return draftAt(dateKey, t, null)
}
