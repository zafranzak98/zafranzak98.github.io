import { Link } from '@tanstack/react-router'
import type { CSSProperties, MouseEventHandler, FocusEventHandler, ReactNode } from 'react'

// A link to another page of the site: the router's link (instant page changes, active-page marking).
type Extra = {
  style?: CSSProperties
  onClick?: MouseEventHandler<HTMLAnchorElement>
  onMouseEnter?: MouseEventHandler<HTMLAnchorElement>
  onMouseLeave?: MouseEventHandler<HTMLAnchorElement>
  onFocus?: FocusEventHandler<HTMLAnchorElement>
  onBlur?: FocusEventHandler<HTMLAnchorElement>
  'aria-label'?: string
  replace?: boolean // replace the current history entry instead of adding one
}
export function PageLink({ to, children, className, exact, replace, ...extra }: { to: string; children: ReactNode; className?: string; exact?: boolean } & Extra) {
  return <Link to={to as never} replace={replace} className={className} activeOptions={exact ? { exact: true } : undefined} {...extra}>{children}</Link>
}
