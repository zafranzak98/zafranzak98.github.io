import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'

// Calendar (Zafran, 6 Dec 17:54): a month view like the Mac Calendar app. Today is highlighted, and the
// arrows move between months. Weeks start on Monday (UK).
// Events (Zafran, 11 Dec): an interactive mock-up. Visitors click a day to add an event, and click an event
// to change or delete it. Events live only in this page's memory, like Stickies: nothing is saved or sent
// anywhere, and a refresh clears them. They stay while the window is closed and opened again.

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

export const CALENDARS = [
  { key: 'work', label: 'Work', colour: '#1f6fd6' },
  { key: 'personal', label: 'Personal', colour: '#2f9e44' },
  { key: 'shoots', label: 'Shoots', colour: '#8e44ad' },
  { key: 'deadlines', label: 'Deadlines', colour: '#e8590c' },
] as const
type CalendarKey = (typeof CALENDARS)[number]['key']
export type CalEvent = { id: number; date: string; title: string; allDay: boolean; start: string; end: string; cal: CalendarKey }
type Draft = Omit<CalEvent, 'id'> & { id: number | null }

const MAX_SHOWN = 2 // events shown in a day cell before "+N more"
const pad = (n: number) => String(n).padStart(2, '0')
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const longDate = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const colourOf = (cal: CalendarKey) => CALENDARS.find((c) => c.key === cal)?.colour ?? CALENDARS[0].colour
const byTime = (a: CalEvent, b: CalEvent) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start) || a.id - b.id
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const fromMin = (n: number) => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`

// Page memory: kept outside the window so events survive closing and reopening it, cleared by a refresh.
let memory: CalEvent[] = []

// The 6 weeks shown for a month: from the Monday on or before the 1st.
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1)
  const back = (first.getDay() + 6) % 7 // days since Monday
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - back + i))
}

function useToday() {
  const [today, setToday] = useState(() => new Date())
  useEffect(() => {
    // Moves on at midnight if the page stays open.
    const t = setInterval(() => setToday((d) => (sameDay(d, new Date()) ? d : new Date())), 60_000)
    return () => clearInterval(t)
  }, [])
  return today
}

export function CalendarBody() {
  const today = useToday()
  const [shown, setShown] = useState(() => ({ year: today.getFullYear(), month: today.getMonth() }))
  const [events, setEventsState] = useState<CalEvent[]>(memory)
  const [draft, setDraft] = useState<Draft | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const setEvents = (next: CalEvent[]) => { memory = next; setEventsState(next) }

  const go = (step: number) => setShown(({ year, month }) => {
    const d = new Date(year, month + step, 1)
    return { year: d.getFullYear(), month: d.getMonth() }
  })
  const title = new Date(shown.year, shown.month, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const monthName = new Date(shown.year, shown.month, 1).toLocaleDateString('en-GB', { month: 'long' })
  const yearText = String(shown.year)
  const days = monthGrid(shown.year, shown.month)
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7))
  const onThisMonth = shown.year === today.getFullYear() && shown.month === today.getMonth()
  const onDay = (k: string) => events.filter((e) => e.date === k).sort(byTime)

  const openNew = (date: string) => {
    opener.current = document.activeElement as HTMLElement | null
    setDraft({ id: null, date, title: '', allDay: false, start: '10:00', end: '11:00', cal: 'work' })
  }
  const openEdit = (ev: CalEvent) => {
    opener.current = document.activeElement as HTMLElement | null
    setDraft({ ...ev })
  }
  const close = () => {
    setDraft(null)
    // Back to the day or event that opened the editor, if it is still there.
    requestAnimationFrame(() => opener.current?.isConnected && opener.current.focus())
  }
  const save = (d: Draft) => {
    let { start, end } = d
    if (!d.allDay && toMin(end) <= toMin(start)) end = fromMin(Math.min(toMin(start) + 60, 23 * 60 + 59))
    const clean = { ...d, title: d.title.trim() || 'New Event', start, end }
    if (clean.id === null) {
      const id = Math.max(0, ...events.map((e) => e.id)) + 1
      setEvents([...events, { ...clean, id }])
    } else {
      setEvents(events.map((e) => (e.id === clean.id ? { ...clean, id: e.id } : e)))
    }
    // Show the month the event is in, if its date was moved.
    const at = fromKey(clean.date)
    setShown({ year: at.getFullYear(), month: at.getMonth() })
    close()
  }
  const remove = (id: number) => { setEvents(events.filter((e) => e.id !== id)); close() }
  const newDefault = () => openNew(dayKey(onThisMonth ? today : new Date(shown.year, shown.month, 1)))

  return (
    <div className="calendar">
      <div className="calendar-head" inert={draft !== null}>
        <h3 className="calendar-title" aria-live="polite"><strong>{monthName}</strong> {yearText}</h3>
        <div className="calendar-tools">
          <button type="button" className="calendar-new" aria-label="New event" title="New event" onClick={newDefault}>+</button>
          <div className="calendar-nav">
            <button type="button" className="calendar-arrow" aria-label="Previous month" onClick={() => go(-1)}>‹</button>
            <button type="button" className="calendar-today" disabled={onThisMonth} onClick={() => setShown({ year: today.getFullYear(), month: today.getMonth() })}>Today</button>
            <button type="button" className="calendar-arrow" aria-label="Next month" onClick={() => go(1)}>›</button>
          </div>
        </div>
      </div>
      <table className="calendar-grid" inert={draft !== null}>
        <caption className="visually-hidden">{title}</caption>
        <thead>
          <tr>
            {WEEKDAYS.map((d) => (
              <th key={d} scope="col" abbr={d}><span aria-hidden="true">{d.slice(0, 3)}</span><span className="visually-hidden">{d}</span></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((d) => {
                const isToday = sameDay(d, today)
                const outside = d.getMonth() !== shown.month
                const weekend = d.getDay() === 0 || d.getDay() === 6
                const k = dayKey(d)
                const list = onDay(k)
                return (
                  <td
                    key={k}
                    className={`calendar-day${outside ? ' outside' : ''}${weekend ? ' weekend' : ''}${isToday ? ' today' : ''}`}
                    aria-current={isToday ? 'date' : undefined}
                  >
                    <button
                      type="button"
                      className="calendar-add"
                      aria-label={`${longDate(d)}${isToday ? ', today' : ''}${list.length ? `, ${list.length} event${list.length > 1 ? 's' : ''}` : ''}. Add event`}
                      onClick={() => openNew(k)}
                    />
                    <span className="calendar-date">
                      {d.getDate() === 1 && outside ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : d.getDate()}
                    </span>
                    {isToday && <span className="visually-hidden">, today</span>}
                    {list.length > 0 && (
                      <ul className="calendar-events">
                        {list.slice(0, MAX_SHOWN).map((ev) => (
                          <li key={ev.id}>
                            <button
                              type="button"
                              className="calendar-event"
                              style={{ ['--ev' as string]: colourOf(ev.cal) }}
                              aria-label={`${ev.title}, ${ev.allDay ? 'all day' : `${ev.start} to ${ev.end}`}. Edit event`}
                              onClick={() => openEdit(ev)}
                            >
                              {!ev.allDay && <span className="calendar-event-time">{ev.start}</span>}
                              <span className="calendar-event-title">{ev.title}</span>
                            </button>
                          </li>
                        ))}
                        {list.length > MAX_SHOWN && <li className="calendar-more" aria-hidden="true">+{list.length - MAX_SHOWN} more</li>}
                      </ul>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="calendar-note" inert={draft !== null}>Click a day to add an event. This is a demo: events are not saved and clear when the page is refreshed.</p>
      {draft && (
        <EventEditor
          key={draft.id ?? `new-${draft.date}`}
          draft={draft}
          sameDay={onDay(draft.date).filter((e) => e.id !== draft.id)}
          onSave={save}
          onDelete={remove}
          onEdit={(ev) => setDraft({ ...ev })}
          onCancel={close}
        />
      )}
    </div>
  )
}

function EventEditor({ draft, sameDay: others, onSave, onDelete, onEdit, onCancel }: {
  draft: Draft
  sameDay: CalEvent[]
  onSave: (d: Draft) => void
  onDelete: (id: number) => void
  onEdit: (ev: CalEvent) => void
  onCancel: () => void
}) {
  const [d, setD] = useState(draft)
  const box = useRef<HTMLFormElement>(null)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))
  const isNew = draft.id === null
  const heading = isNew ? 'New event' : 'Edit event'

  useEffect(() => { box.current?.querySelector<HTMLInputElement>('input[name="title"]')?.focus() }, [])

  const keys = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); onCancel(); return } // closes the editor, not the window
    if (e.key !== 'Tab' || !box.current) return
    // Keep Tab inside the editor while it is open.
    const items = [...box.current.querySelectorAll<HTMLElement>('input, select, button')].filter((x) => !x.hasAttribute('disabled') && x.offsetParent !== null)
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); if (d.date) onSave(d) }

  return (
    <div className="calendar-sheet" onPointerDown={(e) => { if (e.target === e.currentTarget) onCancel() }}>
      <form ref={box} className="calendar-editor" role="dialog" aria-modal="true" aria-labelledby="calendar-editor-title" onSubmit={submit} onKeyDown={keys}>
        <h4 id="calendar-editor-title" className="calendar-editor-title">
          {heading}<span className="calendar-editor-day">{d.date ? longDate(fromKey(d.date)) : ''}</span>
        </h4>
        {others.length > 0 && (
          <div className="calendar-editor-others">
            <p>Also on this day</p>
            <ul>
              {others.map((ev) => (
                <li key={ev.id}>
                  <button type="button" className="calendar-event" style={{ ['--ev' as string]: colourOf(ev.cal) }} aria-label={`${ev.title}, ${ev.allDay ? 'all day' : `${ev.start} to ${ev.end}`}. Edit event`} onClick={() => onEdit(ev)}>
                    <span className="calendar-event-time">{ev.allDay ? 'All day' : `${ev.start}–${ev.end}`}</span>
                    <span className="calendar-event-title">{ev.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <label className="calendar-field">
          <span>Title</span>
          <input name="title" type="text" value={d.title} placeholder="New Event" maxLength={80} autoComplete="off" onChange={(e) => set('title', e.target.value)} />
        </label>
        <label className="calendar-field">
          <span>Date</span>
          <input name="date" type="date" value={d.date} required onChange={(e) => set('date', e.target.value)} />
        </label>
        <label className="calendar-check">
          <input type="checkbox" checked={d.allDay} onChange={(e) => set('allDay', e.target.checked)} />
          <span>All day</span>
        </label>
        {!d.allDay && (
          <div className="calendar-times">
            <label className="calendar-field">
              <span>Starts</span>
              <input name="start" type="time" value={d.start} required onChange={(e) => set('start', e.target.value)} />
            </label>
            <label className="calendar-field">
              <span>Ends</span>
              <input name="end" type="time" value={d.end} required onChange={(e) => set('end', e.target.value)} />
            </label>
          </div>
        )}
        <label className="calendar-field">
          <span>Calendar</span>
          <span className="calendar-select" style={{ ['--ev' as string]: colourOf(d.cal) }}>
            <select name="cal" value={d.cal} onChange={(e) => set('cal', e.target.value as CalendarKey)}>
              {CALENDARS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          </span>
        </label>
        <div className="calendar-editor-actions">
          {!isNew && <button type="button" className="calendar-delete" onClick={() => onDelete(draft.id as number)}>Delete</button>}
          <button type="button" className="calendar-cancel" onClick={onCancel}>Cancel</button>
          <button type="submit" className="calendar-save">{isNew ? 'Add' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}
