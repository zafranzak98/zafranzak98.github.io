import { createFileRoute } from '@tanstack/react-router'
import { ContactBody } from '#/components/desktop/window-bodies'
import { useTitle } from '#/lib/title'

export const Route = createFileRoute('/contact')({ component: Contact })

// The Contact page is the approved Contacts card, the same one the Dock's Contact window shows:
// profile (photo or initial), name, tagline and the Email, Instagram and LinkedIn rows, with the
// icons and photo from Site settings > Desktop and Dock > Contacts assets.
function Contact() {
  useTitle('Contacts') // the same name as the Contacts window and its title bar
  return (
    <main id="main" className="contact-page">
      <h1 className="visually-hidden">Contact</h1>
      <ContactBody />
    </main>
  )
}
