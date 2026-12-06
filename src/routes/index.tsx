import { createFileRoute } from '@tanstack/react-router'
import { useTitle } from '#/lib/title'

export const Route = createFileRoute('/')({ component: Home })

// The homepage is the desktop itself, which src/routes/__root.tsx shows on every page; this route only
// sets the title. The earlier homepage sections (src/layout/page-blocks.tsx) stay registered for the
// visual editor, but are not shown here.
function Home() {
  useTitle()
  return null
}
