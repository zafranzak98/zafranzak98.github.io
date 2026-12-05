import { Outlet, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/publications')({ component: Outlet })
