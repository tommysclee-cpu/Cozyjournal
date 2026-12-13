// Journal sync across devices through Supabase.
// The device stays the main copy: every save lands locally first, then goes up to Supabase.
// Other devices pull changes; for each page the most recently edited copy wins.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_SUPABASE_KEY, DEFAULT_SUPABASE_URL } from '../config'
import { allItemKeys, applyRemote, clearLocal, onLocalWrite, readItem } from './store'
import { forgetToken } from './google'

const CONFIG_KEY = 'cozy.cloud'
const DIRTY_KEY = 'cozy.cloudDirty'
const CURSOR_KEY = 'cozy.cloudCursor'
// Whose pages are on this device: the account that last synced here.
const OWNER_KEY = 'cozy.deviceOwner'
const OWNER_EMAIL_KEY = 'cozy.deviceOwnerEmail'
const TABLE = 'journal_items'
const EVERY_MS = 60_000

export type CloudConfig = { url: string; anonKey: string }
export type CloudStatus = {
  configured: boolean
  email: string | null
  state: 'off' | 'idle' | 'syncing' | 'error' | 'offline'
  message: string
  lastSynced: Date | null
  /** True once we know whether someone is signed in. */
  authReady: boolean
  /** How the signed-in person signed in: 'google' or 'email'. */
  provider: string | null
  /**
   * Set when a different account signs in on a device that holds another account's pages.
   * Sync waits until the person picks what to do (see resolveSwitch).
   */
  switchFrom: string | null
}

type Row = { key: string; value: unknown; stamp: number; updated_at: string }

let client: SupabaseClient | null = null
let userId: string | null = null
let status: CloudStatus = { configured: false, email: null, state: 'off', message: '', lastSynced: null, authReady: false, provider: null, switchFrom: null }
let paused = false
const listeners = new Set<(s: CloudStatus) => void>()
let pushTimer: number | undefined
let running: Promise<void> | null = null
let again = false

function setStatus(patch: Partial<CloudStatus>) {
  status = { ...status, ...patch }
  listeners.forEach((fn) => fn(status))
}

export function subscribeCloud(fn: (s: CloudStatus) => void) {
  listeners.add(fn)
  fn(status)
  return () => { listeners.delete(fn) }
}

// ---------- config ----------

export function loadCloudConfig(): CloudConfig {
  let saved: Partial<CloudConfig> = {}
  try { saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}') } catch { /* ignore */ }
  return {
    url: saved.url || import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL,
    anonKey: saved.anonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_KEY,
  }
}

export function saveCloudConfig(c: CloudConfig) {
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(c)) } catch { /* ignore */ }
  connectClient(c)
}

function connectClient(c: CloudConfig) {
  client = null
  userId = null
  if (!c.url || !c.anonKey) {
    setStatus({ configured: false, email: null, state: 'off', message: '', authReady: true })
    return
  }
  try {
    client = createClient(c.url.trim(), c.anonKey.trim(), {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'cozy.supabaseAuth' },
    })
  } catch (e) {
    setStatus({ configured: false, state: 'error', message: (e as Error).message, authReady: true })
    return
  }
  setStatus({ configured: true })
  client.auth.onAuthStateChange((_event, session) => {
    const user = session?.user
    const id = user?.id ?? null
    const changed = id !== userId
    userId = id
    const provider = (user?.app_metadata?.provider as string | undefined) ?? null
    setStatus({ authReady: true, email: user?.email ?? null, provider, state: id ? status.state === 'off' ? 'idle' : status.state : 'off' })
    if (!id || !changed) return
    // Supabase calls this from inside its own lock: start the sync after it returns.
    window.setTimeout(() => void claimDevice(id, user?.email ?? ''), 0)
  })
  // Clean the sign-in code out of the address bar after coming back from Google.
  if (/[?&]code=/.test(window.location.search)) {
    void client.auth.getSession().finally(() => {
      const url = new URL(window.location.href)
      url.searchParams.delete('code')
      window.history.replaceState(null, '', url.pathname + url.search + url.hash)
    })
  }
}

