// The fill-in page templates. Each one lays out boxes on the 800 x 1040 paper page.

import type { ReactNode } from 'react'
import { MONTHS, WEEKDAYS, fromKey } from '../../lib/date'
import type { DayPage, TemplateId } from '../../lib/store'
import { PlansList, Schedule, type CalProps } from './calendar'
import { BULLETS, Box, BulletLog, Bubbles, Checklist, Cups, HabitTicks, Lines, MoodFaces, Notes, Scale, Stars, fieldsApi, type Patch } from './parts'

export type TemplateProps = CalProps & {
  page: DayPage
  set: Patch
  habits: string[]
}

export type TemplateInfo = {
  id: TemplateId | 'weekly' | 'monthly'
  name: string
  blurb: string
  tone: string
  /** Schematic blocks for the little preview: x, y, w, h (in a 40 x 52 box) and a colour. */
  thumb: [number, number, number, number, string][]
}

const P = '#f2b8c0', S = '#b9d6b4', B = '#f6df94', K = '#b9d8f2', L = '#c9b8e3', E = '#f7c9a8'

export const TEMPLATES: TemplateInfo[] = [
  { id: 'daily', name: 'Daily page', blurb: 'Plans from your calendar, to-dos, top 3, water, sleep and gratitude.', tone: 'pink',
    thumb: [[3, 9, 16, 3, P], [3, 13, 16, 14, '#f7efe4'], [3, 29, 16, 3, S], [3, 33, 16, 15, '#f7efe4'], [21, 9, 16, 3, B], [21, 13, 16, 10, '#f7efe4'], [21, 25, 16, 3, K], [21, 29, 16, 19, '#f7efe4']] },
  { id: 'weekly', name: 'Weekly planner', blurb: 'The whole week with your Google events, quick-add lines, priorities and a habit grid.', tone: 'butter',
    thumb: [[3, 9, 10, 9, B], [14, 9, 23, 9, '#f7efe4'], [3, 19, 10, 9, S], [14, 19, 23, 9, '#f7efe4'], [3, 29, 10, 9, K], [14, 29, 23, 9, '#f7efe4'], [3, 39, 10, 9, L], [14, 39, 23, 9, '#f7efe4']] },
  { id: 'monthly', name: 'Monthly planner', blurb: 'Month grid with events, moods and stickers, plus this month’s focus and habits.', tone: 'sky',
    thumb: [[3, 9, 34, 3, K], ...Array.from({ length: 20 }, (_, i) => [3 + (i % 5) * 7, 13 + Math.floor(i / 5) * 7, 6, 6, i % 4 === 0 ? [P, S, B, K][(i / 4) % 4] : '#f7efe4'] as [number, number, number, number, string]), [3, 42, 34, 6, L]] },
  { id: 'todo', name: 'To-do list', blurb: 'A big tick-off list with pastel rows, and a spot for someday things.', tone: 'sage',
    thumb: Array.from({ length: 9 }, (_, i) => [3, 9 + i * 4.3, 34, 3.4, [P, B, S, K, L][i % 5]] as [number, number, number, number, string]) },
  { id: 'work', name: 'Work schedule', blurb: 'Hour-by-hour day that fills from Google Calendar. Write in an hour to add an event.', tone: 'lav',
    thumb: [[3, 9, 20, 3, P], ...Array.from({ length: 9 }, (_, i) => [3, 13 + i * 4, 20, 3.3, '#f7efe4'] as [number, number, number, number, string]), [25, 9, 12, 3, S], [25, 13, 12, 10, '#f7efe4'], [25, 25, 12, 3, L], [25, 29, 12, 10, '#f7efe4'], [25, 41, 12, 7, B]] },
  { id: 'bullet', name: 'Bullet journal', blurb: 'Daily log with task, event and note bullets, goals, priorities, mood and a win.', tone: 'peach',
    thumb: [[3, 9, 20, 3, E], [3, 13, 20, 20, '#f7efe4'], [25, 9, 12, 3, S], [25, 13, 12, 8, '#f7efe4'], [25, 23, 12, 3, L], [25, 27, 12, 6, '#f7efe4'], [3, 35, 34, 3, B], [3, 39, 16, 9, '#f7efe4'], [21, 39, 16, 9, '#f7efe4']] },
  { id: 'habitmood', name: 'Habits & mood', blurb: 'Mood, energy, sleep, water and your habits, which roll up into the month view.', tone: 'butter',
    thumb: [[3, 9, 34, 8, B], [3, 19, 16, 3, S], [3, 23, 16, 14, '#f7efe4'], [21, 19, 16, 3, K], [21, 23, 16, 6, '#f7efe4'], [21, 31, 16, 6, '#f7efe4'], [3, 39, 34, 9, L]] },
  { id: 'gratitude', name: 'Gratitude & reflection', blurb: 'Rate your day 1 to 10, then gratitude, an affirmation, wins, lessons, tomorrow, a reward and a brain dump.', tone: 'sage',
    thumb: [[3, 9, 34, 4, B], [3, 15, 16, 3, S], [3, 19, 16, 7, '#f7efe4'], [21, 15, 16, 3, L], [21, 19, 16, 7, '#f7efe4'], [3, 28, 16, 3, P], [3, 32, 16, 6, '#f7efe4'], [21, 28, 16, 3, K], [21, 32, 16, 6, '#f7efe4'], [3, 40, 34, 3, E], [3, 44, 34, 5, '#f7efe4']] },
  { id: 'journal', name: 'Free journal', blurb: 'A blank lined, dotted or grid page for writing, drawing and stickers.', tone: 'pink',
    thumb: Array.from({ length: 10 }, (_, i) => [3, 10 + i * 4, 34, 0.6, '#e6dccd'] as [number, number, number, number, string]) },
]

