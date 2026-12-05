import { createFileRoute } from '@tanstack/react-router'
import { mailto, site } from '#/lib/site'
import { useTitle } from '#/lib/title'

export const Route = createFileRoute('/contact')({ component: Contact })

// What is shown beside each name: the address without "https://www." and the closing slash.
const short = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
const handle = (url: string) => '@' + short(url).split('/').pop()

// Three ways to get in touch, each one a link. The addresses come from Site settings.
function Contact() {
  useTitle('Contact')
  const ways = [
    { name: 'Email', detail: site.email, href: mailto, outside: false },
    site.instagram && { name: 'Instagram', detail: handle(site.instagram), href: site.instagram, outside: true },
    site.linkedin && { name: 'LinkedIn', detail: short(site.linkedin), href: site.linkedin, outside: true },
  ].filter((w) => !!w)
  return (
    <main id="main" className="contact">
      <h1 className="c contact-title">Contact</h1>
      <ul className="contact-ways">
        {ways.map((w) => (
          <li key={w.name}>
            <a href={w.href} {...(w.outside ? { target: '_blank', rel: 'noreferrer' } : {})}>
              <span className="c contact-name">{w.name}</span>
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