// ---------- whose pages are on this device ----------

function owner() {
  try { return localStorage.getItem(OWNER_KEY) } catch { return null }
}
function setOwner(id: string, email: string) {
  try { localStorage.setItem(OWNER_KEY, id); localStorage.setItem(OWNER_EMAIL_KEY, email) } catch { /* ignore */ }
}

async function claimDevice(id: string, email: string) {
  const prev = owner()
  if (prev && prev !== id) {
    // Someone else's pages are here. Don't mix them into this account without asking.
    paused = true
    let prevEmail = ''
    try { prevEmail = localStorage.getItem(OWNER_EMAIL_KEY) || '' } catch { /* ignore */ }
    setStatus({ switchFrom: prevEmail || 'another account', state: 'idle' })
    return
  }
  paused = false
  setOwner(id, email)
  await firstSync()
}

/**
 * After a different account signed in on this device:
 * 'merge' copies the pages already here into the new account; 'fresh' removes them from this device
 * (they stay safe in the other account) and loads the new account's pages.
 */
export async function resolveSwitch(choice: 'merge' | 'fresh') {
  if (!userId) return
  if (choice === 'fresh') {
    if (dirty().size) throw new Error(`Some changes on this device haven't synced to ${status.switchFrom} yet. Sign back in to that account first so nothing is lost, or copy them into this account.`)
    await clearLocal()
    forgetToken()
    try { localStorage.removeItem(`cozy.cloudSeeded.${userId}`); localStorage.removeItem(`${CURSOR_KEY}.${userId}`) } catch { /* ignore */ }
  } else {
    try { localStorage.removeItem(`cozy.cloudSeeded.${userId}`) } catch { /* ignore */ }
  }
  paused = false
  setOwner(userId, status.email || '')
  setStatus({ switchFrom: null })
  await firstSync()
  if (choice === 'fresh') window.location.reload()
}

// ---------- dirty queue ----------

function dirty(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(DIRTY_KEY) || '[]')) } catch { return new Set() }
}
function saveDirty(s: Set<string>) {
  try { localStorage.setItem(DIRTY_KEY, JSON.stringify([...s])) } catch { /* ignore */ }
}

function markDirty(key: string) {
  const d = dirty()
  d.add(key)
  saveDirty(d)
  window.clearTimeout(pushTimer)
  pushTimer = window.setTimeout(() => void syncNow(), 1500)
}

// ---------- sync ----------

async function firstSync() {
  // A device's first sync sends everything it has; the server keeps whichever copy is newer.
  const flag = `cozy.cloudSeeded.${userId}`
  if (!localStorage.getItem(flag)) {
    const d = dirty()
    for (const k of await allItemKeys()) d.add(k)
    saveDirty(d)
    try { localStorage.setItem(flag, '1') } catch { /* ignore */ }
  }
  await syncNow()
}

/** Pull changes from other devices, then push ours. Safe to call any time. */
export function syncNow(): Promise<void> {
  if (!client || !userId || paused) return Promise.resolve()
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      if (!navigator.onLine) {
        setStatus({ state: 'offline', message: 'Offline. Your pages are saved here and will sync later.' })
        break
      }
      setStatus({ state: 'syncing', message: '' })
      try {
        await pull()
        await push()
        setStatus({ state: 'idle', message: '', lastSynced: new Date() })
      } catch (e) {
        setStatus({ state: 'error', message: (e as Error).message || 'Journal sync failed.' })
        break
      }
    } while (again)
  })().finally(() => { running = null })
  return running
}