export const DAY_TEMPLATES = TEMPLATES.filter((t) => t.id !== 'weekly' && t.id !== 'monthly') as (TemplateInfo & { id: TemplateId })[]

export function TemplateThumb({ info, size = 80 }: { info: TemplateInfo; size?: number }) {
  return (
    <svg viewBox="0 0 40 52" width={size} height={size * 1.3} className="tthumb" aria-hidden>
      <rect x="0.5" y="0.5" width="39" height="51" rx="2" fill="#fffdf8" stroke="#e3d8c6" />
      <rect x="10" y="3" width="20" height="3" rx="1" fill="#4a3f35" opacity=".75" />
      {info.thumb.map(([x, y, w, h, c], i) => <rect key={i} x={x} y={y} width={w} height={h} rx="0.8" fill={c} />)}
    </svg>
  )
}

function Title({ name, dateKey, children }: { name: string; dateKey: string; children?: ReactNode }) {
  const d = fromKey(dateKey)
  return (
    <header className="ttitle">
      <div>
        <h3>{name}</h3>
        <p className="tdate">{WEEKDAYS[d.getDay()]}, {MONTHS[d.getMonth()]} {d.getDate()}</p>
      </div>
      {children}
    </header>
  )
}

// ---------- the templates ----------

function Daily(p: TemplateProps) {
  const f = fieldsApi(p.page, p.set)
  return (
    <div className="tpl tpl-daily">
      <Title name="Daily page" dateKey={p.dateKey}><MoodFaces page={p.page} set={p.set} size={42} /></Title>
      <div className="tcols">
        <div className="tcol">
          <Box title="today's plans" tone="sky"><PlansList {...p} /></Box>
          <Box title="to-do" tone="pink"><Checklist f={f} name="todo" rows={13} /></Box>
        </div>
        <div className="tcol">
          <Box title="top 3" tone="butter"><Checklist f={f} name="top3" rows={3} placeholder={['the big one', 'the next one', 'a small win']} /></Box>
          <Box title="water" tone="sky"><Cups f={f} name="water" /></Box>
          <Box title="hours of sleep" tone="lav"><Bubbles f={f} name="sleep" options={['< 5', '5–6', '7–8', '9+']} /></Box>
          <Box title="grateful for" tone="sage"><Lines f={f} name="grateful" rows={3} /></Box>
          <Box title="notes" tone="peach"><Notes f={f} name="notes" rows={7} /></Box>
        </div>
      </div>
    </div>
  )
}

const WASH_ROWS = 15
function Todo(p: TemplateProps) {
  const f = fieldsApi(p.page, p.set)
  const list = f.get<{ done?: boolean; text: string }[]>('todo', [])
  const done = list.filter((l) => l.done && l.text).length
  const total = list.filter((l) => l.text).length
  return (
    <div className="tpl tpl-todo">
      <Title name="To-do list" dateKey={p.dateKey}>{total > 0 && <span className="tcount">{done} of {total} done</span>}</Title>
      <Box title="to do" tone="sage"><Checklist f={f} name="todo" rows={WASH_ROWS} washes /></Box>
      <Box title="someday" tone="lav"><Lines f={f} name="someday" rows={3} /></Box>
    </div>
  )
}

function Work(p: TemplateProps) {
  const f = fieldsApi(p.page, p.set)
  return (
    <div className="tpl tpl-work">
      <Title name="Work schedule" dateKey={p.dateKey} />
      <div className="tcols work">
        <Box title="schedule" tone="pink" className="grow-box"><Schedule {...p} f={f} from={6} to={20} /></Box>
        <div className="tcol">
          <Box title="top 3 work priorities" tone="sage"><Checklist f={f} name="workTop3" rows={3} /></Box>
          <Box title="personal to-dos" tone="lav"><Checklist f={f} name="personal" rows={5} /></Box>
          <Box title="notes" tone="butter"><Lines f={f} name="workNotes" rows={9} /></Box>
        </div>
      </div>
    </div>
  )
}

