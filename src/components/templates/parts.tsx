// Building blocks for the fill-in templates: boxes, checklists, mood faces, stars and bubbles.
// Every text box is a real input, so you can type, or write in it with the Apple Pencil (Scribble turns it into text).

import type { ReactNode } from 'react'
import type { DayPage, Fields, Line } from '../../lib/store'
import { MOODS } from '../../lib/stickers'

export type Patch = (patch: Partial<DayPage>) => void

/** Read and change one named value inside page.fields. */
export function fieldsApi(page: DayPage, set: Patch) {
  const fields: Fields = page.fields || {}
  return {
    get: <T,>(name: string, fallback: T): T => (fields[name] as T) ?? fallback,
    put: (name: string, value: Fields[string]) => set({ fields: { ...fields, [name]: value } }),
  }
}
export type FieldsApi = ReturnType<typeof fieldsApi>

/** A section with a washi-tape label. */
export function Box({ title, tone = 'pink', className = '', children, aside }: { title: string; tone?: Tone; className?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className={`tbox tone-${tone} ${className}`}>
      <h4 className="tlabel"><span>{title}</span>{aside}</h4>
      {children}
    </section>
  )
}
export type Tone = 'pink' | 'sage' | 'butter' | 'sky' | 'lav' | 'peach'

function lines(f: FieldsApi, name: string, rows: number): Line[] {
  const saved = f.get<Line[]>(name, [])
  return Array.from({ length: rows }, (_, i) => saved[i] || { text: '' })
}

function putLine(f: FieldsApi, name: string, rows: number, i: number, line: Line) {
  const all = lines(f, name, rows)
  all[i] = line
  f.put(name, all)
}

/** Rows with a tick box and a line to write on. */
export function Checklist({ f, name, rows, placeholder = [], washes = false }: { f: FieldsApi; name: string; rows: number; placeholder?: string[]; washes?: boolean }) {
  const all = lines(f, name, rows)
  return (
    <ul className={`tlist checks ${washes ? 'washes' : ''}`}>
      {all.map((l, i) => (
        <li key={i} className={l.done ? 'done' : ''}>
          <button
            type="button"
            className={`tick ${l.done ? 'on' : ''}`}
            aria-pressed={!!l.done}
            aria-label={l.done ? 'Mark not done' : 'Mark done'}
            onClick={() => putLine(f, name, rows, i, { ...l, done: !l.done })}
          >{l.done ? '✓' : ''}</button>
          <input
            value={l.text}
            placeholder={placeholder[i] || ''}
            onChange={(e) => putLine(f, name, rows, i, { ...l, text: e.target.value })}
          />
        </li>
      ))}
    </ul>
  )
}

/** Plain lines with a small dot. */
export function Lines({ f, name, rows, placeholder = [], dot = true }: { f: FieldsApi; name: string; rows: number; placeholder?: string[]; dot?: boolean }) {
  const all = lines(f, name, rows)
  return (
    <ul className={`tlist ${dot ? 'dots' : ''}`}>
      {all.map((l, i) => (
        <li key={i}>
          <input value={l.text} placeholder={placeholder[i] || ''} onChange={(e) => putLine(f, name, rows, i, { ...l, text: e.target.value })} />
        </li>
      ))}
    </ul>
  )
}

/** Bullet journal log: tap the bullet to switch between task, done, moved, event and note. */
export const BULLETS: { kind: string; mark: string; label: string }[] = [
  { kind: 'task', mark: '•', label: 'task' },
  { kind: 'done', mark: '×', label: 'done' },
  { kind: 'moved', mark: '›', label: 'moved' },
  { kind: 'event', mark: '○', label: 'event' },
  { kind: 'note', mark: '–', label: 'note' },
]
export function BulletLog({ f, name, rows, placeholder = [] }: { f: FieldsApi; name: string; rows: number; placeholder?: string[] }) {
  const all = lines(f, name, rows)
  return (
    <ul className="tlist bullets">
      {all.map((l, i) => {
        const idx = Math.max(0, BULLETS.findIndex((b) => b.kind === (l.kind || 'task')))
        const b = BULLETS[idx]
        return (
          <li key={i} className={`b-${b.kind}`}>
            <button
              type="button"
              className="bullet"
              aria-label={`${b.label}: tap to change`}
              title={`${b.label} (tap to change)`}
              onClick={() => putLine(f, name, rows, i, { ...l, kind: BULLETS[(idx + 1) % BULLETS.length].kind })}
            >{b.mark}</button>
            <input value={l.text} placeholder={placeholder[i] || ''} onChange={(e) => putLine(f, name, rows, i, { ...l, text: e.target.value })} />
          </li>
        )
      })}
    </ul>
  )
}

