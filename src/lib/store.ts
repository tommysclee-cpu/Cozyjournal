// Journal pages and settings, saved on this device in IndexedDB.

import { createStore, entries as idbEntries, get as idbGet, set as idbSet, setMany as idbSetMany, getMany as idbGetMany, type UseStore } from 'idb-keyval'

// IndexedDB, or plain memory where the browser blocks it (some private or embedded views).
let db: UseStore | null = null
try { db = createStore('cozy-journal', 'kv') } catch { db = null }
const mem = new Map<IDBValidKey, unknown>()
let useMem = !db
async function safe<T>(run: () => Promise<T>, fallback: () => T): Promise<T> {
  if (useMem) return fallback()
  try { return await run() } catch { useMem = true; return fallback() }
}
const get = <T,>(k: IDBValidKey, _s?: unknown) => safe(() => idbGet<T>(k, db!), () => mem.get(k) as T | undefined)
const set = (k: IDBValidKey, v: unknown, _s?: unknown) => safe(() => idbSet(k, v, db!), () => { mem.set(k, v) })
const getMany = <T,>(ks: IDBValidKey[], _s?: unknown) => safe(() => idbGetMany<T>(ks, db!), () => ks.map((k) => mem.get(k) as T))
const setMany = (pairs: [IDBValidKey, unknown][], _s?: unknown) => safe(() => idbSetMany(pairs, db!), () => { pairs.forEach(([k, v]) => mem.set(k, v)) })
const entries = (_s?: unknown) => safe(() => idbEntries(db!), () => [...mem.entries()])

export type Tool = 'pen' | 'marker' | 'highlighter'
export type Stroke = { tool: Tool; color: string; width: number; points: number[] } // x, y, pressure triplets
export type PlacedSticker = { uid: string; sticker: string; x: number; y: number; scale: number; rotate: number }
export type Paper = 'dots' | 'lines' | 'grid' | 'plain'

export type DayPage = {
  text: string
  mood: number | null
  habits: Record<string, boolean>
  strokes: Stroke[]
  stickers: PlacedSticker[]
  paper: Paper
}

export type MonthPage = { focus: string[]; note: string }

export type Settings = {
  clientId: string
  weekStartsOn: 0 | 1
  habits: string[]
  googleConnectedOnce: boolean
}

export const emptyDay = (): DayPage => ({ text: '', mood: null, habits: {}, strokes: [], stickers: [], paper: 'lines' })
export const emptyMonth = (): MonthPage => ({ focus: ['', '', '', '', ''], note: '' })

const defaultSettings: Settings = {
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  weekStartsOn: 0,
  habits: ['Water', 'Move', 'Read', 'Journal', 'Sleep 8h'],
  googleConnectedOnce: false,
}

export async function loadDay(key: string): Promise<DayPage> {
  return { ...emptyDay(), ...((await get<DayPage>(`day:${key}`, db)) || {}) }
}

export async function loadDays(keys: string[]): Promise<Record<string, DayPage | undefined>> {
  const vals = await getMany<DayPage | undefined>(keys.map((k) => `day:${k}`), db)
  return Object.fromEntries(keys.map((k, i) => [k, vals[i]]))
}

export function saveDay(key: string, page: DayPage) {
  return set(`day:${key}`, page, db)
}

export async function loadMonth(key: string): Promise<MonthPage> {
  return { ...emptyMonth(), ...((await get<MonthPage>(`month:${key}`, db)) || {}) }
}

export function saveMonth(key: string, page: MonthPage) {
  return set(`month:${key}`, page, db)
}

export async function loadSettings(): Promise<Settings> {
  const s = (await get<Settings>('settings', db)) || {}
  const merged = { ...defaultSettings, ...s }
  if (!merged.clientId) merged.clientId = defaultSettings.clientId
  return merged
}

export function saveSettings(s: Settings) {
  return set('settings', s, db)
}

/** Everything as one JSON file, for backups. */
export async function exportAll(): Promise<string> {
  const all = await entries(db)
  return JSON.stringify({ app: 'cozy-journal', version: 1, exportedAt: new Date().toISOString(), data: Object.fromEntries(all) })
}

export async function importAll(json: string): Promise<number> {
  const parsed = JSON.parse(json)
  if (parsed?.app !== 'cozy-journal' || typeof parsed.data !== 'object') throw new Error('This is not a Cozy Journal backup file.')
  const pairs = Object.entries(parsed.data as Record<string, unknown>)
  await setMany(pairs as [IDBValidKey, unknown][], db)
  return pairs.length
}

/** Ask the browser not to clear our data when space runs low. */
export function askPersistentStorage() {
  navigator.storage?.persist?.().catch(() => {})
}
