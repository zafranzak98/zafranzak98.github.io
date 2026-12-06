import { site } from '#/lib/site'
import { Weather, useWeather } from '#/components/weather'

// Current weather in the menu bar, beside the clock: an icon and the temperature, as on a Mac.
// The reading comes from the site's existing weather code (src/components/weather.tsx: Open-Meteo,
// kept for 15 minutes, never older than 45 minutes, left out quietly if the service fails).
// Open-Meteo's licence (CC BY 4.0) asks for a credit: on the desktop it is in Help > How to use
// this desktop (HelpBody), and in the footer of every other page.
// Turned off with "Show weather" in Site settings, like the homepage clock's weather.
export function MenuWeather() {
  const clock = site.clock
  const on = clock?.weather !== false
  const reading = useWeather(on ? clock?.latitude : undefined, on ? clock?.longitude : undefined)
  if (!reading) return null
  return (
    <span className="menubar-weather" data-testid="menubar-weather" title={clock?.city}>
      <Weather reading={reading} />
    </span>
  )
}
