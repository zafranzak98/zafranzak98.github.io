import { Fragment, type MouseEvent } from 'react'
import type { DockItem } from '#/lib/desktop'
import { cvUrl, imageProps } from '#/lib/site'

// Dock items that open a file instead of a window: the CV opens the CV PDF (Zafran, 6 Dec). Without a
// CV file the CV item is left out.
const LINKS: Record<string, string | undefined> = { cv: cvUrl }

type Props = {
  items: DockItem[]
  isOpen: (opens: string) => boolean
  onOpen: (opens: string, opener: HTMLElement) => void
  binEmpty?: boolean // the Bin shows its empty icon while there are no references
}

// The Dock: one button per item, a divider between groups, a dot under items whose window is open.
export function Dock({ items, isOpen, onOpen, binEmpty }: Props) {
  const shown = items.filter((item) => !(item.opens in LINKS) || LINKS[item.opens])
  return (
    <nav className="dock" aria-label="Dock">
      {shown.map((item, i) => {
        const divider = i > 0 && item.group !== shown[i - 1].group
        const open = isOpen(item.opens)
        const inner = (
          <>
            <span className="dock-tip" aria-hidden="true">{item.label}</span>
            <img {...imageProps(item.opens === 'bin' && binEmpty && item.iconEmpty ? item.iconEmpty : item.icon, '54px')} alt="" width="50" height="50" draggable={false} />
            <i className="dock-dot" aria-hidden="true" />
          </>
        )
        const link = LINKS[item.opens]
        return (
          <Fragment key={item.key}>
            {divider && <span className="dock-divider" aria-hidden="true" />}
            {link ? (
              <a className="dock-item" href={link} target="_blank" rel="noopener noreferrer" data-dock={item.key} aria-label={`${item.label} (PDF, opens in a new tab)`}>
                {inner}
              </a>
            ) : (
              <button
                type="button"
                className={`dock-item${open ? ' open' : ''}`}
                data-dock={item.key}
                aria-label={item.label}
                onClick={(e: MouseEvent<HTMLButtonElement>) => onOpen(item.opens, e.currentTarget)}
              >
                {inner}
              </button>
            )}
          </Fragment>
        )
      })}
    </nav>
  )
}
