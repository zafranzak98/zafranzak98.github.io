import { Outlet, createRootRoute, useRouterState } from '@tanstack/react-router'

import '@fontsource-variable/instrument-sans/wdth.css'
import '../styles.css'
import { NotFound, PageError } from '#/components/error-page'
import { Desktop } from '#/components/desktop/desktop'
import { LoginScreen } from '#/components/desktop/login-screen'

export const Route = createRootRoute({
  // A fault while showing a page shows the plain error page, without the desktop, so a fault in the
  // desktop itself can never leave the visitor with a blank screen.
  errorComponent: PageError,
  notFoundComponent: NotFound,
  component: RootComponent,
})

// Which kind of page the page window holds (its body's data-page, for styling).
function pageKind(path: string, notFound: boolean) {
  if (notFound) return 'notfound'
  if (path.startsWith('/about')) return 'about'
  if (path.startsWith('/contact')) return 'contact'
  if (/^\/publications\/?$/.test(path)) return 'publications' // the Apple Books-style list; a book's reader is 'publication'
  if (path.startsWith('/publications')) return 'publication'
  if (/^\/projects\/[^/]+\/[^/]+/.test(path)) return 'project'
  return 'projects'
}

// Every public page is shown on the desktop (src/components/desktop). The desktop stays mounted from
// page to page, so open windows, moved icons and the Dock survive navigation. The homepage is the desktop
// alone; any other page opens inside the desktop's page window. There is no site header or footer.
function RootComponent() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const visit = useRouterState({ select: (s) => s.location.state.__TSR_key ?? s.location.href }) // changes on every navigation, even to the same page
  // An address that matches no page, or a page that is not found (such as a project that does not exist).
  const notFound = useRouterState({ select: (s) => s.matches.some((m) => m.status === 'notFound' || m._notFound) || s.matches.at(-1)?.routeId === '__root__' })
  const home = path === '/' && !notFound
  return (
    <div className="page" id="top">
      <a href={home ? '#main' : '#page-content'} className="skip">Skip to content</a>
      <Desktop page={home ? null : { path, visit, kind: pageKind(path, notFound), body: <Outlet /> }} />
      {home && <Outlet />}
      <LoginScreen />
    </div>
  )
}
