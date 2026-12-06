import { useEffect, useState } from 'react'
import { site } from '#/lib/site'

const timeZone = site.clock?.time_zone ?? 'Europe/London'
const dayFormat = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short' })
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

// The time in the top right corner, for example "Sun 6 Dec 13:02", in the time zone from Site settings.
export function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000)
    return () => clearInterval(timer)
  }, [])
  if (site.clock?.show === false) return null
  return (
    <p className="desktop-clock" data-testid="clock">
      <time dateTime={now.toISOString()}>
        {dayFormat.format(now).replace(',', '')} <span>{timeFormat.format(now)}</span>
      </time>
    </p>
  )
}