async function pull() {
  const cursorKey = `${CURSOR_KEY}.${userId}`
  const cursor = localStorage.getItem(cursorKey) || '1970-01-01T00:00:00Z'
  // Look a little further back than the last pull, in case two saves landed at the same moment.
  const since = new Date(new Date(cursor).getTime() - 5000).toISOString()
  const changed: string[] = []
  let newest = cursor
  let from = 0
  const PAGE = 200
  for (;;) {
    const { data, error } = await client!
      .from(TABLE)
      .select('key, value, stamp, updated_at')
      .gt('updated_at', since)
      .order('updated_at', { ascending: true })
      .range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    const rows = (data || []) as Row[]
    for (const r of rows) {
      if (dirty().has(r.key)) {
        // We have unsent edits: keep ours if they are newer, push decides.
        const mine = await readItem(r.key)
        if (mine.stamp >= r.stamp) continue
      }
      if (await applyRemote(r.key, r.value, Number(r.stamp))) changed.push(r.key)
      if (r.updated_at > newest) newest = r.updated_at
    }
    if (rows.length < PAGE) break
    from += PAGE
  }
  try { localStorage.setItem(cursorKey, newest) } catch { /* ignore */ }
  if (changed.length) window.dispatchEvent(new CustomEvent('cozy:remote-change', { detail: changed }))
}

async function push() {
  const d = dirty()
  if (!d.size) return
  const keys = [...d]
  const rows: { key: string; value: unknown; stamp: number }[] = []
  for (const key of keys) {
    const { value, stamp } = await readItem(key)
    if (value !== undefined) rows.push({ key, value, stamp: stamp || Date.now() })
  }
  for (let i = 0; i < rows.length; i += 50) {
    const { error } = await client!.from(TABLE).upsert(rows.slice(i, i + 50), { onConflict: 'user_id,key' })
    if (error) throw new Error(error.message)
  }
  const left = dirty()
  for (const k of keys) left.delete(k)
  // Keys edited again while we were sending stay queued.
  saveDirty(left)
}

// ---------- account ----------

export async function signIn(email: string, password: string) {
  if (!client) throw new Error('Add your Supabase URL and key first.')
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message)
}

export async function signUp(email: string, password: string): Promise<string> {
  if (!client) throw new Error('Add your Supabase URL and key first.')
  const { data, error } = await client.auth.signUp({ email, password })
  if (error) throw new Error(error.message)
  return data.session ? 'Account created. Syncing now.' : 'Check your email to confirm the account, then sign in here.'
}

/** Sign in with Google. The browser goes to Google and comes back to the app signed in. */
export async function signInWithGoogle() {
  if (!client) throw new Error('Journal sync is not set up.')
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + window.location.pathname, queryParams: { prompt: 'select_account' } },
  })
  if (error) throw new Error(error.message)
}

/**
 * Sign out. With clearDevice, everything is synced first and then removed from this device,
 * so the next person on a shared iPad starts with an empty journal.
 */
export async function signOut(clearDevice = false) {
  if (clearDevice && !paused) {
    await syncNow()
    if (status.state === 'error' || status.state === 'offline' || dirty().size) {
      throw new Error('Could not finish syncing, so your pages were kept on this device. Try again when you are online.')
    }
  }
  await client?.auth.signOut()
  setStatus({ email: null, provider: null, state: 'off', switchFrom: null })
  paused = false
  if (clearDevice) {
    await clearLocal()
    forgetToken(true)
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('cozy.') && k !== CONFIG_KEY) localStorage.removeItem(k)
    } catch { /* ignore */ }
    window.location.reload()
  }
}

// ---------- start ----------

let started = false
export function startCloud() {
  if (started) return
  started = true
  connectClient(loadCloudConfig())
  onLocalWrite((key) => { if (client && userId) markDirty(key); else { const d = dirty(); d.add(key); saveDirty(d) } })
  const tick = () => { if (document.visibilityState === 'visible') void syncNow() }
  window.setInterval(tick, EVERY_MS)
  document.addEventListener('visibilitychange', tick)
  window.addEventListener('online', tick)
}
