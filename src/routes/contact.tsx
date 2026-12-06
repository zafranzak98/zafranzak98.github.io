import { createFileRoute } from '@tanstack/react-router'
import { useLayoutEffect, useRef } from 'react'
import { mailto, site } from '#/lib/site'
import { useTitle } from '#/lib/title'

export const Route = createFileRoute('/contact')({ component: Contact })

// What is shown beside each name: the address without "https://www." and the closing slash.
const short = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
const handle = (url: string) => '@' + short(url).split('/').pop()

// Where the ink of a word starts and how wide it is, in em, read from the font itself. Capitals sit
// a little inside their letter boxes, by a different amount for each letter, so the block is
// measured from stem to stem: both edges of the three names then line up exactly.
// Browsers that cannot measure this way get the usual figures for this typeface.
function inkOf(word: HTMLElement): { start: number; width: number } {
  const box = word.getBoundingClientRect().width / 100
  const usual = { start: 0.046, width: box - 0.066 }
  const pen = document.createElement('canvas').getContext('2d')
  if (!pen || !('fontStretch' in pen) || !('letterSpacing' in pen)) return usual
  const type = getComputedStyle(word)
  pen.font = `${type.fontWeight} 100px ${type.fontFamily}`
  pen.fontStretch = 'condensed'
  pen.letterSpacing = type.letterSpacing
  const m = pen.measureText((word.textContent ?? '').toUpperCase())
  const width = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 100
  // A figure far from the letter boxes means the canvas drew another font: keep the usual figures.
  return Math.abs(width - usual.width) < 0.08 ? { start: -m.actualBoundingBoxLeft / 100, width } : usual
}

// Sets each name's type size so that all three are exactly as wide as the block they sit in:
// the shortest name becomes the largest. Measured again when the window or the font changes.
function useFittedLines() {
  const block = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => {
    const list = block.current
    if (!list) return
    const fit = () => {
      for (const line of list.querySelectorAll<HTMLElement>('.contact-word')) {
        const word = line.firstElementChild as HTMLElement
        line.style.fontSize = '100px'
        const ink = inkOf(word)
        if (ink.width <= 0) continue
        line.style.fontSize = `${line.clientWidth / ink.width}px`
        word.style.marginLeft = `${-ink.start}em`
      }
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(list)
    document.fonts?.ready.then(fit)
    return () => watch.disconnect()
  }, [])
  return block
}

// Three ways to get in touch, set as one block of type. The addresses come from Site settings.
function Contact() {
  useTitle('Contact')
  const block = useFittedLines()
  const ways = [
    { name: 'Email', detail: site.email, href: mailto, outside: false },
    site.instagram && { name: 'Instagram', detail: handle(site.instagram), href: site.instagram, outside: true },
    site.linkedin && { name: 'LinkedIn', detail: short(site.linkedin), href: site.linkedin, outside: true },
  ].filter((w) => !!w)
  return (
    <main id="main" className="contact">
      <h1 className="visually-hidden">Contact</h1>
      <ul className="contact-ways" ref={block}>
        {ways.map((w) => (
          <li key={w.name}>
            <a href={w.href} {...(w.outside ? { target: '_blank', rel: 'noreferrer' } : {})}>
              <span className="c contact-word"><span>{w.name}</span></span>{' '}
              <span className="contact-detail">
                {w.detail}
                <span className="contact-arrow" aria-hidden="true">↗</span>
                {w.outside && <span className="visually-hidden"> (opens in a new tab)</span>}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
