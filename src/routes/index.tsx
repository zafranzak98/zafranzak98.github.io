import { createFileRoute } from '@tanstack/react-router'
import { Desktop } from '#/components/desktop/desktop'
import { useTitle } from '#/lib/title'

export const Route = createFileRoute('/')({ component: Home })

// The homepage is the desktop (src/components/desktop). The earlier homepage sections
// (src/layout/page-blocks.tsx) stay registered for the visual editor, but are not shown here.
function Home() {
  useTitle()
  return <Desktop />
}
