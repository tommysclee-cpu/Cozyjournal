// Journal pages and settings, saved on this device in IndexedDB.

import { DEFAULT_GOOGLE_CLIENT_ID } from '../config'
import { createStore, clear as idbClear, entries as idbEntries, get as idbGet, setMany as idbSetMany, getMany as idbGetMany, type UseStore } from 'idb-keyval'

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
const getMany = <T,>(ks: IDBValidKey[], _s?: unknown) => safe(() => idbGetMany<T>(ks, db!), () => ks.map((k) => mem.get(k) as T))
const setMany = (pairs: [IDBValidKey, unknown][], _s?: unknown) => safe(() => idbSetMany(pairs, db!), () => { pairs.forEach(([k, v]) => mem.set(k, v)) })
const entries = (_s?: unknown) => safe(() => idbEntries(db!), () => [...mem.entries()])

// ---------- change tracking (for cloud sync) ----------

type WriteListener = (key: string) => void
const writeListeners = new Set<WriteListener>()
/** Called with the key of every journal item saved on this device. */
export function onLocalWrite(fn: WriteListener) {
  writeListeners.add(fn)
  return () => { writeListeners.delete(fn) }
}

/** Save an item and stamp when it changed, so the newest copy wins when devices sync. */
async function writeLocal(key: string, value: unknown) {
  await setMany([[key, value], [`stamp:${key}`, Date.now()]])
  writeListeners.forEach((fn) => fn(key))
}

export async function readItem(key: string): Promise<{ value: unknown; stamp: number }> {
  const [value, stamp] = await getMany<unknown>([key, `stamp:${key}`])
  return { value, stamp: (stamp as number) || 0 }
}

/** Store a copy that came from another device, if it is newer than ours. Returns true if it was. */
export async function applyRemote(key: string, value: unknown, stamp: number): Promise<boolean> {
  const local = ((await get<number>(`stamp:${key}`)) || 0)
  if (local >= stamp) return false
  await setMany([[key, value], [`stamp:${key}`, stamp]])
  return true
}

/** Every syncable item: day pages, month pages and settings. */
export async function allItemKeys(): Promise<string[]> {
  const all = await entries()
  return all.map(([k]) => String(k)).filter((k) => k.startsWith('day:') || k.startsWith('week:') || k.startsWith('month:') || k === 'settings')
}

export type Tool = 'pen' | 'marker' | 'highlighter'
export type Stroke = { tool: Tool; color: string; width: number; points: number[] } // x, y, pressure triplets
export type PlacedSticker = { uid: string; sticker: string; x: number; y: number; scale: number; rotate: number }
export type Paper = 'dots' | 'lines' | 'grid' | 'plain'

/** How a day page is laid out: a free journal page, or one of the fill-in templates. */
export type TemplateId = 'journal' | 'daily' | 'todo' | 'work' | 'bullet' | 'habitmood' | 'gratitude'

/** A line on a template: text and whether it is ticked (or, for bullet journal, its bullet kind). */
export type Line = { text: string; done?: boolean; kind?: string }

/** What is written into a template's boxes. Every template uses only the parts it needs. */
export type Fields = Record<string, string | number | boolean | Line[] | Record<string, string> | null | undefined>

export type DayPage = {
  template?: TemplateId
  fields?: Fields
  text: string
  mood: number | null
  habits: Record<string, boolean>
  strokes: Stroke[]
  stickers: PlacedSticker[]
  paper: Paper
}

export type MonthPage = { focus: string[]; note: string }
export type WeekPage = { priorities: string[]; note: string }

export type Settings = {
  clientId: string
  weekStartsOn: 0 | 1
  habits: string[]
  googleConnectedOnce: boolean
  /** The page style a new day starts with. */
  defaultTemplate?: TemplateId
}

export const emptyDay = (): DayPage => ({ fields: {}, text: '', mood: null, habits: {}, strokes: [], stickers: [], paper: 'lines' })
export const emptyWeek = (): WeekPage => ({ priorities: ['', '', ''], note: '' })
export const emptyMonth = (): MonthPage => ({ focus: ['', '', '', '', ''], note: '' })

const defaultSettings: Settings = {
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID,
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
  return writeLocal(`day:${key}`, page)
}

/** weekKey is the first day of the week, "YYYY-MM-DD". */
export async function loadWeek(weekKey: string): Promise<WeekPage> {
  return { ...emptyWeek(), ...((await get<WeekPage>(`week:${weekKey}`)) || {}) }
}

export function saveWeek(weekKey: string, page: WeekPage) {
  return writeLocal(`week:${weekKey}`, page)
}

export async function loadMonth(key: string): Promise<MonthPage> {
  return { ...emptyMonth(), ...((await get<MonthPage>(`month:${key}`, db)) || {}) }
}

export function saveMonth(key: string, page: MonthPage) {
  return writeLocal(`month:${key}`, page)
}

export async function loadSettings(): Promise<Settings> {
  const s = (await get<Settings>('settings', db)) || {}
  const merged = { ...defaultSettings, ...s }
  if (!merged.clientId) merged.clientId = defaultSettings.clientId
  return merged
}

export function saveSettings(s: Settings) {
  return writeLocal('settings', s)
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

/** Remove every journal page and setting from this device (used when someone signs out of a shared device). */
export async function clearLocal() {
  await safe(() => idbClear(db!), () => { mem.clear() })
}

/** Ask the browser not to clear our data when space runs low. */
export function askPersistentStorage() {
  navigator.storage?.persist?.().catch(() => {})
}