function Bullet(p: TemplateProps) {
  const f = fieldsApi(p.page, p.set)
  return (
    <div className="tpl tpl-bullet">
      <Title name="Bullet journal" dateKey={p.dateKey}>
        <div className="tkey">{BULLETS.map((b) => <span key={b.kind}><b>{b.mark}</b> {b.label}</span>)}</div>
      </Title>
      <div className="tcols bullet">
        <Box title="daily log" tone="peach"><BulletLog f={f} name="log" rows={16} placeholder={['tap a bullet to change it']} /></Box>
        <div className="tcol">
          <Box title="goals" tone="sage"><Lines f={f} name="goals" rows={3} placeholder={['one key action', 'one decision', 'one win']} /></Box>
          <Box title="priorities" tone="lav"><Lines f={f} name="priorities" rows={6} /></Box>
        </div>
      </div>
      <Box title="notes" tone="butter"><Notes f={f} name="notes" rows={3} /></Box>
      <div className="tcols even">
        <Box title="mood" tone="pink"><MoodFaces page={p.page} set={p.set} size={40} /></Box>
        <Box title="focus & win" tone="sky" aside={<Stars f={f} name="focus" max={10} symbol="●" label="Focus" />}>
          <input className="tline" value={f.get('win', '')} placeholder="today's win" onChange={(e) => f.put('win', e.target.value)} />
        </Box>
      </div>
    </div>
  )
}

function HabitMood(p: TemplateProps) {
  const f = fieldsApi(p.page, p.set)
  return (
    <div className="tpl tpl-habitmood">
      <Title name="Habits & mood" dateKey={p.dateKey} />
      <Box title="how I feel" tone="butter" className="center"><MoodFaces page={p.page} set={p.set} size={64} /></Box>
      <div className="tcols">
        <div className="tcol">
          <Box title="habits" tone="sage"><HabitTicks page={p.page} set={p.set} habits={p.habits} /></Box>
          <Box title="grateful for" tone="pink"><Lines f={f} name="grateful" rows={3} /></Box>
        </div>
        <div className="tcol">
          <Box title="energy" tone="peach"><Stars f={f} name="energy" label="Energy" /></Box>
          <Box title="hours of sleep" tone="lav"><Bubbles f={f} name="sleep" options={['< 5', '5–6', '7–8', '9+']} /></Box>
          <Box title="water" tone="sky"><Cups f={f} name="water" /></Box>
          <Box title="productivity" tone="butter"><Stars f={f} name="productivity" label="Productivity" /></Box>
        </div>
      </div>
      <Box title="one good thing" tone="lav"><Notes f={f} name="goodThing" rows={7} /></Box>
    </div>
  )
}

function Gratitude(p: TemplateProps) {
  const f = fieldsApi(p.page, p.set)
  return (
    <div className="tpl tpl-gratitude">
      <Title name="Gratitude & reflection" dateKey={p.dateKey}><MoodFaces page={p.page} set={p.set} size={40} /></Title>
      <Box title="rate my day" tone="butter" aside={<span className="tscore">{f.get<number>('rating', 0) || '–'} / 10</span>}>
        <Scale f={f} name="rating" label="Day rating" />
      </Box>
      <div className="tcols even">
        <div className="tcol">
          <Box title="grateful for" tone="sage"><Lines f={f} name="grateful" rows={3} /></Box>
          <Box title="excited about" tone="pink"><Lines f={f} name="excited" rows={2} /></Box>
          <Box title="wins of the day" tone="butter"><Lines f={f} name="wins" rows={3} /></Box>
        </div>
        <div className="tcol">
          <Box title="affirmation" tone="lav"><Notes f={f} name="affirmation" rows={2} placeholder="I am…" /></Box>
          <Box title="I'll make today great by" tone="sky"><Lines f={f} name="makeGreat" rows={2} /></Box>
          <Box title="what I learned" tone="peach"><Lines f={f} name="learned" rows={3} /></Box>
        </div>
      </div>
      <div className="tcols even">
        <Box title="looking forward to tomorrow" tone="sky"><Lines f={f} name="tomorrow" rows={2} /></Box>
        <Box title="my reward" tone="pink"><Lines f={f} name="reward" rows={2} placeholder={['a treat for a good day']} /></Box>
      </div>
      <Box title="brain dump" tone="lav" className="grow-box"><Notes f={f} name="brainDump" rows={6} /></Box>
    </div>
  )
}

const BODIES: Record<Exclude<TemplateId, 'journal'>, (p: TemplateProps) => ReactNode> = {
  daily: Daily,
  todo: Todo,
  work: Work,
  bullet: Bullet,
  habitmood: HabitMood,
  gratitude: Gratitude,
}

/** The template's boxes, or null for the free journal page. */
export function TemplateBody(p: TemplateProps & { id: TemplateId }) {
  if (p.id === 'journal') return null
  const Body = BODIES[p.id]
  return Body ? <Body {...p} /> : null
}
