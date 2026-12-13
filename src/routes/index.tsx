import { createFileRoute } from '@tanstack/react-router'
import { useTitle } from '#/lib/title'

export const Route = createFileRoute('/')({ component: Home })

// The homepage is the desktop itself, which src/routes/__root.tsx shows on every page; this route only
// sets the title.
function Home() {
  useTitle()
  return null
}
