import { Outlet, createRootRoute, useRouterState } from '@tanstack/react-router'

import '@fontsource-variable/instrument-sans/wdth.css'
import '../styles.css'
import Header from '#/components/header'
import Footer from '#/components/footer'
import { NotFound, PageError } from '#/components/error-page'
import { sharedElements } from '#/lib/page-layouts'

export const Route = createRootRoute({
  errorComponent: PageError,
  notFoundComponent: NotFound,
  component: RootComponent,
})

function RootComponent() {
  // The homepage is a full-screen desktop with its own Dock, so it has no site header or footer.
  const home = useRouterState({ select: (s) => s.location.pathname === '/' })
  return (
    <div className="page" id="top">
      <a href="#main" className="skip">Skip to content</a>
      {!home && <Header elements={sharedElements('header')} />}
      <Outlet />
      {!home && <Footer elements={sharedElements('footer')} />}
    </div>
  )
}
