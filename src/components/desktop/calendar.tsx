import { useEffect, useState } from 'react'

// Calendar (Zafran, 6 Dec 17:54): a month view like the Mac Calendar app. Today is highlighted, and the
// arrows move between months. Weeks start on Monday (UK). Nothing is stored and there are no events.

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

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

  return (
    <div className="calendar">
      <div className="calendar-head">
        <h3 className="calendar-title" aria-live="polite"><strong>{monthName}</strong> {yearText}</h3>
        <div className="calendar-nav">
          <button type="button" className="calendar-arrow" aria-label="Previous month" onClick={() => go(-1)}>‹</button>
          <button type="button" className="calendar-today" disabled={onThisMonth} onClick={() => setShown({ year: today.getFullYear(), month: today.getMonth() })}>Today</button>
          <button type="button" className="calendar-arrow" aria-label="Next month" onClick={() => go(1)}>›</button>
        </div>
      </div>
      <table className="calendar-grid">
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
                return (
                  <td
                    key={d.toISOString()}
                    className={`calendar-day${outside ? ' outside' : ''}${weekend ? ' weekend' : ''}${isToday ? ' today' : ''}`}
                    aria-current={isToday ? 'date' : undefined}
                  >
                    <span className="calendar-date">
                      {d.getDate() === 1 && outside ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : d.getDate()}
                    </span>
                    {isToday && <span className="visually-hidden">, today</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