/** A lined writing area. */
export function Notes({ f, name, rows = 4, placeholder = '' }: { f: FieldsApi; name: string; rows?: number; placeholder?: string }) {
  return (
    <textarea
      className="tnotes"
      style={{ height: rows * 30 + 4 }}
      value={f.get(name, '')}
      placeholder={placeholder}
      onChange={(e) => f.put(name, e.target.value)}
    />
  )
}

/** The five mood faces. Writes the day's mood, so it shows on the month and week too. */
export function MoodFaces({ page, set, size = 46 }: { page: DayPage; set: Patch; size?: number }) {
  return (
    <div className="tmoods">
      {MOODS.map((m) => (
        <button
          key={m.value}
          type="button"
          className={`mood ${page.mood === m.value ? 'on' : ''}`}
          onClick={() => set({ mood: page.mood === m.value ? null : m.value })}
          aria-label={m.label}
          title={m.label}
        >
          <svg viewBox="0 0 100 100" width={size} height={size}>
            <circle cx="50" cy="50" r="40" fill={m.color} stroke="#4a3f35" strokeWidth="4" />
            <circle cx="38" cy="44" r="4" fill="#4a3f35" />
            <circle cx="62" cy="44" r="4" fill="#4a3f35" />
            <path d={m.face} fill={m.value === 5 ? '#fff' : 'none'} stroke="#4a3f35" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </button>
      ))}
    </div>
  )
}

/** A row of tappable stars (or any symbol). */
export function Stars({ f, name, max = 5, symbol = '★', label }: { f: FieldsApi; name: string; max?: number; symbol?: string; label: string }) {
  const v = f.get<number>(name, 0)
  return (
    <div className="tstars" role="group" aria-label={label}>
      {Array.from({ length: max }, (_, i) => (
        <button key={i} type="button" className={i < v ? 'on' : ''} aria-label={`${label} ${i + 1} of ${max}`} onClick={() => f.put(name, v === i + 1 ? 0 : i + 1)}>{symbol}</button>
      ))}
    </div>
  )
}

/** Cloud-shaped bubbles: pick one. */
export function Bubbles({ f, name, options }: { f: FieldsApi; name: string; options: string[] }) {
  const v = f.get<string>(name, '')
  return (
    <div className="tbubbles">
      {options.map((o) => (
        <button key={o} type="button" className={v === o ? 'on' : ''} aria-pressed={v === o} onClick={() => f.put(name, v === o ? '' : o)}>{o}</button>
      ))}
    </div>
  )
}

/** A 1 to N rating as a row of numbered circles. Tap the chosen one again to clear it. */
export function Scale({ f, name, max = 10, label }: { f: FieldsApi; name: string; max?: number; label: string }) {
  const v = f.get<number>(name, 0)
  return (
    <div className="tscale" role="group" aria-label={label}>
      {Array.from({ length: max }, (_, i) => (
        <button key={i} type="button" className={i + 1 === v ? 'on' : i + 1 < v ? 'below' : ''} aria-pressed={i + 1 === v} aria-label={`${label} ${i + 1} of ${max}`} onClick={() => f.put(name, v === i + 1 ? 0 : i + 1)}>{i + 1}</button>
      ))}
    </div>
  )
}

/** Water glasses to tick off. */
export function Cups({ f, name, count = 8 }: { f: FieldsApi; name: string; count?: number }) {
  const v = f.get<number>(name, 0)
  return (
    <div className="tcups" role="group" aria-label="Glasses of water">
      {Array.from({ length: count }, (_, i) => (
        <button key={i} type="button" className={i < v ? 'on' : ''} aria-label={`${i + 1} glasses`} onClick={() => f.put(name, v === i + 1 ? i : i + 1)}>
          <svg viewBox="0 0 24 30" width="22" height="28"><path d="M3 3 h18 l-2.5 24 h-13z" fill={i < v ? '#b9d8f2' : '#fff'} stroke="#4a3f35" strokeWidth="1.8" strokeLinejoin="round" /></svg>
        </button>
      ))}
    </div>
  )
}

/** The habits from Settings, ticked per day. Shared with the habit tracker on the month and week. */
export function HabitTicks({ page, set, habits }: { page: DayPage; set: Patch; habits: string[] }) {
  if (!habits.length) return <p className="tiny">Add habits in Settings to track them here.</p>
  return (
    <ul className="tlist checks">
      {habits.map((h) => {
        const done = !!page.habits[h]
        return (
          <li key={h} className={done ? 'done' : ''}>
            <button type="button" className={`tick ${done ? 'on' : ''}`} aria-pressed={done} aria-label={h} onClick={() => set({ habits: { ...page.habits, [h]: !done } })}>{done ? '✓' : ''}</button>
            <span className="habit-label">{h}</span>
          </li>
        )
      })}
    </ul>
  )
}
